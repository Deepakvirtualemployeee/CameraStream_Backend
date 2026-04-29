const Driver = require("../models/driver.model");
const { sendResponse } = require("../utils/sendResponse");
const {
  CameraStreamApiError,
  searchCameraStreamVideoRecords,
  createCameraStreamVideoDownloadTask,
  getCameraStreamLocalVideoTasks
} = require("../services/cameraStream.service");

const getTenantIdFromRequest = (req) => {
  const tenantIdHeader = req.headers["x-tenant-id"];
  return typeof tenantIdHeader === "string" ? tenantIdHeader.trim() : "";
};

const resolveDriverCompanyId = async (req) => {
  const userId =
    req.userId ||
    req.user?.id ||
    req.user?._id ||
    req.user?.userId;
    console.log

  const companyIdFromToken = req.user?.companyId;

  if (!userId) {
    const error = new Error("User not found in token.");
    error.statusCode = 401;
    throw error;
  }

  if (companyIdFromToken) {
    return String(companyIdFromToken);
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

  if (!driver.companyId) {
    const error = new Error("Driver company is not assigned.");
    error.statusCode = 400;
    throw error;
  }

  return String(driver.companyId);
};
const searchVideoRecords = async (req, res) => {
  try {
    const tenantId = getTenantIdFromRequest(req);

    if (!tenantId) {
      return sendResponse(res, {
        success: false,
        message: "x-tenant-id header is required.",
        data: null,
      }, 400);
    }

    const response = await searchCameraStreamVideoRecords(req.body, { tenantId });

    return sendResponse(res, {
      success: true,
      message: response?.message || "Records fetched successfully.",
      data: response?.data ?? response,
    }, 200);
  } catch (error) {
    return sendResponse(res, {
      success: false,
      message:
        error instanceof CameraStreamApiError
          ? error.message
          : error.message || "Failed to fetch records from camera-stream service.",
      data: error.details || null,
    }, error.statusCode || 502);
  }
};

const createVedioDownloadTaskController = async (req, res) => {
  try {
    const tenantId = getTenantIdFromRequest(req);

    if (!tenantId) {
      return sendResponse(res, {
        success: false,
        message: "x-tenant-id header is required.",
        data: null,
      }, 400);
    }

    const companyId = await resolveDriverCompanyId(req);

    const driverName =
      
      req.user?.userName
     console.log("Resolved companyId and driverName for video download task:", { companyId, driverName });

    const response = await createCameraStreamVideoDownloadTask(
      {
        ...req.body,
        companyId,
        driverName,
      },
      { tenantId }
    );

    return sendResponse(res, {
      success: true,
      message: response?.message || "Video download task created successfully.",
      data: response?.data ?? response,
    }, 201);
  } catch (error) {
    return sendResponse(res, {
      success: false,
      message:
        error instanceof CameraStreamApiError
          ? error.message
          : error.message || "Failed to create video download task in camera-stream service.",
      data: error.details || null,
    }, error.statusCode || 502);
  }
};
const getMyDownloadedVideosController = async (req, res) => {
  try {
    const tenantId = getTenantIdFromRequest(req);

    if (!tenantId) {
      return sendResponse(res, {
        success: false,
        message: "x-tenant-id header is required.",
        data: null,
      }, 400);
    }

    const companyId = await resolveDriverCompanyId(req);

    const driverName =
      req.user?.userName ||
      req.user?.name ||
      req.user?.fullName ||
      null;

    const response = await getCameraStreamLocalVideoTasks(
      {
        ...req.body,
        companyId,
        driverName,
      },
      { tenantId }
    );

    return sendResponse(res, {
      success: true,
      message: response?.message || "Downloaded videos fetched successfully.",
      data: response?.data ?? response,
    }, 200);
  } catch (error) {
    return sendResponse(res, {
      success: false,
      message:
        error instanceof CameraStreamApiError
          ? error.message
          : error.message || "Failed to fetch downloaded videos.",
      data: error.details || null,
    }, error.statusCode || 502);
  }
};
module.exports = {
  searchVideoRecords,
  createVedioDownloadTaskController,
  getMyDownloadedVideosController
};
