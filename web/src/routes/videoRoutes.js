const express = require("express");
const {
  searchVideoRecords,
  createVideoDownloadTask,
  getVideoDownloadProgress,
  manageVideoDownloadTask,
  listVideoDownloadTasks,
} = require("../controllers/videoController");
const { protect } = require("../middlewares/authMiddleware");

const router = express.Router();

router.post("/records/search", protect, searchVideoRecords);
router.post("/download/tasks", protect, createVideoDownloadTask);
router.post("/download/tasks/progress", protect, getVideoDownloadProgress);
router.post("/download/tasks/manage", protect, manageVideoDownloadTask);
router.post("/download/tasks/list", protect, listVideoDownloadTasks);

module.exports = router;
