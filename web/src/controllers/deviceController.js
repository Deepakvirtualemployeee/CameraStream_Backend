const mongoose = require("mongoose");
const Device = require("../models/device.model");
const Company = require("../models/company.model");
const Vehicle = require("../models/vehicle.model");
const sendResponse = require("../utils/sendResponse");
const {
  CameraStreamApiError,
  createCameraStreamDevice,
  updateCameraStreamDevice,
  deleteCameraStreamDevice,
} = require("../services/cameraStream.service");

const getTenantIdFromRequest = (req) => {
  const tenantIdHeader = req.headers["x-tenant-id"];
  return typeof tenantIdHeader === "string" ? tenantIdHeader.trim() : "";
};

const normalizeString = (value) =>
  value === undefined || value === null ? "" : String(value).trim();

let obsoleteDeviceIndexesDropPromise = null;
const OBSOLETE_DEVICE_INDEXES = [
  "companyId_1_vehicleId_1",
  "companyId_1_vehicleNumber_1",
  "companyId_1_vinNumber_1",
];

const ignoreMissingIndexError = (error) => {
  const missingIndexCodes = new Set([26, 27]);
  return (
    missingIndexCodes.has(error?.code) ||
    ["IndexNotFound", "NamespaceNotFound"].includes(error?.codeName)
  );
};

const dropObsoleteDeviceIndexes = async () => {
  if (!obsoleteDeviceIndexesDropPromise) {
    obsoleteDeviceIndexesDropPromise = Promise.all(
      OBSOLETE_DEVICE_INDEXES.map((indexName) =>
        Device.collection.dropIndex(indexName).catch((error) => {
          if (!ignoreMissingIndexError(error)) {
            throw error;
          }
        })
      )
    );
  }

  return obsoleteDeviceIndexesDropPromise;
};

const parseRequiredInteger = (value, fieldName, { min = 1, max = null } = {}) => {
  const normalized = normalizeString(value);

  if (!normalized) {
    throw new Error(`${fieldName} is required`);
  }

  const parsed = Number.parseInt(normalized, 10);

  if (!Number.isInteger(parsed)) {
    throw new Error(`${fieldName} must be an integer`);
  }

  if (parsed < min) {
    throw new Error(`${fieldName} must be greater than or equal to ${min}`);
  }

  if (max !== null && parsed > max) {
    throw new Error(`${fieldName} must be less than or equal to ${max}`);
  }

  return parsed;
};

const normalizeChannels = (channels, audioVideoChannelQty) => {
  if (!Array.isArray(channels)) {
    return [];
  }

  const normalizedChannels = channels
    .filter((channel) => channel && (channel.key || channel.name || channel.enabled))
    .map((channel, index) => ({
      key: String(channel.key || `CH${index + 1}`)
        .trim()
        .toUpperCase(),
      name: normalizeString(channel.name),
      enabled: typeof channel.enabled === "boolean" ? channel.enabled : true,
    }));

  if (normalizedChannels.length > audioVideoChannelQty) {
    throw new Error("channels count cannot be greater than audioVideoChannelQty");
  }

  if (normalizedChannels.some((channel) => channel.enabled && !channel.name)) {
    throw new Error("Each enabled channel must have a channel name");
  }

  return normalizedChannels;
};

const buildChannelName = (body, channels) => {
  const explicitChannelName = normalizeString(body.channelName);

  if (explicitChannelName) {
    return explicitChannelName;
  }

  return channels
    .filter((channel) => channel.enabled)
    .map((channel) => channel.name)
    .filter(Boolean)
    .join(";");
};

const validateCompany = async (companyId) => {
  if (!companyId) {
    return null;
  }

  return Company.findById(companyId);
};

const validateVehicle = async (companyId, vehicleId) => {
  if (!companyId || !vehicleId) {
    return null;
  }

  return Vehicle.findOne({
    _id: vehicleId,
    companyId,
    isDeleted: false,
  });
};

const buildDeviceLookupFilter = (companyId, idOrDeviceId, explicitDeviceId = "") => {
  const normalizedDeviceId = normalizeString(explicitDeviceId).toUpperCase();

  if (normalizedDeviceId) {
    return {
      companyId,
      deviceId: normalizedDeviceId,
      isDeleted: false,
    };
  }

  const normalizedValue = normalizeString(idOrDeviceId);

  if (!normalizedValue) {
    return null;
  }

  const filter = {
    companyId,
    isDeleted: false,
  };

  if (mongoose.Types.ObjectId.isValid(normalizedValue)) {
    filter.$or = [{ _id: normalizedValue }, { deviceId: normalizedValue.toUpperCase() }];
    return filter;
  }

  filter.deviceId = normalizedValue.toUpperCase();
  return filter;
};

