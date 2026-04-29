const sendResponse = require("../utils/sendResponse");
const Company = require("../models/company.model");
const {
  CameraStreamApiError,
  searchCameraStreamVideoRecords,
  createCameraStreamVideoDownloadTask,
  getCameraStreamVideoDownloadProgress,
  manageCameraStreamVideoDownloadTask,
  listCameraStreamVideoDownloadTasks,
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

const resolveVideoRequestContext = async (req, res) => {
  const tenantId = getTenantIdFromRequest(req);
  const companyId = typeof req.query.companyId === "string" ? req.query.companyId.trim() : "";

  if (!tenantId) {
    sendResponse(res, {
      success: false,
      message: "x-tenant-id header is required",
      status: 400,
    });
    return null;
  }

  if (!companyId) {
    sendResponse(res, {
      success: false,
      message: "companyId is required in query params",
      status: 400,
    });
    return null;
  }

  const company = await validateCompany(companyId);

  if (!company || company.isDeleted) {
    sendResponse(res, {
      success: false,
      message: "Company not found",
      status: 404,
    });
    return null;
  }

  return {
    tenantId,
    companyId: String(company._id),
  };
};

const searchVideoRecords = async (req, res) => {
  try {
    const context = await resolveVideoRequestContext(req, res);

    if (!context) {
      return;
    }

    const data = await searchCameraStreamVideoRecords(
      {
        ...req.body,
        companyId: context.companyId,
      },
      { tenantId: context.tenantId, companyId: context.companyId }
    );

    return sendResponse(res, {
      success: true,
      message: data?.message || "Records fetched successfully.",
      data: data?.data ?? data,
      status: 200,
    });
  } catch (error) {
    return sendResponse(res, {
      success: false,
      message:
        error instanceof CameraStreamApiError
          ? error.message
          : error.message || "Failed to fetch records from camera-stream service",
      status: error.statusCode || 502,
      data: error.details || {},
    });
  }
};

const createVideoDownloadTask = async (req, res) => {
  try {
    const context = await resolveVideoRequestContext(req, res);

    if (!context) {
      return;
    }

    const data = await createCameraStreamVideoDownloadTask(
      {
        ...req.body,
        companyId: context.companyId,
      },
      { tenantId: context.tenantId, companyId: context.companyId }
    );

    return sendResponse(res, {
      success: true,
      message: data?.message || "Video download task created successfully.",
      data: data?.data ?? data,
      status: 201,
    });
  } catch (error) {
    return sendResponse(res, {
      success: false,
      message:
        error instanceof CameraStreamApiError
          ? error.message
          : error.message || "Failed to create video download task from camera-stream service",
      status: error.statusCode || 502,
      data: error.details || {},
    });
  }
};

const getVideoDownloadProgress = async (req, res) => {
  try {
    const context = await resolveVideoRequestContext(req, res);

    if (!context) {
      return;
    }

    const data = await getCameraStreamVideoDownloadProgress(
      {
        ...req.body,
        companyId: context.companyId,
      },
      { tenantId: context.tenantId, companyId: context.companyId }
    );

    return sendResponse(res, {
      success: true,
      message: data?.message || "Video download progress fetched successfully.",
      data: data?.data ?? data,
      status: 200,
    });
  } catch (error) {
    return sendResponse(res, {
      success: false,
      message:
        error instanceof CameraStreamApiError
          ? error.message
          : error.message || "Failed to fetch video download progress from camera-stream service",
      status: error.statusCode || 502,
      data: error.details || {},
    });
  }
};

const manageVideoDownloadTask = async (req, res) => {
  try {
    const context = await resolveVideoRequestContext(req, res);

    if (!context) {
      return;
    }

    const data = await manageCameraStreamVideoDownloadTask(
      {
        ...req.body,
        companyId: context.companyId,
      },
      { tenantId: context.tenantId, companyId: context.companyId }
    );

    return sendResponse(res, {
      success: true,
      message: data?.message || "Video download task managed successfully.",
      data: data?.data ?? data,
      status: 200,
    });
  } catch (error) {
    return sendResponse(res, {
      success: false,
      message:
        error instanceof CameraStreamApiError
          ? error.message
          : error.message || "Failed to manage video download task from camera-stream service",
      status: error.statusCode || 502,
      data: error.details || {},
    });
  }
};

const listVideoDownloadTasks = async (req, res) => {
  try {
    const context = await resolveVideoRequestContext(req, res);

    if (!context) {
      return;
    }

    const data = await listCameraStreamVideoDownloadTasks(
      {
        ...req.body,
        companyId: context.companyId,
      },
      { tenantId: context.tenantId, companyId: context.companyId }
    );

    return sendResponse(res, {
      success: true,
      message: data?.message || "Video download tasks fetched successfully.",
      data: data?.data ?? data,
      status: 200,
    });
  } catch (error) {
    return sendResponse(res, {
      success: false,
      message:
        error instanceof CameraStreamApiError
          ? error.message
          : error.message || "Failed to fetch video download tasks from camera-stream service",
      status: error.statusCode || 502,
      data: error.details || {},
    });
  }
};

module.exports = {
  searchVideoRecords,
  createVideoDownloadTask,
  getVideoDownloadProgress,
  manageVideoDownloadTask,
  listVideoDownloadTasks,
};
