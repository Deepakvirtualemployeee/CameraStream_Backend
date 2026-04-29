const Driver = require("../models/driver.model");
const Camera = require("../models/camera.model");
const { sendResponse } = require("../utils/sendResponse");
const {
  CameraStreamApiError,
  listCameraStreamDevices,
  getCameraStreamLiveStreamUrl,
} = require("../services/cameraStream.service");

const getTenantIdFromRequest = (req) => {
  const tenantIdHeader = req.headers["x-tenant-id"];
  return typeof tenantIdHeader === "string" ? tenantIdHeader.trim() : "";
};

const normalizeString = (value) =>
  value === undefined || value === null ? "" : String(value).trim();

const buildMobileDeviceItem = (vssDevice, localDevice) => ({
  deviceId: normalizeString(
    vssDevice?.deviceno || vssDevice?.deviceguid || vssDevice?.deviceID || vssDevice?.deviceId
  ).toUpperCase(),
  deviceName: normalizeString(vssDevice?.devicename || vssDevice?.deviceName || localDevice?.deviceName),
  deviceType: normalizeString(vssDevice?.devicetype || vssDevice?.deviceType || localDevice?.deviceType),
  status:
    vssDevice?.accessmode === 1
      ? "online"
      : vssDevice?.accessmode === 0 || vssDevice?.accessmode === -1
        ? "offline"
        : "unknown",
  fleetId: normalizeString(vssDevice?.fleetid || localDevice?.fleetId),
  vehicleNumber: normalizeString(localDevice?.vehicleNumber),
  plateNo: normalizeString(vssDevice?.plateno || localDevice?.plateNo || localDevice?.licensePlateNumber),
  vinNumber: normalizeString(vssDevice?.chassisno || localDevice?.vinNumber),
  channelCount:
    Number(vssDevice?.videoencodernumber) ||
    Number(localDevice?.audioVideoChannelQty) ||
    0,
  channels: Array.isArray(localDevice?.channels)
    ? localDevice.channels
        .filter((channel) => channel && channel.enabled !== false)
        .map((channel) => ({
          key: normalizeString(channel.key).toUpperCase(),
          name: normalizeString(channel.name),
        }))
    : [],
  matchedWithLocal: Boolean(localDevice),
  lastOnlineTime: normalizeString(vssDevice?.lastonlinetime),
  lastOfflineTime: normalizeString(vssDevice?.lastofflinetime),
});

const resolveDriver = async (req) => {
  const userId = req.userId || req.user?.id || req.user?._id;

  if (!userId) {
    const error = new Error("User not found in token.");
    error.statusCode = 401;
    throw error;
  }

  const driver = await Driver.findOne({
    _id: userId,
    isDeleted: false,
    isActive: true,
  })
    .select("_id companyId")
    .lean();

  if (!driver) {
    const error = new Error("Driver not found.");
    error.statusCode = 404;
    throw error;
  }

  return driver;
};

const getDevices = async (req, res) => {
  try {
    const tenantId = getTenantIdFromRequest(req);

    if (!tenantId) {
      return sendResponse(
        res,
        {
          success: false,
          message: "x-tenant-id header is required.",
          data: null,
        },
        400
      );
    }

    const driver = await resolveDriver(req);

    const query = {
      pageNum: req.query.pageNum || -1,
      pageCount: req.query.pageCount || -1,
      isOnline: req.query.isOnline,
      keyword: req.query.keyword || req.query.search,
      fleetId: req.query.fleetId,
      sort: req.query.sort,
      sortField: req.query.sortField,
    };

    const cameraStreamResponse = await listCameraStreamDevices(query, {
      tenantId,
      companyId: String(driver.companyId),
    });

    const vssData = cameraStreamResponse?.data || {};
    const vssDevices = Array.isArray(vssData.dataList) ? vssData.dataList : [];

    const localDevices = await Camera.find({
      companyId: driver.companyId,
      isDeleted: false,
    }).lean();

    const localByDeviceId = new Map(
      localDevices.map((device) => [normalizeString(device.deviceId).toUpperCase(), device])
    );

    const devices = vssDevices.map((device) => {
      const deviceId = normalizeString(
        device.deviceno || device.deviceguid || device.deviceID || device.deviceId
      ).toUpperCase();
      const localDevice = localByDeviceId.get(deviceId) || null;

      return buildMobileDeviceItem(device, localDevice);
    });

    return sendResponse(
      res,
      {
        success: true,
        message: "Devices fetched successfully.",
        data: {
          totalCount: vssData.totalCount ?? devices.length,
          pageCount: vssData.pageCount ?? null,
          pageNum: vssData.pageNum ?? null,
          devices,
        },
      },
      200
    );
  } catch (error) {
    return sendResponse(
      res,
      {
        success: false,
        message:
          error instanceof CameraStreamApiError
            ? error.message
            : error.message || "Failed to fetch devices.",
        data: error.details || null,
      },
      error.statusCode || 502
    );
  }
};

const getLiveStreamUrl = async (req, res) => {
  try {
    const tenantId = getTenantIdFromRequest(req);
    const deviceId = normalizeString(req.body.deviceId);

    if (!tenantId) {
      return sendResponse(
        res,
        {
          success: false,
          message: "x-tenant-id header is required.",
          data: null,
        },
        400
      );
    }

    if (!deviceId) {
      return sendResponse(
        res,
        {
          success: false,
          message: "deviceId is required.",
          data: null,
        },
        400
      );
    }

    const driver = await resolveDriver(req);
    const response = await getCameraStreamLiveStreamUrl(
      deviceId,
      {
        channel: req.body.channel,
        chs: req.body.chs,
        stream: req.body.stream,
        wnum: req.body.wnum,
        panel: req.body.panel,
        buffer: req.body.buffer,
      },
      {
        tenantId,
        companyId: String(driver.companyId),
      }
    );

    return sendResponse(
      res,
      {
        success: true,
        message: response?.message || "Live stream URL generated successfully.",
        data: response?.data ?? response,
      },
      200
    );
  } catch (error) {
    return sendResponse(
      res,
      {
        success: false,
        message:
          error instanceof CameraStreamApiError
            ? error.message
            : error.message || "Failed to generate live stream URL.",
        data: error.details || null,
      },
      error.statusCode || 502
    );
  }
};

module.exports = {
  getDevices,
  getLiveStreamUrl,
};
