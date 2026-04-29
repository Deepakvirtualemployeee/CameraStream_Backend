const {
  searchRecords,
  createVideoDownloadTask,
  getVideoDownloadProgress,
  manageVideoDownloadTask,
  listVideoDownloadTasks,
  getLocalVideoDownloadTasks
} = require("../services/video.service");

const searchRecordsController = async (req, res, next) => {
  try {
    const data = await searchRecords(req.tenantConn, req.tenantId, req.companyInfo, req.body);

    return res.status(200).json({
      success: true,
      message: "Records fetched successfully.",
      data,
    });
  } catch (error) {
    return next(error);
  }
};

const createVideoDownloadTaskController = async (req, res, next) => {
  try {
    const data = await createVideoDownloadTask(
      req.tenantConn,
      req.tenantId,
      req.companyInfo,
      req.body,
      req
    );

    return res.status(201).json({
      success: true,
      message: "Video download task created successfully.",
      data,
    });
  } catch (error) {
    return next(error);
  }
};

const getVideoDownloadProgressController = async (req, res, next) => {
  try {
    const data = await getVideoDownloadProgress(
      req.tenantConn,
      req.tenantId,
      req.companyInfo,
      req.body
    );

    return res.status(200).json({
      success: true,
      message: "Video download progress fetched successfully.",
      data,
    });
  } catch (error) {
    return next(error);
  }
};

const manageVideoDownloadTaskController = async (req, res, next) => {
  try {
    const data = await manageVideoDownloadTask(
      req.tenantConn,
      req.tenantId,
      req.companyInfo,
      req.body
    );

    return res.status(200).json({
      success: true,
      message: "Video download task managed successfully.",
      data,
    });
  } catch (error) {
    return next(error);
  }
};

const listVideoDownloadTasksController = async (req, res, next) => {
  try {
    const data = await listVideoDownloadTasks(
      req.tenantConn,
      req.tenantId,
      req.companyInfo,
      req.body
    );

    return res.status(200).json({
      success: true,
      message: "Video download tasks fetched successfully.",
      data,
    });
  } catch (error) {
    return next(error);
  }
};
const getLocalVideoDownloadTasksController = async (req, res, next) => {
  try {
    const data = await getLocalVideoDownloadTasks(
      req.tenantConn,
      req.tenantId,
      req.companyInfo,
      req.body
    );

    return res.status(200).json({
      success: true,
      message: "Local video download tasks fetched successfully.",
      data,
    });
  } catch (error) {
    return next(error);
  }
};
 
 

module.exports = {
  searchRecordsController,
  createVideoDownloadTaskController,
  getVideoDownloadProgressController,
  manageVideoDownloadTaskController,
  listVideoDownloadTasksController,
  getLocalVideoDownloadTasksController
};
