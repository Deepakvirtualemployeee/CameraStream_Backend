const express = require("express");
const { getDevices, getLiveStreamUrl } = require("../controllers/deviceController");
const { protectMobile } = require("../middlewares/authMiddleware");

const router = express.Router();

router.post("/live-stream", protectMobile, getLiveStreamUrl);
router.get("/", protectMobile, getDevices);

module.exports = router;
