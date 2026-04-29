const express = require("express");
const {
  createDevice,
  getDevices,
  getDeviceById,
  updateDevice,
  deleteDevice,
} = require("../controllers/deviceController");
const { protect } = require("../middlewares/authMiddleware");

const router = express.Router();

router.post("/", protect, createDevice);
router.get("/", protect, getDevices);
router.get("/by-id", protect, getDeviceById);
router.put("/", protect, updateDevice);
router.delete("/", protect, deleteDevice);

module.exports = router;
