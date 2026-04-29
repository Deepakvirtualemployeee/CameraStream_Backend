const Camera = require("../models/camera.model");
const Company = require("../models/company.model");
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

const validateCompany = async (companyId) => {
  if (!companyId) {
    return null;
  }

  return Company.findById(companyId);
};

const normalizeString = (value) =>
  value === undefined || value === null ? "" : String(value).trim();

const parseOptionalInteger = (value, fieldName, { min = 0, max = null } = {}) => {
  const normalized = normalizeString(value);

  if (!normalized) {
    return min === 0 ? 0 : null;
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

  if (
    audioVideoChannelQty &&
    normalizedChannels.length > Number(audioVideoChannelQty)
  ) {
    throw new Error(
      "Channels count cannot be greater than audio-video channel quantity"
    );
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

const buildCameraPayload = (body, company, existingCamera = null) => {
  const deviceId = normalizeString(body.deviceId || existingCamera?.deviceId).toUpperCase();
  const deviceName = normalizeString(body.deviceName || existingCamera?.deviceName);
  const deviceType = normalizeString(body.deviceType || existingCamera?.deviceType).toUpperCase();
  const audioVideoChannelQty = parseOptionalInteger(
    body.audioVideoChannelQty || existingCamera?.audioVideoChannelQty,
    "audioVideoChannelQty",
    { min: 1, max: 16 }
  );

  if (!deviceId || !deviceName || !deviceType || !audioVideoChannelQty) {
    throw new Error(
      "Device ID, Device Name, Device Type and Audio-Video Channel Qty are required"
    );
  }

  const channels = normalizeChannels(
    body.channels !== undefined ? body.channels : existingCamera?.channels || [],
    audioVideoChannelQty
  );
  const channelName = buildChannelName(body, channels);

  if (!channelName) {
    throw new Error("Channel Name is required");
  }

  const payload = {
    companyId: String(company._id),
    fleetId: normalizeString(body.fleetId || company.fleetGUID),
    deviceId,
    deviceName,
    deviceType,
    audioVideoChannelQty,
    channels,
    channelName,
    nodeGuid: normalizeString(body.nodeGuid || existingCamera?.nodeGuid || "0") || "0",
    nodeName:
      normalizeString(body.nodeName || body.serverNodeName || existingCamera?.nodeName) ||
      "Central node",
    intercomQty: parseOptionalInteger(
      body.intercomQty !== undefined ? body.intercomQty : existingCamera?.intercomQty,
      "intercomQty",
      { min: 0, max: 64 }
    ),
    inputQty: parseOptionalInteger(
      body.inputQty !== undefined ? body.inputQty : existingCamera?.inputQty,
      "inputQty",
      { min: 0, max: 64 }
    ),
    outputQty: parseOptionalInteger(
      body.outputQty !== undefined ? body.outputQty : existingCamera?.outputQty,
      "outputQty",
      { min: 0, max: 64 }
    ),
    ioQty: parseOptionalInteger(
      body.ioQty !== undefined ? body.ioQty : existingCamera?.ioQty,
      "ioQty",
      { min: 0, max: 64 }
    ),
    ioName: normalizeString(body.ioName || existingCamera?.ioName),
    hubIoQuantity: parseOptionalInteger(
      body.hubIoQuantity !== undefined
        ? body.hubIoQuantity
        : existingCamera?.hubIoQuantity,
      "hubIoQuantity",
      { min: 0, max: 64 }
    ),
    alarmAudioPrefix: normalizeString(
      body.alarmAudioPrefix || existingCamera?.alarmAudioPrefix
    ),
    simNo: normalizeString(body.simNo || existingCamera?.simNo),
    imsi: normalizeString(body.imsi || existingCamera?.imsi),
    contactNo: normalizeString(body.contactNo || existingCamera?.contactNo),
    engineNo: normalizeString(body.engineNo || existingCamera?.engineNo),
    vinNumber: normalizeString(body.vinNumber || existingCamera?.vinNumber).toUpperCase(),
    plateNo: normalizeString(body.plateNo || existingCamera?.plateNo).toUpperCase(),
    drivingLicenseId: normalizeString(
      body.drivingLicenseId || existingCamera?.drivingLicenseId
    ),
    vehicleType: normalizeString(body.vehicleType || existingCamera?.vehicleType),
    remarks: normalizeString(body.remarks || existingCamera?.remarks),
  };

  if (!payload.fleetId) {
    throw new Error("Company fleet is not configured yet");
  }

  return payload;
};

const assignCameraFields = (camera, payload, req) => {
  camera.companyId = payload.companyId;
  camera.deviceId = payload.deviceId;
  camera.deviceName = payload.deviceName;
  camera.deviceType = payload.deviceType;
  camera.audioVideoChannelQty = payload.audioVideoChannelQty;
  camera.channels = payload.channels;
  camera.channelName = payload.channelName;
  camera.fleetId = payload.fleetId;
  camera.nodeGuid = payload.nodeGuid;
  camera.nodeName = payload.nodeName;
  camera.intercomQty = payload.intercomQty;
  camera.inputQty = payload.inputQty;
  camera.outputQty = payload.outputQty;
  camera.ioQty = payload.ioQty;
  camera.ioName = payload.ioName;
  camera.hubIoQuantity = payload.hubIoQuantity;
  camera.alarmAudioPrefix = payload.alarmAudioPrefix;
  camera.simNo = payload.simNo;
  camera.imsi = payload.imsi;
  camera.contactNo = payload.contactNo;
  camera.engineNo = payload.engineNo;
  camera.vinNumber = payload.vinNumber;
  camera.plateNo = payload.plateNo;
  camera.drivingLicenseId = payload.drivingLicenseId;
  camera.vehicleType = payload.vehicleType;
  camera.remarks = payload.remarks;
  camera.updatedBy = req.user?._id;

  if (!camera.createdBy) {
    camera.createdBy = req.user?._id;
  }
};

const buildCameraStreamDevicePayload = (payload) => ({
  companyId: payload.companyId,
  fleetId: payload.fleetId,
  deviceId: payload.deviceId,
  deviceName: payload.deviceName,
  deviceType: payload.deviceType,
  audioVideoChannelQty: payload.audioVideoChannelQty,
  channels: payload.channels,
  channelName: payload.channelName,
  nodeGuid: payload.nodeGuid,
  nodeName: payload.nodeName,
  intercomQty: payload.intercomQty,
  inputQty: payload.inputQty,
  outputQty: payload.outputQty,
  ioQty: payload.ioQty,
  ioName: payload.ioName,
  hubIoQuantity: payload.hubIoQuantity,
  alarmAudioPrefix: payload.alarmAudioPrefix,
  simNo: payload.simNo,
  imsi: payload.imsi,
  contactNo: payload.contactNo,
  engineNo: payload.engineNo,
  vinNumber: payload.vinNumber,
  plateNo: payload.plateNo,
  drivingLicenseId: payload.drivingLicenseId,
  vehicleType: payload.vehicleType,
  remarks: payload.remarks,
});

const createCamera = async (req, res) => {
  try {
    const tenantId = getTenantIdFromRequest(req);
    const { companyId } = req.body;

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
        message: "companyId is required in request body",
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

    let payload;
    try {
      payload = buildCameraPayload(req.body, company);
    } catch (error) {
      return sendResponse(res, {
        success: false,
        message: error.message,
        status: 400,
      });
    }

    const existingCamera = await Camera.findOne({
      companyId,
      deviceId: payload.deviceId,
      isDeleted: false,
    });

    if (existingCamera) {
      return sendResponse(res, {
        success: false,
        message: "Device ID already exists in this company",
        status: 409,
      });
    }

    const camera = new Camera();
    assignCameraFields(camera, payload, req);
    await camera.save();

    try {
      await createCameraStreamDevice(buildCameraStreamDevicePayload(payload), {
        tenantId,
        companyId: String(company._id),
      });
    } catch (error) {
      await Camera.findByIdAndDelete(camera._id);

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
      message: "Camera created successfully",
      data: camera,
      status: 201,
    });
  } catch (err) {
    if (err.code === 11000) {
      const field = Object.keys(err.keyValue)[0];
      const value = err.keyValue[field];

      return sendResponse(res, {
        success: false,
        message: `Camera with this ${field} (${value}) already exists`,
        status: 409,
        data: null,
      });
    }

    console.error("Error in createCamera:", err);
    return sendResponse(res, {
      success: false,
      message: "Error creating camera: " + err.message,
      data: {},
      status: 500,
    });
  }
};

const getCameras = async (req, res) => {
  try {
    const {
      companyId,
      cameraId,
      status,
      search,
      page = 1,
      limit = 20,
    } = req.query;

    if (!companyId) {
      return sendResponse(res, {
        success: false,
        message: "companyId is required in queryparams",
        status: 400,
      });
    }

    const company = await validateCompany(companyId);
    if (!company) {
      return sendResponse(res, {
        success: false,
        message: "Company not found",
        status: 404,
      });
    }

    const filter = { companyId, isDeleted: false };
    if (cameraId) filter._id = cameraId;
    if (status && status !== "All") filter.status = status;
    if (search) {
      filter.$or = [
        { deviceId: { $regex: search, $options: "i" } },
        { deviceName: { $regex: search, $options: "i" } },
        { deviceType: { $regex: search, $options: "i" } },
        { plateNo: { $regex: search, $options: "i" } },
        { vinNumber: { $regex: search, $options: "i" } },
      ];
    }

    const skip = (Number(page) - 1) * Number(limit);

    const [cameras, total] = await Promise.all([
      Camera.find(filter)
        .sort({ deviceName: 1 })
        .skip(skip)
        .limit(Number(limit)),
      Camera.countDocuments(filter),
    ]);

    return sendResponse(res, {
      success: true,
      message: cameraId
        ? "Camera fetched successfully"
        : "Cameras fetched successfully",
      data: cameras,
      total,
      currentPage: Number(page),
      totalPages: Math.ceil(total / Number(limit)),
      status: 200,
    });
  } catch (err) {
    console.error("Error in getCameras:", err);
    return sendResponse(res, {
      success: false,
      message: "Error fetching cameras: " + err.message,
      data: {},
      status: 500,
    });
  }
};

const getCameraById = async (req, res) => {
  try {
    const { companyId, cameraId } = req.query;

    if (!companyId || !cameraId) {
      return sendResponse(res, {
        success: false,
        message: "Both companyId and cameraId are required in queryparams",
        status: 400,
      });
    }

    const company = await validateCompany(companyId);
    if (!company) {
      return sendResponse(res, {
        success: false,
        message: "Company not found",
        status: 404,
      });
    }

    const camera = await Camera.findOne({
      _id: cameraId,
      companyId,
      isDeleted: false,
    });

    if (!camera) {
      return sendResponse(res, {
        success: false,
        message: "Camera not found in this company",
        status: 404,
      });
    }

    return sendResponse(res, {
      success: true,
      message: "Camera fetched successfully",
      data: camera,
      status: 200,
    });
  } catch (err) {
    console.error("Error in getCameraById:", err);
    return sendResponse(res, {
      success: false,
      message: "Error fetching camera: " + err.message,
      data: {},
      status: 500,
    });
  }
};

const updateCamera = async (req, res) => {
  try {
    const tenantId = getTenantIdFromRequest(req);
    const { companyId } = req.body;
    const { cameraId } = req.query;

    if (!tenantId) {
      return sendResponse(res, {
        success: false,
        message: "x-tenant-id header is required",
        status: 400,
      });
    }

    if (!companyId || !cameraId) {
      return sendResponse(res, {
        success: false,
        message: "companyId is required in body and cameraId in queryParams",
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

    const existingCamera = await Camera.findOne({
      _id: cameraId,
      companyId,
      isDeleted: false,
    });

    if (!existingCamera) {
      return sendResponse(res, {
        success: false,
        message: "Camera not found in this company",
        status: 404,
      });
    }

    let payload;
    try {
      payload = buildCameraPayload(req.body, company, existingCamera);
    } catch (error) {
      return sendResponse(res, {
        success: false,
        message: error.message,
        status: 400,
      });
    }

    if (payload.deviceId !== existingCamera.deviceId) {
      const duplicateDeviceId = await Camera.findOne({
        _id: { $ne: cameraId },
        companyId,
        deviceId: payload.deviceId,
        isDeleted: false,
      });

      if (duplicateDeviceId) {
        return sendResponse(res, {
          success: false,
          message: "Device ID already exists in this company",
          status: 409,
        });
      }
    }

    const previousState = existingCamera.toObject();
    assignCameraFields(existingCamera, payload, req);
    await existingCamera.save();

    try {
      await updateCameraStreamDevice(existingCamera.deviceId, buildCameraStreamDevicePayload(payload), {
        tenantId,
        companyId: String(company._id),
      });
    } catch (error) {
      await Camera.replaceOne({ _id: existingCamera._id }, previousState);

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
      message: "Camera updated successfully",
      data: existingCamera,
      status: 200,
    });
  } catch (err) {
    console.error("Error in updateCamera:", err);
    return sendResponse(res, {
      success: false,
      message: "Error updating camera: " + err.message,
      data: {},
      status: 500,
    });
  }
};

const deactivateCamera = async (req, res) => {
  try {
    const { companyId, cameraId } = req.query;

    if (!companyId || !cameraId) {
      return sendResponse(res, {
        success: false,
        message: "Both companyId and cameraId are required in queryParams",
        status: 400,
      });
    }

    const company = await validateCompany(companyId);
    if (!company) {
      return sendResponse(res, {
        success: false,
        message: "Company not found",
        status: 404,
      });
    }

    const camera = await Camera.findOneAndUpdate(
      { _id: cameraId, companyId, isDeleted: false },
      { status: "Inactive", updatedBy: req.user?._id },
      { new: true }
    );

    if (!camera) {
      return sendResponse(res, {
        success: false,
        message: "Camera not found in this company",
        status: 404,
      });
    }

    return sendResponse(res, {
      success: true,
      message: "Camera deactivated successfully",
      data: camera,
      status: 200,
    });
  } catch (err) {
    return sendResponse(res, {
      success: false,
      message: "Error deactivating camera: " + err.message,
      data: {},
      status: 500,
    });
  }
};

const activateCamera = async (req, res) => {
  try {
    const { companyId, cameraId } = req.query;

    if (!companyId || !cameraId) {
      return sendResponse(res, {
        success: false,
        message: "Both companyId and cameraId are required in queryParams",
        status: 400,
      });
    }

    const company = await validateCompany(companyId);
    if (!company) {
      return sendResponse(res, {
        success: false,
        message: "Company not found",
        status: 404,
      });
    }

    const camera = await Camera.findOneAndUpdate(
      { _id: cameraId, companyId, isDeleted: false },
      { status: "Active", updatedBy: req.user?._id },
      { new: true }
    );

    if (!camera) {
      return sendResponse(res, {
        success: false,
        message: "Camera not found in this company",
        status: 404,
      });
    }

    return sendResponse(res, {
      success: true,
      message: "Camera activated successfully",
      data: camera,
      status: 200,
    });
  } catch (err) {
    return sendResponse(res, {
      success: false,
      message: "Error activating camera: " + err.message,
      data: {},
      status: 500,
    });
  }
};

const deleteCamera = async (req, res) => {
  try {
    const tenantId = getTenantIdFromRequest(req);
    const { companyId, cameraId } = req.query;

    if (!tenantId) {
      return sendResponse(res, {
        success: false,
        message: "x-tenant-id header is required",
        status: 400,
      });
    }

    if (!companyId || !cameraId) {
      return sendResponse(res, {
        success: false,
        message: "Both companyId and cameraId are required in queryParams",
        status: 400,
      });
    }

    const company = await validateCompany(companyId);
    if (!company) {
      return sendResponse(res, {
        success: false,
        message: "Company not found",
        status: 404,
      });
    }

    const camera = await Camera.findOne({
      _id: cameraId,
      companyId,
      isDeleted: false,
    });

    if (!camera) {
      return sendResponse(res, {
        success: false,
        message: "Camera not found in this company",
        status: 404,
      });
    }

    const previousState = camera.toObject();

    camera.isDeleted = true;
    camera.updatedBy = req.user?._id;
    await camera.save();

    try {
      await deleteCameraStreamDevice(
        camera.deviceId,
        { companyId: String(company._id) },
        { tenantId, companyId: String(company._id) }
      );
    } catch (error) {
      await Camera.replaceOne({ _id: camera._id }, previousState);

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
      message: "Camera deleted successfully",
      status: 200,
    });
  } catch (err) {
    return sendResponse(res, {
      success: false,
      message: "Error deleting camera: " + err.message,
      data: {},
      status: 500,
    });
  }
};

const getAllActiveCameras = async (req, res) => {
  try {
    const { companyId } = req.query;

    if (!companyId) {
      return sendResponse(res, {
        success: false,
        message: "companyId is required.",
        status: 400,
      });
    }

    const company = await validateCompany(companyId);
    if (!company) {
      return sendResponse(res, {
        success: false,
        message: "Company not found.",
        status: 404,
      });
    }

    const cameras = await Camera.find({
      companyId,
      status: "Active",
      isDeleted: false,
    }).sort({ deviceName: 1 });

    return sendResponse(res, {
      success: true,
      message: "Active cameras fetched successfully.",
      data: cameras,
      status: 200,
    });
  } catch (err) {
    console.error("Error fetching cameras:", err);
    return sendResponse(res, {
      success: false,
      message: "Error fetching cameras.",
      data: null,
      status: 500,
    });
  }
};

module.exports = {
  createCamera,
  getCameras,
  getCameraById,
  updateCamera,
  deactivateCamera,
  activateCamera,
  deleteCamera,
  getAllActiveCameras,
};
