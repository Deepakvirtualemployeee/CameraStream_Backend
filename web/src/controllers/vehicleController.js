const Vehicle = require("../models/vehicle.model");
const Driver = require("../models/driver.model");
const Company = require("../models/company.model");
const Camera = require("../models/camera.model");
const sendResponse = require("../utils/sendResponse");

const cameraSelection =
  "_id companyId deviceId deviceName deviceType audioVideoChannelQty channels status";

const validateCompany = async (companyId) => {
  if (!companyId) {
    return null;
  }

  return Company.findById(companyId);
};

const validateCamera = async (companyId, cameraId) => {
  if (!cameraId) {
    return null;
  }

  return Camera.findOne({
    _id: cameraId,
    companyId,
    isDeleted: false,
  }).select(cameraSelection);
};

const createVehicle = async (req, res) => {
  try {
    const {
      vehicleNumber,
      make,
      model,
      year,
      vin,
      fuelType,
      licensePlateState,
      licensePlateNumber,
      cameraId,
      companyId,
    } = req.body;

    if (!companyId) {
      return sendResponse(res, {
        success: false,
        message: "companyId is required in request body",
        status: 400,
      });
    }

    if (!vehicleNumber || !vin || !licensePlateNumber || !licensePlateState) {
      return sendResponse(res, {
        success: false,
        message:
          "Vehicle Number, VIN, License Plate Number and License Plate State are required",
        status: 400,
      });
    }

    const company = await validateCompany(companyId);
    if (!company) {
      return sendResponse(res, {
        success: false,
        message: "Company not found",
        status: 404,
      });
    }

    const vehicleNumberExists = await Vehicle.findOne({
      vehicleNumber,
      companyId,
    });
    if (vehicleNumberExists) {
      return sendResponse(res, {
        success: false,
        message: "Vehicle Number already exists in this company",
        status: 409,
      });
    }

    const vinExists = await Vehicle.findOne({ vin, companyId });
    if (vinExists) {
      return sendResponse(res, {
        success: false,
        message: "VIN already exists in this company",
        status: 409,
      });
    }

    if (cameraId) {
      const camera = await validateCamera(companyId, cameraId);
      if (!camera) {
        return sendResponse(res, {
          success: false,
          message: "Invalid camera: camera not found in this company",
          status: 404,
        });
      }
    }

    const vehicle = new Vehicle({
      companyId,
      vehicleNumber,
      make,
      model,
      year,
      vin,
      fuelType: fuelType || "Diesel",
      licensePlateState,
      licensePlateNumber,
      cameraId: cameraId || null,
      createdBy: req.user?._id,
      updatedBy: req.user?._id,
    });

    await vehicle.save();
    await vehicle.populate({ path: "cameraId", select: cameraSelection });

    return sendResponse(res, {
      success: true,
      message: "Vehicle created successfully",
      data: vehicle,
      status: 201,
    });
  } catch (err) {
    if (err.code === 11000) {
      const field = Object.keys(err.keyValue)[0];
      const value = err.keyValue[field];

      return sendResponse(res, {
        success: false,
        message: `Vehicle with this ${field} (${value}) already exists`,
        status: 409,
        data: null,
      });
    }

    console.error("Error in createVehicle:", err);
    return sendResponse(res, {
      success: false,
      message: "Error creating vehicle: " + err.message,
      data: {},
      status: 500,
    });
  }
};

