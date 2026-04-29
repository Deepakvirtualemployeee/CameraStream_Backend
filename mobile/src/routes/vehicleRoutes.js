const express = require("express");
const { getVehicles } = require("../controllers/vehicleController");
const { protectMobile } = require("../middlewares/authMiddleware");

const router = express.Router();

router.get("/", protectMobile, getVehicles);

module.exports = router;
