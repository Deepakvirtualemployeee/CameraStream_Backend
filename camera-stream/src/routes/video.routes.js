const express = require("express");
const {
  searchRecordsController,
  createVideoDownloadTaskController,
  getVideoDownloadProgressController,
  manageVideoDownloadTaskController,
  listVideoDownloadTasksController,
  getLocalVideoDownloadTasksController
} = require("../controllers/video.controller");
const { attachTenant } = require("../middlewares/tenantMiddleware");
const { attachCompanyContext } = require("../middlewares/companyContextMiddleware");
const { optionallyProtectTenantRoute } = require("../middlewares/authMiddleware");

const router = express.Router();

router.use(attachTenant);
router.use(optionallyProtectTenantRoute);
router.use(attachCompanyContext);

router.post("/records/search", searchRecordsController);
router.post("/download/tasks", createVideoDownloadTaskController);
router.post("/download/tasks/progress", getVideoDownloadProgressController);
router.post("/download/tasks/manage", manageVideoDownloadTaskController);
router.post("/download/tasks/list", listVideoDownloadTasksController);
router.post("/local-tasks", getLocalVideoDownloadTasksController);
module.exports = router;