const getVehicles = async (req, res) => {
  try {
    const {
      companyId,
      vehicleId,
      status,
      search,
      page = 1,
      limit = 20,
    } = req.query;

    if (!companyId) {
      return sendResponse(res, {
        success: false,
        message: "companyId and vehicleId is required in queryparams",
        status: 400,
      });
    }

    const company = await Company.findById(companyId);
    if (!company) {
      return sendResponse(res, {
        success: false,
        message: "Company not found",
        status: 404,
      });
    }

    const filter = { companyId, isDeleted: false };
    if (vehicleId) filter._id = vehicleId;
    if (status && status !== "All") filter.status = status;
    if (search) {
      filter.$or = [
        { vehicleNumber: { $regex: search, $options: "i" } },
        { vin: { $regex: search, $options: "i" } },
      ];
    }

    const skip = (Number(page) - 1) * Number(limit);

    const [vehicles, total] = await Promise.all([
      Vehicle.find(filter)
        .populate({ path: "cameraId", select: cameraSelection })
        .sort({ vehicleNumber: 1 })
        .skip(skip)
        .limit(Number(limit)),
      Vehicle.countDocuments(filter),
    ]);

    return sendResponse(res, {
      success: true,
      message: vehicleId
        ? "Vehicle fetched successfully"
        : "Vehicles fetched successfully",
      data: vehicles,
      total,
      currentPage: Number(page),
      totalPages: Math.ceil(total / Number(limit)),
      status: 200,
    });
  } catch (err) {
    console.error("Error in getVehicles:", err);
    return sendResponse(res, {
      success: false,
      message: "Error fetching vehicles: " + err.message,
      data: {},
      status: 500,
    });
  }
};

const getVehicleById = async (req, res) => {
  try {
    const { companyId, vehicleId } = req.query;
    if (!companyId || !vehicleId) {
      return sendResponse(res, {
        success: false,
        message: "Both companyId and vehicleId are required in queryparams",
        status: 400,
      });
    }

    const company = await validateCompany(companyId);
    if (!company) {
      return sendResponse(res, {
        success: false,
        message: "Company not found",
        status: 404,
      });
    }

    const vehicle = await Vehicle.findOne({
      _id: vehicleId,
      companyId,
      isDeleted: false,
    }).populate({ path: "cameraId", select: cameraSelection });

    if (!vehicle) {
      return sendResponse(res, {
        success: false,
        message: "Vehicle not found in this company",
        status: 404,
      });
    }

    return sendResponse(res, {
      success: true,
      data: vehicle,
      status: 200,
    });
  } catch (err) {
    console.error("Error in getVehicleById:", err);
    return sendResponse(res, {
      success: false,
      message: "Error fetching vehicle: " + err.message,
      data: {},
      status: 500,
    });
  }
};

const updateVehicle = async (req, res) => {
  try {
    const { companyId, ...update } = req.body;
    const { vehicleId } = req.query;

    if (!companyId || !vehicleId) {
      return sendResponse(res, {
        success: false,
        message: "  companyId  are required in body vehicleId in queryParams",
        status: 400,
      });
    }

    const company = await validateCompany(companyId);
    if (!company) {
      return sendResponse(res, {
        success: false,
        message: "Company not found",
        status: 404,
      });
    }

    if (update.vin) delete update.vin;

    if (Object.prototype.hasOwnProperty.call(update, "cameraId")) {
      if (update.cameraId) {
        const camera = await validateCamera(companyId, update.cameraId);
        if (!camera) {
          return sendResponse(res, {
            success: false,
            message: "Invalid camera: camera not found in this company",
            status: 404,
          });
        }
      } else {
        update.cameraId = null;
      }
    }

    update.updatedBy = req.user?._id;

    const vehicle = await Vehicle.findOneAndUpdate(
      { _id: vehicleId, companyId, isDeleted: false },
      update,
      { new: true }
    ).populate({ path: "cameraId", select: cameraSelection });

    if (!vehicle) {
      return sendResponse(res, {
        success: false,
        message: "Vehicle not found in this company",
        status: 404,
      });
    }

    return sendResponse(res, {
      success: true,
      message: "Vehicle updated successfully",
      data: vehicle,
      status: 200,
    });
  } catch (err) {
    console.error("Error in updateVehicle:", err);
    return sendResponse(res, {
      success: false,
      message: "Error updating vehicle: " + err.message,
      data: {},
      status: 500,
    });
  }
};

