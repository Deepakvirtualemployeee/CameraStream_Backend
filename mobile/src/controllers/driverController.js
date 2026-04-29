const Driver = require("../models/driver.model");
const Vehicle = require("../models/vehicle.model");
const Company = require("../models/company.models");
const { geoLocationList } = require("../../../states.json");
const { hashPassword } = require("../utils/hashPassword");
const { sendResponse } = require("../utils/sendResponse");

const getCompanyNow = () => new Date();

const validateCompany = async (companyId) => {
  if (!companyId) {
    return null;
  }

  return Company.findOne({ _id: companyId, isDeleted: false });
};

const validateVehicle = async (companyId, vehicleId) => {
  if (!vehicleId) {
    return null;
  }

  return Vehicle.findOne({
    _id: vehicleId,
    companyId,
    isDeleted: false,
  });
};

const driverPopulate = [
  { path: "assignedVehicleId", select: "vehicleNumber vin licensePlateNumber" },
  { path: "coDriverId", select: "userName firstName lastName email" },
];

const createDriver = async (req, res) => {
  try {
    const {
      email,
      password,
      confirmPassword,
      userName,
      firstName,
      lastName,
      phoneNumber,
      licenseState,
      licenseNumber,
      homeTerminal,
      assignedVehicleId,
      coDriverId,
      hosRules,
      cargoType,
      restart,
      restBreak,
      allowShortHaulException,
      allowSplitSleeperBerth,
      allowPersonalConveyance,
      allowYardMove,
      allowManualDriver,
      restrictDriverFromCreationDateAndTime,
      companyId,
    } = req.body;

    if (!companyId) {
      return sendResponse(res, {
        success: false,
        message: "companyId is required in body",
        status: 400,
      });
    }

    if (!email || !password || !firstName || !lastName || !phoneNumber || !userName) {
      return sendResponse(res, {
        success: false,
        message: "Required fields missing",
        status: 400,
      });
    }

    if (password !== confirmPassword) {
      return sendResponse(res, {
        success: false,
        message: "Password and Confirm Password do not match",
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

    const existingUser = await Driver.findOne({
      userName: String(userName).trim().toLowerCase(),
      isDeleted: false,
    }).collation({
      locale: "en",
      strength: 2,
    });

    if (existingUser) {
      return sendResponse(res, {
        success: false,
        message: "Username already exists. Please choose another.",
        status: 409,
      });
    }

    if (assignedVehicleId) {
      const vehicle = await validateVehicle(companyId, assignedVehicleId);
      if (!vehicle) {
        return sendResponse(res, {
          success: false,
          message: "Assigned vehicle not found in this company",
          status: 404,
        });
      }

      const existingDriver = await Driver.findOne({
        companyId,
        assignedVehicleId,
        isDeleted: false,
      });

      if (existingDriver) {
        return sendResponse(res, {
          success: false,
          message: "This vehicle is already assigned to another driver",
          status: 409,
        });
      }
    }

    if (coDriverId) {
      const coDriver = await Driver.findOne({
        _id: coDriverId,
        companyId,
        isDeleted: false,
      });

      if (!coDriver) {
        return sendResponse(res, {
          success: false,
          message: "Co-driver not found in this company",
          status: 404,
        });
      }
    }

    const hashedPassword = await hashPassword(password);

    const driver = new Driver({
      userName: String(userName).trim().toLowerCase(),
      firstName,
      lastName,
      email: String(email).trim().toLowerCase(),
      password: hashedPassword,
      phoneNumber,
      licenseState,
      licenseNumber,
      homeTerminal,
      assignedVehicleId: assignedVehicleId || null,
      coDriverId: coDriverId || null,
      hosRules,
      cargoType,
      restart,
      restBreak,
      allowShortHaulException,
      allowSplitSleeperBerth,
      allowPersonalConveyance,
      allowYardMove,
      allowManualDriver,
      restrictDriverFromCreationDateAndTime,
      companyId,
      isActive: true,
      activatedAt: getCompanyNow(),
      deactivatedAt: null,
      createdBy: req.userId || req.user?.id || req.user?._id,
      updatedBy: req.userId || req.user?.id || req.user?._id,
    });

    await driver.save();
    await driver.populate(driverPopulate);

    return sendResponse(res, {
      success: true,
      message: "Driver created successfully",
      data: { driver },
      status: 201,
    });
  } catch (err) {
    if (err.code === 11000) {
      const field = Object.keys(err.keyValue)[0];
      const value = err.keyValue[field];

      return sendResponse(res, {
        success: false,
        message: `Driver with this ${field} (${value}) already exists`,
        status: 409,
        data: null,
      });
    }

    console.error("Error creating driver:", err);
    return sendResponse(res, {
      success: false,
      message: "Error creating driver: " + err.message,
      status: 500,
      data: null,
    });
  }
};

const listDrivers = async (req, res) => {
  try {
    const {
      companyId,
      driverId,
      search,
      isActive,
      page = 1,
      limit = 20,
    } = req.query;

    if (!companyId) {
      return sendResponse(res, {
        success: false,
        message: "companyId is required in query params",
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

    const filter = { companyId, isDeleted: false };
    if (driverId) filter._id = driverId;
    if (isActive === "true" || isActive === "false") {
      filter.isActive = isActive === "true";
    }
    if (search) {
      filter.$or = [
        { email: { $regex: search, $options: "i" } },
        { userName: { $regex: search, $options: "i" } },
        { firstName: { $regex: search, $options: "i" } },
        { lastName: { $regex: search, $options: "i" } },
      ];
    }

    const skip = (Number(page) - 1) * Number(limit);

    const [drivers, total] = await Promise.all([
      Driver.find(filter)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(Number(limit))
        .populate(driverPopulate)
        .lean(),
      Driver.countDocuments(filter),
    ]);

    return sendResponse(res, {
      success: true,
      message: driverId
        ? "Driver fetched successfully"
        : "Drivers fetched successfully",
      data: drivers,
      total,
      currentPage: Number(page),
      totalPages: Math.ceil(total / Number(limit)),
      status: 200,
    });
  } catch (err) {
    console.error("Error in listDrivers:", err);
    return sendResponse(res, {
      success: false,
      message: "Error fetching drivers: " + err.message,
      status: 500,
    });
  }
};

const getDriverById = async (req, res) => {
  try {
    const { companyId, driverId } = req.query;

    if (!companyId || !driverId) {
      return sendResponse(res, {
        success: false,
        message: "Both companyId and driverId are required in queryParams",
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

    const driver = await Driver.findOne({
      _id: driverId,
      companyId,
      isDeleted: false,
    }).populate(driverPopulate);

    if (!driver) {
      return sendResponse(res, {
        success: false,
        message: "Driver not found in this company",
        status: 404,
      });
    }

    return sendResponse(res, {
      success: true,
      message: "Driver fetched successfully",
      data: driver,
      status: 200,
    });
  } catch (err) {
    console.error("Error in getDriverById:", err);
    return sendResponse(res, {
      success: false,
      message: "Error fetching driver: " + err.message,
      status: 500,
      data: {},
    });
  }
};

const updateDriverById = async (req, res) => {
  try {
    const {
      companyId,
      password,
      confirmPassword,
      userName,
      assignedVehicleId,
      coDriverId,
      ...update
    } = req.body;
    const { driverId } = req.query;

    if (!companyId || !driverId) {
      return sendResponse(res, {
        success: false,
        message: "companyId in body and driverId in query params are required",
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

    const driver = await Driver.findOne({
      _id: driverId,
      companyId,
      isDeleted: false,
    });

    if (!driver) {
      return sendResponse(res, {
        success: false,
        message: "Driver not found in this company",
        status: 404,
      });
    }

    delete update.email;
    delete update.password;

    if (userName && userName.trim() !== "") {
      const existingUser = await Driver.findOne({
        companyId,
        userName: userName.trim().toLowerCase(),
        _id: { $ne: driverId },
        isDeleted: false,
      }).collation({ locale: "en", strength: 2 });

      if (existingUser) {
        return sendResponse(res, {
          success: false,
          message: "Username already exists. Please choose another.",
          status: 409,
        });
      }

      update.userName = userName.trim().toLowerCase();
    }

    if (password || confirmPassword) {
      if (password !== confirmPassword) {
        return sendResponse(res, {
          success: false,
          message: "Password and Confirm Password do not match",
          status: 400,
        });
      }

      if (password && password.trim() !== "") {
        update.password = await hashPassword(password);
      }
    }

    if (Object.prototype.hasOwnProperty.call(req.body, "assignedVehicleId")) {
      if (assignedVehicleId) {
        const vehicle = await validateVehicle(companyId, assignedVehicleId);
        if (!vehicle) {
          return sendResponse(res, {
            success: false,
            message: "Assigned vehicle not found in this company",
            status: 404,
          });
        }

        const existingDriver = await Driver.findOne({
          companyId,
          assignedVehicleId,
          _id: { $ne: driverId },
          isDeleted: false,
        });

        if (existingDriver) {
          return sendResponse(res, {
            success: false,
            message: "This vehicle is already assigned to another driver",
            status: 409,
          });
        }

        update.assignedVehicleId = assignedVehicleId;
      } else {
        update.assignedVehicleId = null;
      }
    }

    if (Object.prototype.hasOwnProperty.call(req.body, "coDriverId")) {
      if (coDriverId) {
        if (String(coDriverId) === String(driverId)) {
          return sendResponse(res, {
            success: false,
            message: "Driver cannot be assigned as their own co-driver",
            status: 400,
          });
        }

        const coDriver = await Driver.findOne({
          _id: coDriverId,
          companyId,
          isDeleted: false,
        });

        if (!coDriver) {
          return sendResponse(res, {
            success: false,
            message: "Co-driver not found in this company",
            status: 404,
          });
        }

        update.coDriverId = coDriverId;
      } else {
        update.coDriverId = null;
      }
    }

    update.updatedBy = req.userId || req.user?.id || req.user?._id;

    const updatedDriver = await Driver.findOneAndUpdate(
      { _id: driverId, companyId, isDeleted: false },
      update,
      { new: true }
    ).populate(driverPopulate);

    return sendResponse(res, {
      success: true,
      message: "Driver updated successfully",
      data: updatedDriver,
      status: 200,
    });
  } catch (err) {
    console.error("Error in updateDriverById:", err);
    return sendResponse(res, {
      success: false,
      message: "Error updating driver: " + err.message,
      status: 500,
    });
  }
};

const deleteDriverById = async (req, res) => {
  try {
    const { companyId, driverId } = req.query;

    if (!companyId || !driverId) {
      return sendResponse(res, {
        success: false,
        message: "Both companyId and driverId are required in queryParams",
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

    const driver = await Driver.findOneAndUpdate(
      { _id: driverId, companyId, isDeleted: false },
      { isDeleted: true, updatedBy: req.userId || req.user?.id || req.user?._id },
      { new: true }
    );

    if (!driver) {
      return sendResponse(res, {
        success: false,
        message: "Driver not found in this company",
        status: 404,
      });
    }

    return sendResponse(res, {
      success: true,
      message: "Driver deleted successfully",
      status: 200,
    });
  } catch (err) {
    console.error("Error in deleteDriverById:", err);
    return sendResponse(res, {
      success: false,
      message: "Error deleting driver: " + err.message,
      status: 500,
    });
  }
};

const activateDriver = async (req, res) => {
  try {
    const { driverId, companyId } = req.query;

    if (!companyId || !driverId) {
      return sendResponse(res, {
        success: false,
        message: "companyId and driverId in Params are required",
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

    const driver = await Driver.findOneAndUpdate(
      { _id: driverId, companyId, isDeleted: false },
      {
        isActive: true,
        activatedAt: getCompanyNow(),
        deactivatedAt: null,
        updatedBy: req.userId || req.user?.id || req.user?._id,
      },
      { new: true }
    ).populate(driverPopulate);

    if (!driver) {
      return sendResponse(res, {
        success: false,
        message: "Driver not found in this company",
        status: 404,
      });
    }

    return sendResponse(res, {
      success: true,
      message: "Driver activated successfully",
      data: driver,
      status: 200,
    });
  } catch (err) {
    console.error("Error in activateDriver:", err);
    return sendResponse(res, {
      success: false,
      message: "Error activating driver: " + err.message,
      status: 500,
    });
  }
};

const deactivateDriver = async (req, res) => {
  try {
    const { driverId, companyId } = req.query;

    if (!companyId || !driverId) {
      return sendResponse(res, {
        success: false,
        message: "companyId and driverId in Params are required",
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

    const driver = await Driver.findOneAndUpdate(
      { _id: driverId, companyId, isDeleted: false },
      {
        isActive: false,
        deactivatedAt: getCompanyNow(),
        updatedBy: req.userId || req.user?.id || req.user?._id,
      },
      { new: true }
    ).populate(driverPopulate);

    if (!driver) {
      return sendResponse(res, {
        success: false,
        message: "Driver not found in this company",
        status: 404,
      });
    }

    return sendResponse(res, {
      success: true,
      message: "Driver deactivated successfully",
      data: driver,
      status: 200,
    });
  } catch (err) {
    console.error("Error in deactivateDriver:", err);
    return sendResponse(res, {
      success: false,
      message: "Error deactivating driver: " + err.message,
      status: 500,
    });
  }
};

const listCoDrivers = async (req, res) => {
  try {
    const { companyId, driverId } = req.query;

    if (!companyId) {
      return sendResponse(res, {
        success: false,
        message: "companyId is required in query params",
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

    const filter = {
      companyId,
      isActive: true,
      isDeleted: false,
    };

    if (driverId) {
      filter._id = { $ne: driverId };
    }

    const coDrivers = await Driver.find(filter)
      .select("userName firstName lastName email phoneNumber")
      .sort({ firstName: 1, lastName: 1 });

    return sendResponse(res, {
      success: true,
      message: "Available co-drivers fetched successfully",
      data: coDrivers,
      status: 200,
    });
  } catch (err) {
    console.error("Error in listCoDrivers:", err);
    return sendResponse(res, {
      success: false,
      message: "Error fetching co-drivers: " + err.message,
      status: 500,
    });
  }
};

const statesAndCitiesList = async (req, res) => {
  try {
    const groupedData = geoLocationList.reduce((acc, item) => {
      if (!acc[item.State]) {
        acc[item.State] = [];
      }

      acc[item.State].push({
        city: item.City,
      });

      return acc;
    }, {});

    const result = Object.keys(groupedData).map((state) => ({
      state,
      cities: groupedData[state],
    }));

    return sendResponse(res, {
      success: true,
      message: "States and Cities fetched successfully",
      status: 200,
      data: result,
    });
  } catch (err) {
    console.error("Error in statesAndCitiesList:", err);
    return sendResponse(res, {
      success: false,
      message: "Error fetching states and cities: " + err.message,
      status: 500,
    });
  }
};

module.exports = {
  createDriver,
  listDrivers,
  getDriverById,
  updateDriverById,
  deleteDriverById,
  deactivateDriver,
  activateDriver,
  listCoDrivers,
  statesAndCitiesList,
};