const buildDevicePayload = (body, company, vehicle, existingDevice = null) => {
  const audioVideoChannelQty = parseRequiredInteger(
    body.audioVideoChannelQty || existingDevice?.audioVideoChannelQty,
    "audioVideoChannelQty",
    { min: 1, max: 16 }
  );
  const channels = normalizeChannels(
    body.channels !== undefined ? body.channels : existingDevice?.channels || [],
    audioVideoChannelQty
  );
  const channelName = buildChannelName(body, channels);
  const payload = {
    companyId: String(company._id),
    vehicleId: String(vehicle._id),
    deviceId: normalizeString(body.deviceId || body.deviceID || existingDevice?.deviceId).toUpperCase(),
    deviceName: normalizeString(body.deviceName || existingDevice?.deviceName),
    deviceType: normalizeString(body.deviceType || existingDevice?.deviceType),
    audioVideoChannelQty,
    channels,
    channelName,
    fleetId: normalizeString(body.fleetId || company.fleetGUID || existingDevice?.fleetId),
    ioName: normalizeString(body.ioName || existingDevice?.ioName),
    nodeGuid: normalizeString(body.nodeGuid || existingDevice?.nodeGuid || "0") || "0",
    chassisNo: normalizeString(body.chassisNo || vehicle.vin || existingDevice?.chassisNo).toUpperCase(),
  };

  if (!payload.deviceId || !payload.deviceName || !payload.deviceType) {
    throw new Error("deviceId, deviceName and deviceType are required");
  }

  if (!payload.channelName) {
    throw new Error("At least one enabled channel name is required");
  }

  if (!payload.vehicleId) {
    throw new Error("vehicleId is required");
  }

  return payload;
};

const assignDeviceFields = (device, payload, req) => {
  device.companyId = payload.companyId;
  device.vehicleId = payload.vehicleId;
  device.deviceId = payload.deviceId;
  device.deviceName = payload.deviceName;
  device.deviceType = payload.deviceType;
  device.audioVideoChannelQty = payload.audioVideoChannelQty;
  device.channels = payload.channels;
  device.channelName = payload.channelName;
  device.fleetId = payload.fleetId;
  device.ioName = payload.ioName;
  device.nodeGuid = payload.nodeGuid;
  device.chassisNo = payload.chassisNo;
  device.updatedBy = req.user?._id;
  device.cameraStreamSyncError = null;

  if (!device.createdBy) {
    device.createdBy = req.user?._id;
  }
};

const buildCameraStreamPayload = (payload) => ({
  companyId: payload.companyId,
  deviceId: payload.deviceId,
  deviceName: payload.deviceName,
  deviceType: payload.deviceType,
  audioVideoChannelQty: payload.audioVideoChannelQty,
  channels: payload.channels,
  channelName: payload.channelName,
  fleetId: payload.fleetId,
  ioName: payload.ioName,
  nodeGuid: payload.nodeGuid,
  chassisNo: payload.chassisNo,
});

const createDevice = async (req, res) => {
  try {
    const tenantId = getTenantIdFromRequest(req);
    const companyId =
      req.body.companyId ||
      req.params.companyId ||
      req.query.companyId;

    const vehicleId =
      req.body.vehicleId ||
      req.params.vehicleId ||
      req.query.vehicleId;

    if (!tenantId) {
      return sendResponse(res, {
        success: false,
        message: "x-tenant-id header is required",
        status: 400,
      });
    }

    if (!companyId || !vehicleId) {
      return sendResponse(res, {
        success: false,
        message: "companyId and vehicleId are required in request body",
        status: 400,
      });
    }

    const company = await validateCompany(companyId);
    if (!company || company.isDeleted) {
      return sendResponse(res, {
        success: false,
        message: "Company not found",
        status: 404,
      });
    }

    const vehicle = await validateVehicle(companyId, vehicleId);
    if (!vehicle) {
      return sendResponse(res, {
        success: false,
        message: "Vehicle not found in this company",
        status: 404,
      });
    }

    let payload;
    try {
      payload = buildDevicePayload(req.body, company, vehicle);
    } catch (error) {
      return sendResponse(res, {
        success: false,
        message: error.message,
        status: 400,
      });
    }

    await dropObsoleteDeviceIndexes();
    const existingByDeviceId = await Device.findOne({
      companyId,
      deviceId: payload.deviceId,
      isDeleted: false,
    });

    if (existingByDeviceId) {
      return sendResponse(res, {
        success: false,
        message: "Device ID already exists in this company",
        status: 409,
      });
    }

    const device = new Device();
    assignDeviceFields(device, payload, req);
    device.cameraStreamSynced = false;
    device.lastCameraStreamSyncedAt = null;
    await device.save();

    try {
      await createCameraStreamDevice(buildCameraStreamPayload(payload), {
        tenantId,
        companyId: String(company._id),
      });

      device.cameraStreamSynced = true;
      device.cameraStreamSyncError = null;
      device.lastCameraStreamSyncedAt = new Date();
      await device.save();
      await device.populate("vehicleId");
    } catch (error) {
      device.cameraStreamSynced = false;
      device.cameraStreamSyncError =
        error instanceof CameraStreamApiError
          ? error.message
          : error.message || "Failed to sync device with camera-stream service";
      await device.save();

      return sendResponse(res, {
        success: false,
        message: device.cameraStreamSyncError,
        status: error.statusCode || 502,
        data: {
          localStored: true,
          device,
        },
      });
    }

    return sendResponse(res, {
      success: true,
      message: "Device created successfully",
      data: device,
      status: 201,
    });
  } catch (error) {
    if (error.code === 11000) {
      const field = Object.keys(error.keyValue)[0];
      const value = error.keyValue[field];

      return sendResponse(res, {
        success: false,
        message: `Device with this ${field} (${value}) already exists`,
        status: 409,
        data: null,
      });
    }

    return sendResponse(res, {
      success: false,
      message: error.message || "Error creating device",
      status: 500,
      data: {},
    });
  }
};