const deactivateVehicle = async (req, res) => {
  try {
    const { companyId, vehicleId } = req.query;
    if (!companyId || !vehicleId) {
      return sendResponse(res, {
        success: false,
        message: "Both companyId and vehicleId are required in queryParams",
        status: 400,
      });
    }

    const company = await validateCompany(companyId);
    if (!company) {
      return sendResponse(res, {
        success: false,
        message: "Company not found",
        status: 404,
      });
    }

    const vehicle = await Vehicle.findOneAndUpdate(
      { _id: vehicleId, companyId, isDeleted: false },
      { status: "Inactive", updatedBy: req.user?._id },
      { new: true }
    ).populate({ path: "cameraId", select: cameraSelection });

    if (!vehicle) {
      return sendResponse(res, {
        success: false,
        message: "Vehicle not found in this company",
        status: 404,
      });
    }

    return sendResponse(res, {
      success: true,
      message: "Vehicle deactivated successfully",
      data: vehicle,
      status: 200,
    });
  } catch (err) {
    return sendResponse(res, {
      success: false,
      message: "Error deactivating vehicle: " + err.message,
      data: {},
      status: 500,
    });
  }
};

const activateVehicle = async (req, res) => {
  try {
    const { companyId, vehicleId } = req.query;
    if (!companyId || !vehicleId) {
      return sendResponse(res, {
        success: false,
        message: "Both companyId and vehicleId are required in queryParams",
        status: 400,
      });
    }

    const company = await validateCompany(companyId);
    if (!company) {
      return sendResponse(res, {
        success: false,
        message: "Company not found",
        status: 404,
      });
    }

    const vehicle = await Vehicle.findOneAndUpdate(
      { _id: vehicleId, companyId, isDeleted: false },
      { status: "Active", updatedBy: req.user?._id },
      { new: true }
    ).populate({ path: "cameraId", select: cameraSelection });

    if (!vehicle) {
      return sendResponse(res, {
        success: false,
        message: "Vehicle not found in this company",
        status: 404,
      });
    }

    return sendResponse(res, {
      success: true,
      message: "Vehicle activated successfully",
      data: vehicle,
      status: 200,
    });
  } catch (err) {
    return sendResponse(res, {
      success: false,
      message: "Error activating vehicle: " + err.message,
      data: {},
      status: 500,
    });
  }
};

const unassignCamera = async (req, res) => {
  try {
    const { companyId, vehicleId } = req.query;
    if (!companyId || !vehicleId) {
      return sendResponse(res, {
        success: false,
        message: "Both companyId and vehicleId are required in queryParams",
        status: 400,
      });
    }

    const company = await validateCompany(companyId);
    if (!company) {
      return sendResponse(res, {
        success: false,
        message: "Company not found",
        status: 404,
      });
    }

    const vehicle = await Vehicle.findOneAndUpdate(
      { _id: vehicleId, companyId, isDeleted: false },
      { cameraId: null, updatedBy: req.user?._id },
      { new: true }
    ).populate({ path: "cameraId", select: cameraSelection });

    if (!vehicle) {
      return sendResponse(res, {
        success: false,
        message: "Vehicle not found in this company",
        status: 404,
      });
    }

    return sendResponse(res, {
      success: true,
      message: "Camera unassigned successfully",
      data: vehicle,
      status: 200,
    });
  } catch (err) {
    return sendResponse(res, {
      success: false,
      message: "Error unassigning camera: " + err.message,
      data: {},
      status: 500,
    });
  }
};

