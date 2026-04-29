const express = require("express");
const {
  searchVideoRecords,
  createVedioDownloadTaskController,
  getMyDownloadedVideosController
} = require("../controllers/videoController");
const { protectMobile } = require("../middlewares/authMiddleware");

const router = express.Router();

router.post("/records/search", protectMobile, searchVideoRecords);
router.post("/download/tasks", protectMobile, createVedioDownloadTaskController);
router.post("/downloaded-videos",protectMobile, getMyDownloadedVideosController);
module.exports = router;
