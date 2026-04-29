const {
  addDevice,
  updateDevice,
  removeDevice,
  listDevices,
  buildLiveStreamUrl,
  getSingleDeviceOnlineStatus,
  getMultipleDevicesOnlineStatus,
  getDevicesGpsStatus,
} = require("../services/cameraDevice.service");

const createDeviceController = async (req, res, next) => {
  try {
    const data = await addDevice(req.tenantConn, req.tenantId, req.companyInfo, req.body);

    return res.status(201).json({
      success: true,
      message: "Device created successfully.",
      data,
    });
  } catch (error) {
    return next(error);
  }
};

const updateDeviceController = async (req, res, next) => {
  try {
    const data = await updateDevice(
      req.tenantConn,
      req.tenantId,
      req.companyInfo,
      req.params.deviceId,
      req.body
    );

    return res.status(200).json({
      success: true,
      message: "Device updated successfully.",
      data,
    });
  } catch (error) {
    return next(error);
  }
};

const deleteDeviceController = async (req, res, next) => {
  try {
    const data = await removeDevice(
      req.tenantConn,
      req.tenantId,
      req.companyInfo,
      req.params.deviceId,
      req.body
    );

    return res.status(200).json({
      success: true,
      message: "Device deleted successfully.",
      data,
    });
  } catch (error) {
    return next(error);
  }
};

const listDevicesController = async (req, res, next) => {
  try {
    const data = await listDevices(req.tenantConn, req.tenantId, req.query);

    return res.status(200).json({
      success: true,
      message: "Devices fetched successfully.",
      data,
    });
  } catch (error) {
    return next(error);
  }
};

const getLiveStreamUrlController = async (req, res, next) => {
  try {
    const data = await buildLiveStreamUrl(req.params.deviceId, req.query);

    return res.status(200).json({
      success: true,
      message: "Live stream URL generated successfully.",
      data,
    });
  } catch (error) {
    return next(error);
  }
};

const getSingleDeviceOnlineStatusController = async (req, res, next) => {
  try {
    const data = await getSingleDeviceOnlineStatus(
      req.tenantConn,
      req.tenantId,
      req.companyInfo,
      req.body
    );

    return res.status(200).json({
      success: true,
      message: "Device online status fetched successfully.",
      data,
    });
  } catch (error) {
    return next(error);
  }
};

const getMultipleDevicesOnlineStatusController = async (req, res, next) => {
  try {
    const data = await getMultipleDevicesOnlineStatus(
      req.tenantConn,
      req.tenantId,
      req.companyInfo,
      req.body
    );

    return res.status(200).json({
      success: true,
      message: "Multiple device online statuses fetched successfully.",
      data,
    });
  } catch (error) {
    return next(error);
  }
};

const getDevicesGpsStatusController = async (req, res, next) => {
  try {
    const data = await getDevicesGpsStatus(
      req.tenantConn,
      req.tenantId,
      req.companyInfo,
      req.body
    );

    return res.status(200).json({
      success: true,
      message: "Device GPS status fetched successfully.",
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
  createDeviceController,
  updateDeviceController,
  deleteDeviceController,
  listDevicesController,
  getLiveStreamUrlController,
  getSingleDeviceOnlineStatusController,
  getMultipleDevicesOnlineStatusController,
  getDevicesGpsStatusController,
  getLocalVideoDownloadTasksController
};