const deleteVehicle = async (req, res) => {
  try {
    const { companyId, vehicleId } = req.query;
    if (!companyId || !vehicleId) {
      return sendResponse(res, {
        success: false,
        message: "Both companyId and vehicleId are required in queryParams",
        status: 400,
      });
    }

    const company = await validateCompany(companyId);
    if (!company) {
      return sendResponse(res, {
        success: false,
        message: "Company not found",
        status: 404,
      });
    }

    const vehicle = await Vehicle.findOneAndUpdate(
      {
        _id: vehicleId,
        companyId,
        isDeleted: false,
      },
      { isDeleted: true, updatedBy: req.user?._id },
      { new: true }
    );

    if (!vehicle) {
      return sendResponse(res, {
        success: false,
        message: "Vehicle not found in this company",
        status: 404,
      });
    }

    return sendResponse(res, {
      success: true,
      message: "Vehicle deleted successfully",
      status: 200,
    });
  } catch (err) {
    return sendResponse(res, {
      success: false,
      message: "Error deleting vehicle: " + err.message,
      data: {},
      status: 500,
    });
  }
};

const getAvailableVehicles = async (req, res) => {
  try {
    const { companyId } = req.query;

    if (!companyId) {
      return sendResponse(res, {
        success: false,
        message: "companyId is required in  queryParams",
        status: 400,
      });
    }

    const company = await validateCompany(companyId);
    if (!company) {
      return sendResponse(res, {
        success: false,
        message: "Company not found",
        status: 404,
      });
    }

    const assignedVehicles = await Driver.find({
      companyId,
      assignedVehicleId: { $ne: null },
      isDeleted: false,
    }).distinct("assignedVehicleId");

    const vehicles = await Vehicle.find({
      companyId,
      _id: { $nin: assignedVehicles },
      status: "Active",
      isDeleted: false,
    })
      .populate({ path: "cameraId", select: cameraSelection })
      .sort({ vehicleNumber: 1 });

    return sendResponse(res, {
      success: true,
      message: "Available vehicles fetched successfully",
      data: vehicles,
      status: 200,
    });
  } catch (err) {
    console.error("Error in getAvailableVehicles:", err);
    return sendResponse(res, {
      success: false,
      message: "Error fetching available vehicles: " + err.message,
      data: {},
      status: 500,
    });
  }
};

const getAvailableVehiclesForElds = async (req, res) => {
  try {
    const { companyId } = req.query;

    if (!companyId) {
      return sendResponse(res, {
        success: false,
        message: "companyId is required in  queryParams",
        status: 400,
      });
    }

    const company = await Company.findById(companyId);
    if (!company) {
      return sendResponse(res, {
        success: false,
        message: "Company not found",
        status: 404,
      });
    }

    const vehicles = await Vehicle.find({
      companyId,
      status: "Active",
      isDeleted: false,
      cameraId: null,
    })
      .populate({ path: "cameraId", select: cameraSelection })
      .sort({ vehicleNumber: 1 });

    return sendResponse(res, {
      success: true,
      message: "Available vehicles fetched successfully",
      data: vehicles,
      status: 200,
    });
  } catch (err) {
    console.error("Error in getAvailableVehicles:", err);
    return sendResponse(res, {
      success: false,
      message: "Error fetching available vehicles: " + err.message,
      data: {},
      status: 500,
    });
  }
};

const getAllActiveVehicles = async (req, res) => {
  try {
    const { companyId } = req.query;

    if (!companyId) {
      return sendResponse(res, {
        success: false,
        message: "companyId is required.",
        status: 400,
      });
    }

    const company = await validateCompany(companyId);
    if (!company) {
      return sendResponse(res, {
        success: false,
        message: "Company not found.",
        status: 404,
      });
    }

    const vehicles = await Vehicle.find({
      companyId,
      status: "Active",
      isDeleted: { $ne: true },
    })
      .populate({ path: "cameraId", select: cameraSelection })
      .sort({ vehicleNumber: 1 });

    return sendResponse(res, {
      success: true,
      message: "Active vehicles fetched successfully.",
      data: vehicles,
      status: 200,
    });
  } catch (err) {
    console.error("Error fetching vehicles:", err);
    return sendResponse(res, {
      success: false,
      message: "Error fetching vehicles.",
      data: null,
      status: 500,
    });
  }
};

module.exports = {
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
};
