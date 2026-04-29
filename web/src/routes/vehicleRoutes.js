const express = require("express");
const {
  createVehicle,
  getVehicles,
  getVehicleById,
  updateVehicle,
  deactivateVehicle,
  activateVehicle,
  unassignCamera,
  deleteVehicle,
  getAvailableVehicles,
  getAvailableVehiclesForElds,
  getAllActiveVehicles,
} = require("../controllers/vehicleController");
const { protect } = require("../middlewares/authMiddleware");

const router = express.Router();

router.post("/", protect, createVehicle);
router.get("/", protect, getVehicles);
router.get("/by-id", protect, getVehicleById);
router.put("/", protect, updateVehicle);
router.patch("/deactivate", protect, deactivateVehicle);
router.patch("/activate", protect, activateVehicle);
router.patch("/unassign-camera", protect, unassignCamera);
router.delete("/", protect, deleteVehicle);
router.get("/available", protect, getAvailableVehicles);
router.get("/available-for-elds", protect, getAvailableVehiclesForElds);
router.get("/active", protect, getAllActiveVehicles);

module.exports = router;
