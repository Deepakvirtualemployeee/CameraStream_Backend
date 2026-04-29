const Company = require("../models/company.model");
const sendResponse = require("../utils/sendResponse");
const {
  CameraStreamApiError,
  createCameraStreamFleet,
  updateCameraStreamFleet,
} = require("../services/cameraStream.service");

const getTenantIdFromRequest = (req) => {
  const tenantIdHeader = req.headers["x-tenant-id"];
  return typeof tenantIdHeader === "string" ? tenantIdHeader.trim() : "";
};

const buildCameraStreamCompanyPayload = (company) => ({
  companyId: String(company._id),
  companyName: company.companyName,
  dotNumber: company.dotNumber,
  timeZoneId: company.timeZoneId,
  address: company.address,
  phoneNumber: company.phoneNumber,
  contacts: company.phoneNumber,
  email: company.email || "",
  terminals: Array.isArray(company.terminals)
    ? company.terminals.map((terminal) => ({
        timeZone: terminal.timeZone,
        address: terminal.address,
      }))
    : [],
});

const getCompanies = async (req, res) => {
  try {
    const { search = "", status, page = 1, limit = 10 } = req.query;
    const parsedPage = Math.max(Number(page) || 1, 1);
    const parsedLimit = Math.max(Number(limit) || 10, 1);
    const query = { isDeleted: false };

    if (status) {
      query.status = new RegExp(`^${status}$`, "i");
    }

    if (search) {
      query.$or = [
        { companyName: new RegExp(search, "i") },
        { dotNumber: new RegExp(search, "i") },
      ];
    }

    const [companies, total] = await Promise.all([
      Company.find(query)
        .skip((parsedPage - 1) * parsedLimit)
        .limit(parsedLimit)
        .sort({ createdAt: -1 })
        .lean(),
      Company.countDocuments(query),
    ]);

    return sendResponse(res, {
      success: true,
      message: "Companies fetched successfully",
      data: companies,
      total,
      currentPage: parsedPage,
      totalPages: Math.ceil(total / parsedLimit) || 1,
      status: 200,
    });
  } catch (error) {
    return sendResponse(res, {
      success: false,
      message: error.message || "Error fetching companies",
      status: 500,
      data: [],
    });
  }
};

const getCompanyById = async (req, res) => {
  try {
    const { id } = req.query;

    if (!id) {
      return sendResponse(res, {
        success: false,
        message: "id is required in query params",
        status: 400,
      });
    }

    const company = await Company.findOne({ _id: id, isDeleted: false }).lean();

    if (!company) {
      return sendResponse(res, {
        success: false,
        message: "Company not found",
        status: 404,
      });
    }

    return sendResponse(res, {
      success: true,
      message: "Company fetched successfully",
      data: company,
      status: 200,
    });
  } catch (error) {
    return sendResponse(res, {
      success: false,
      message: error.message || "Error fetching company",
      status: 400,
    });
  }
};

const createCompany = async (req, res) => {
  try {
    const tenantId = getTenantIdFromRequest(req);
    const {
      companyName,
      dotNumber,
      timeZoneId,
      address,
      phoneNumber = "",
      email = "",
      terminals = [],
    } = req.body;

    if (!tenantId) {
      return sendResponse(res, {
        success: false,
        message: "x-tenant-id header is required",
        status: 400,
      });
    }

    if (!companyName || !dotNumber || !timeZoneId) {
      return sendResponse(res, {
        success: false,
        message: "Company name, DOT number and Time Zone are required",
        status: 400,
      });
    }

    const existing = await Company.findOne({
      $or: [
        { companyName: new RegExp(`^${companyName}$`, "i") },
        { dotNumber },
      ],
      isDeleted: false,
    });

    if (existing) {
      return sendResponse(res, {
        success: false,
        message: "Company with the same name or DOT number already exists",
        status: 409,
      });
    }

    const company = new Company({
      companyName,
      dotNumber,
      timeZoneId,
      address,
      phoneNumber,
      email,
      terminals: terminals.map((terminal) => ({
        timeZone: terminal.timeZone,
        address: terminal.address,
      })),
    });

    await company.save();

    try {
      const cameraStreamResponse = await createCameraStreamFleet(
        buildCameraStreamCompanyPayload(company.toObject()),
        { tenantId, companyId: String(company._id) }
      );

      company.fleetGUID = cameraStreamResponse?.data?.fleetGUID || "";
      company.cameraStreamCompanyId = String(company._id);
      await company.save();
    } catch (error) {
      await Company.findByIdAndDelete(company._id);

      return sendResponse(res, {
        success: false,
        message:
          error instanceof CameraStreamApiError
            ? error.message
            : error.message || "Failed to sync company with camera-stream service",
        status: error.statusCode || 502,
      });
    }

    return sendResponse(res, {
      success: true,
      message: "Company created successfully",
      data: company,
      status: 201,
    });
  } catch (error) {
    return sendResponse(res, {
      success: false,
      message: error.message || "Error creating company",
      status: 400,
    });
  }
};

