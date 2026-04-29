const express = require("express");
const {
  createCamera,
  getCameras,
  getCameraById,
  updateCamera,
  deactivateCamera,
  activateCamera,
  deleteCamera,
  getAllActiveCameras,
} = require("../controllers/cameraController");
const { protect } = require("../middlewares/authMiddleware");

const router = express.Router();

router.post("/", protect, createCamera);
router.get("/", protect, getCameras);
router.get("/by-id", protect, getCameraById);
router.put("/", protect, updateCamera);
router.patch("/deactivate", protect, deactivateCamera);
router.patch("/activate", protect, activateCamera);
router.delete("/", protect, deleteCamera);
router.get("/active", protect, getAllActiveCameras);

module.exports = router;