const getDevices = async (req, res) => {
  try {
    const tenantId = getTenantIdFromRequest(req);
    const { companyId, id, status, search, page = 1, limit = 20 } = req.query;

    if (!tenantId) {
      return sendResponse(res, {
        success: false,
        message: "x-tenant-id header is required",
        status: 400,
      });
    }

    if (!companyId) {
      return sendResponse(res, {
        success: false,
        message: "companyId is required in query params",
        status: 400,
      });
    }

    const company = await validateCompany(companyId);
    if (!company || company.isDeleted) {
      return sendResponse(res, {
        success: false,
        message: "Company not found",
        status: 404,
      });
    }

    const filter = { companyId, isDeleted: false };
    if (id) {
      filter._id = id;
    }
    if (status && status !== "All") {
      filter.status = status;
    }

    if (search) {
      const vehicleIds = await Vehicle.find({
        companyId,
        isDeleted: false,
        $or: [
          { vehicleNumber: { $regex: search, $options: "i" } },
          { vin: { $regex: search, $options: "i" } },
          { licensePlateNumber: { $regex: search, $options: "i" } },
        ],
      }).distinct("_id");

      filter.$or = [
        { deviceId: { $regex: search, $options: "i" } },
        { deviceName: { $regex: search, $options: "i" } },
        { vehicleId: { $in: vehicleIds } },
      ];
    }

    const skip = (Number(page) - 1) * Number(limit);
    const [devices, total] = await Promise.all([
      Device.find(filter).populate("vehicleId").sort({ createdAt: -1 }).skip(skip).limit(Number(limit)),
      Device.countDocuments(filter),
    ]);

    return sendResponse(res, {
      success: true,
      message: id ? "Device fetched successfully" : "Devices fetched successfully",
      data: devices,
      total,
      currentPage: Number(page),
      totalPages: Math.ceil(total / Number(limit)),
      status: 200,
    });
  } catch (error) {
    return sendResponse(res, {
      success: false,
      message: error.message || "Error fetching devices",
      status: 500,
      data: {},
    });
  }
};

const getDeviceById = async (req, res) => {
  try {
    const tenantId = getTenantIdFromRequest(req);
    const { companyId, id, deviceId } = req.query;

    if (!tenantId) {
      return sendResponse(res, {
        success: false,
        message: "x-tenant-id header is required",
        status: 400,
      });
    }

    if (!companyId || (!id && !deviceId)) {
      return sendResponse(res, {
        success: false,
        message: "companyId and either id or deviceId are required in query params",
        status: 400,
      });
    }

    const lookupFilter = buildDeviceLookupFilter(companyId, id, deviceId);
    const device = await Device.findOne(lookupFilter).populate("vehicleId");

    if (!device) {
      return sendResponse(res, {
        success: false,
        message: "Device not found in this company",
        status: 404,
      });
    }

    return sendResponse(res, {
      success: true,
      message: "Device fetched successfully",
      data: device,
      status: 200,
    });
  } catch (error) {
    return sendResponse(res, {
      success: false,
      message: error.message || "Error fetching device",
      status: 500,
      data: {},
    });
  }
};

