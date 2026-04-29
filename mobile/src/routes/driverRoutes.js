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
const { protectMobile } = require("../middlewares/authMiddleware");

const router = express.Router();

router.post("/", protectMobile, createDriver);
router.get("/", protectMobile, listDrivers);
router.get("/by-id", protectMobile, getDriverById);
router.put("/", protectMobile, updateDriverById);
router.delete("/", protectMobile, deleteDriverById);
router.patch("/activate", protectMobile, activateDriver);
router.patch("/deactivate", protectMobile, deactivateDriver);
router.get("/co-drivers", protectMobile, listCoDrivers);
router.get("/states", protectMobile, statesAndCitiesList);

module.exports = router;