const updateCompany = async (req, res) => {
  try {
    const tenantId = getTenantIdFromRequest(req);
    const { id } = req.query;
    const {
      companyName,
      dotNumber,
      timeZoneId,
      address,
      phoneNumber,
      email,
      terminals = [],
      complianceMode,
      hosRules,
      cargoType,
      restartHours,
      restBreak,
      allowShortHaul,
      allowSplitSleeper,
      allowPersonalConveyance,
      allowYardMove,
      allowManualDriver,
      restrictDriverFromCreationDate,
    } = req.body;

    if (!tenantId) {
      return sendResponse(res, {
        success: false,
        message: "x-tenant-id header is required",
        status: 400,
      });
    }

    if (!companyName || !dotNumber || !timeZoneId) {
      return sendResponse(res, {
        success: false,
        message: "Company name, DOT number and Time Zone are required",
        status: 400,
      });
    }

    const existingCompany = await Company.findOne({ _id: id, isDeleted: false });

    if (!existingCompany) {
      return sendResponse(res, {
        success: false,
        message: "Company not found",
        status: 404,
      });
    }

    const previousCompanyState = existingCompany.toObject();

    existingCompany.companyName = companyName;
    existingCompany.dotNumber = dotNumber;
    existingCompany.timeZoneId = timeZoneId;
    existingCompany.address = address;
    existingCompany.phoneNumber = phoneNumber || "";
    existingCompany.email = email || "";
    existingCompany.terminals = terminals.map((terminal) => ({
      timeZone: terminal.timeZone,
      address: terminal.address,
    }));
    existingCompany.complianceMode = complianceMode;
    existingCompany.hosRules = hosRules;
    existingCompany.cargoType = cargoType;
    existingCompany.restartHours = restartHours;
    existingCompany.restBreak = restBreak;
    existingCompany.allowShortHaul = allowShortHaul;
    existingCompany.allowSplitSleeper = allowSplitSleeper;
    existingCompany.allowPersonalConveyance = allowPersonalConveyance;
    existingCompany.allowYardMove = allowYardMove;
    existingCompany.allowManualDriver = allowManualDriver;
    existingCompany.restrictDriverFromCreationDate = restrictDriverFromCreationDate;

    await existingCompany.save();

    try {
      if (existingCompany.fleetGUID) {
        const cameraStreamResponse = await updateCameraStreamFleet(
          existingCompany.fleetGUID,
          buildCameraStreamCompanyPayload(existingCompany.toObject()),
          { tenantId, companyId: String(existingCompany._id) }
        );

        existingCompany.fleetGUID =
          cameraStreamResponse?.data?.fleetGUID || existingCompany.fleetGUID || "";
        existingCompany.cameraStreamCompanyId = String(existingCompany._id);
        await existingCompany.save();
      } else {
        const cameraStreamResponse = await createCameraStreamFleet(
          buildCameraStreamCompanyPayload(existingCompany.toObject()),
          { tenantId, companyId: String(existingCompany._id) }
        );

        existingCompany.fleetGUID = cameraStreamResponse?.data?.fleetGUID || "";
        existingCompany.cameraStreamCompanyId = String(existingCompany._id);
        await existingCompany.save();
      }
    } catch (error) {
      await Company.replaceOne({ _id: existingCompany._id }, previousCompanyState);

      return sendResponse(res, {
        success: false,
        message:
          error instanceof CameraStreamApiError
            ? error.message
            : error.message || "Failed to sync company with camera-stream service",
        status: error.statusCode || 502,
      });
    }

    return sendResponse(res, {
      success: true,
      message: "Company updated successfully",
      data: existingCompany.toObject(),
      status: 200,
    });
  } catch (error) {
    return sendResponse(res, {
      success: false,
      message: error.message || "Error updating company",
      status: 400,
    });
  }
};

const deleteCompany = async (req, res) => {
  try {
    const { id } = req.query;
    const company = await Company.findByIdAndUpdate(
      id,
      { isDeleted: true },
      { new: true }
    ).lean();

    if (!company) {
      return sendResponse(res, {
        success: false,
        message: "Company not found",
        status: 404,
      });
    }

    return sendResponse(res, {
      success: true,
      message: "Company deleted successfully",
      status: 200,
    });
  } catch (error) {
    return sendResponse(res, {
      success: false,
      message: error.message || "Error deleting company",
      status: 400,
    });
  }
};

module.exports = {
  getCompanies,
  getCompanyById,
  createCompany,
  updateCompany,
  deleteCompany,
};