const updateDevice = async (req, res) => {
  try {
    const tenantId = getTenantIdFromRequest(req);
    const { companyId, vehicleId } = req.body;
    const { id, deviceId } = req.query;

    if (!tenantId) {
      return sendResponse(res, {
        success: false,
        message: "x-tenant-id header is required",
        status: 400,
      });
    }

    if (!companyId || (!id && !deviceId)) {
      return sendResponse(res, {
        success: false,
        message: "companyId is required in body and either id or deviceId in query params",
        status: 400,
      });
    }

    const company = await validateCompany(companyId);
    if (!company || company.isDeleted) {
      return sendResponse(res, {
        success: false,
        message: "Company not found",
        status: 404,
      });
    }

    const lookupFilter = buildDeviceLookupFilter(companyId, id, deviceId);
    const existingDevice = await Device.findOne(lookupFilter);

    if (!existingDevice) {
      return sendResponse(res, {
        success: false,
        message: "Device not found in this company",
        status: 404,
      });
    }

    const vehicle = await validateVehicle(companyId, vehicleId || existingDevice.vehicleId);
    if (!vehicle) {
      return sendResponse(res, {
        success: false,
        message: "Vehicle not found in this company",
        status: 404,
      });
    }

    let payload;
    try {
      payload = buildDevicePayload(req.body, company, vehicle, existingDevice);
    } catch (error) {
      return sendResponse(res, {
        success: false,
        message: error.message,
        status: 400,
      });
    }

    await dropObsoleteDeviceIndexes();
    const duplicateByDeviceId = await Device.findOne({
      _id: { $ne: existingDevice._id },
      companyId,
      deviceId: payload.deviceId,
      isDeleted: false,
    });

    if (duplicateByDeviceId) {
      return sendResponse(res, {
        success: false,
        message: "Device ID already exists in this company",
        status: 409,
      });
    }

    const previousState = existingDevice.toObject();
    const previousDeviceId = existingDevice.deviceId;
    assignDeviceFields(existingDevice, payload, req);
    await existingDevice.save();

    try {
      await updateCameraStreamDevice(previousDeviceId, buildCameraStreamPayload(payload), {
        tenantId,
        companyId: String(company._id),
      });

      existingDevice.cameraStreamSynced = true;
      existingDevice.cameraStreamSyncError = null;
      existingDevice.lastCameraStreamSyncedAt = new Date();
      await existingDevice.save();
      await existingDevice.populate("vehicleId");
    } catch (error) {
      await Device.replaceOne({ _id: existingDevice._id }, previousState);

      return sendResponse(res, {
        success: false,
        message:
          error instanceof CameraStreamApiError
            ? error.message
            : error.message || "Failed to sync device with camera-stream service",
        status: error.statusCode || 502,
      });
    }

    return sendResponse(res, {
      success: true,
      message: "Device updated successfully",
      data: existingDevice,
      status: 200,
    });
  } catch (error) {
    return sendResponse(res, {
      success: false,
      message: error.message || "Error updating device",
      status: 500,
      data: {},
    });
  }
};

const deleteDevice = async (req, res) => {
  try {
    const tenantId = getTenantIdFromRequest(req);
    const { companyId, id, deviceId } = req.query;

    if (!tenantId) {
      return sendResponse(res, {
        success: false,
        message: "x-tenant-id header is required",
        status: 400,
      });
    }

    if (!companyId || (!id && !deviceId)) {
      return sendResponse(res, {
        success: false,
        message: "companyId and either id or deviceId are required in query params",
        status: 400,
      });
    }

    const lookupFilter = buildDeviceLookupFilter(companyId, id, deviceId);
    const device = await Device.findOne(lookupFilter).populate("vehicleId");

    if (!device) {
      return sendResponse(res, {
        success: false,
        message: "Device not found in this company",
        status: 404,
      });
    }

    const previousState = device.toObject();

    device.isDeleted = true;
    device.deletedAt = new Date();
    device.updatedBy = req.user?._id;
    await device.save();

    try {
      await deleteCameraStreamDevice(
        device.deviceId,
        { companyId: String(device.companyId) },
        { tenantId, companyId: String(device.companyId) }
      );
    } catch (error) {
      await Device.replaceOne({ _id: device._id }, previousState);

      return sendResponse(res, {
        success: false,
        message:
          error instanceof CameraStreamApiError
            ? error.message
            : error.message || "Failed to sync device with camera-stream service",
        status: error.statusCode || 502,
      });
    }

    return sendResponse(res, {
      success: true,
      message: "Device deleted successfully",
      status: 200,
    });
  } catch (error) {
    return sendResponse(res, {
      success: false,
      message: error.message || "Error deleting device",
      status: 500,
      data: {},
    });
  }
};

module.exports = {
  createDevice,
  getDevices,
  getDeviceById,
  updateDevice,
  deleteDevice,
};
