const { getTenantModel } = require("./tenant.model");
const { getVssTokenModel } = require("./vssToken.model");
const { getUserModel } = require("./user.model");
const { getDriverModel } = require("./driver.model");
const { getVehicleModel } = require("./vehicle.model");
const { getLogModel } = require("./log.model");
const { getHOSEventModel } = require("./hos.model");
const { getInspectionModel } = require("./inspection.model");
 
const { getDeviceModel } = require("./device.model");
const { getTripModel } = require("./trip.model");
const { getCameraStreamModel } = require("./cameraStream.model");
const { getCameraDeviceModel } = require("./cameraDevice.model");
const { getCameraFleetModel } = require("./cameraFleet.model");
const { getCameraDeviceStatusModel } = require("./cameraDeviceStatus.model");
const { getCameraRecordSearchModel } = require("./cameraRecordSearch.model");
const { getCameraVideoDownloadTaskModel } = require("./cameraVideoDownloadTask.model");

module.exports = {
  getTenantModel,
  getVssTokenModel,
  getUserModel,
  getDriverModel,
  getVehicleModel,
  getLogModel,
  getHOSEventModel,
  getInspectionModel,
 
  getDeviceModel,
  getTripModel,
  getCameraStreamModel,
  getCameraDeviceModel,
  getCameraFleetModel,
  getCameraDeviceStatusModel,
  getCameraRecordSearchModel,
  getCameraVideoDownloadTaskModel,
};
