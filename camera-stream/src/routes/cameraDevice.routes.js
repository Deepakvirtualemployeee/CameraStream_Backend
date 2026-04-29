const express = require("express");
const {
  createDeviceController,
  updateDeviceController,
  deleteDeviceController,
  listDevicesController,
  getLiveStreamUrlController,
  getSingleDeviceOnlineStatusController,
  getMultipleDevicesOnlineStatusController,
  getDevicesGpsStatusController,
  getLocalVideoDownloadTasksController
} = require("../controllers/device.controller");
const { attachTenant } = require("../middlewares/tenantMiddleware");
const { attachCompanyContext } = require("../middlewares/companyContextMiddleware");
const { optionallyProtectTenantRoute } = require("../middlewares/authMiddleware");

const router = express.Router();

router.use(attachTenant);
router.use(optionallyProtectTenantRoute);
router.use(attachCompanyContext);

router.post("/", createDeviceController);
router.post("/online-status", getSingleDeviceOnlineStatusController);
router.post("/online-status/bulk", getMultipleDevicesOnlineStatusController);
router.post("/gps-status", getDevicesGpsStatusController);
router.get("/live-stream/:deviceId", getLiveStreamUrlController);
router.put("/:deviceId", updateDeviceController);
router.delete("/:deviceId", deleteDeviceController);
router.get("/", listDevicesController);
router.post("/local-tasks", getLocalVideoDownloadTasksController);
module.exports = router;
