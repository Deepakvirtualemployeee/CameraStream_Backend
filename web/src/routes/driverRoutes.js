const express = require("express");
const {
  createDriver,
  listDrivers,
  getDriverById,
  updateDriverById,
  deleteDriverById,
  deactivateDriver,
  activateDriver,
  listCoDrivers,
  statesAndCitiesList,
} = require("../controllers/driverController");
const { protect } = require("../middlewares/authMiddleware");

const router = express.Router();

router.post("/", protect, createDriver);
router.get("/", protect, listDrivers);
router.get("/by-id", protect, getDriverById);
router.put("/", protect, updateDriverById);
router.delete("/", protect, deleteDriverById);
router.patch("/activate", protect, activateDriver);
router.patch("/deactivate", protect, deactivateDriver);
router.get("/co-drivers", protect, listCoDrivers);
router.get("/states", protect, statesAndCitiesList);

module.exports = router;
