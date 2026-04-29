const Vehicle = require("../models/vehicle.model");
const Driver = require("../models/driver.model");
const { sendResponse } = require("../utils/sendResponse");

const cameraSelection =
  "_id companyId deviceId deviceName deviceType audioVideoChannelQty channels status";

const getVehicles = async (req, res) => {
  try {
    const userId = req.userId || req.user?.id || req.user?._id;

    if (!userId) {
      return sendResponse(res, {
        success: false,
        message: "User not found in token",
        status: 401,
        data: null,
      });
    }

    const driver = await Driver.findOne({
      _id: userId,
      isDeleted: false,
      isActive: true,
    })
      .select("_id companyId assignedVehicleId")
      .lean();

    if (!driver) {
      return sendResponse(res, {
        success: false,
        message: "Driver not found",
        status: 404,
        data: null,
      });
    }

    if (!driver.assignedVehicleId) {
      return sendResponse(res, {
        success: false,
        message: "No vehicle assigned to this driver",
        status: 404,
        data: null,
      });
    }

    const vehicle = await Vehicle.findOne({
      _id: driver.assignedVehicleId,
      companyId: driver.companyId,
      isDeleted: false,
    })
      .populate({ path: "cameraId", select: cameraSelection })
      .lean();

    if (!vehicle) {
      return sendResponse(res, {
        success: false,
        message: "Assigned vehicle not found",
        status: 404,
        data: null,
      });
    }

    return sendResponse(res, {
      success: true,
      message: "Vehicle fetched successfully",
      data: vehicle,
      status: 200,
    });
  } catch (err) {
    console.error("Error in getVehicles:", err);
    return sendResponse(res, {
      success: false,
      message: "Error fetching vehicle: " + err.message,
      data: null,
      status: 500,
    });
  }
};

module.exports = {
  getVehicles,
};
