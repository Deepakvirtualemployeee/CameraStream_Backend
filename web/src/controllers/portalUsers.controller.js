const User = require("../models/User.model");
const Company = require("../models/company.model");
const sendResponse = require("../utils/sendResponse");
const bcrypt = require("bcryptjs");

exports.getPortalUsers = async (req, res) => {
  try {
    const { companyId, search, status,} = req.query;

    if (!companyId) {
      return sendResponse(res, {
        success: false,
        message: "companyId is required in query params",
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

    if (status && status !== "All") {
      filter.isActive = status.toLowerCase() === "active";
    }

    if (search) {
      filter.$or = [
        { firstName: { $regex: search, $options: "i" } },
        { lastName: { $regex: search, $options: "i" } },
        { email: { $regex: search, $options: "i" } },
      ];
    }

    // const skip = (page - 1) * limit;

    const [users, total] = await Promise.all([
      User.find(filter)
        .select("firstName lastName email role isActive createdAt updatedAt")
        .sort({ createdAt: -1 })
        // .skip(skip)
        // .limit(Number(limit))
        .lean(),
      User.countDocuments(filter),
    ]);

    const formatted = users.map((u) => ({
      _id: u._id,
      name: `${u.firstName} ${u.lastName}`,
      email: u.email,
      role: u.role,
      status: u.isActive ? "Active" : "Inactive",
      createdAt: u.createdAt,
      updatedAt: u.updatedAt,
    }));

    return sendResponse(res, {
      success: true,
      message: "Portal users fetched successfully",
      data: formatted,
     
      status: 200,
    });
  } catch (err) {
    console.error("Error fetching portal users:", err);
    return sendResponse(res, {
      success: false,
      message: "Error fetching portal users",
      data: { error: err.message },
      status: 500,
    });
  }
};

exports.createPortalUser = async (req, res) => {
  try {
    const {
      companyId,
      firstName,
      lastName,
      email,
      phoneNumber,
      password,
      confirmPassword,
      role,
    } = req.body;

    if (!companyId) {
      return sendResponse(res, {
        success: false,
        message: "companyId is required in body",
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

    if (!firstName || !lastName || !email || !password || !confirmPassword) {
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
 
    if (!role) {
      return sendResponse(res, {
        success: false,
        message: "Role is required",
        status: 400,
      });
    }

    const roleNumber = Number(role);
    const validRoles = [1, 2, 3, 4, 5];  
    
    if (isNaN(roleNumber) || !validRoles.includes(roleNumber)) {
      return sendResponse(res, {
        success: false,
        message: "Invalid role. Must be a valid role number",
        status: 400,
      });
    }

    const existing = await User.findOne({
      email: email.toLowerCase(),
      companyId,
      isDeleted: false,
    });
    if (existing) {
      return sendResponse(res, {
        success: false,
        message: "User with this email already exists in this company",
        status: 409,
      });
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    const user = new User({
      companyId,
      firstName,
      lastName,
      email: email.toLowerCase(),
      phoneNumber,
      password: hashedPassword,
      role: roleNumber,  

      isActive: true,
      isDeleted: false,
    });

    await user.save();

    return sendResponse(res, {
      success: true,
      message: "Portal user created successfully",
      data: user,
      status: 201,
    });
  } catch (err) {
    console.error("Error creating portal user:", err);
    if (err.code === 11000) {
      return sendResponse(res, {
        success: false,
        message:
          "Please check the fields again. It seems the field already exist.",
        status: 409,
      });
    }
    return sendResponse(res, {
      success: false,
      message: "Error creating portal user",
      data: { error: err.message },
      status: 500,
    });
  }
};

exports.updatePortalUser = async (req, res) => {
  try {
    const { companyId } = req.body;
    const { userId } = req.query;

    if (!companyId || !userId) {
      return sendResponse(res, {
        success: false,
        message: "companyId in body and userId in query are required",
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

    const { password, confirmPassword, role, ...updateData } = req.body;

 
    if (role) {
      const roleNumber = Number(role);
      const validRoles = [1, 2, 3, 4, 5];
      
      if (isNaN(roleNumber) || !validRoles.includes(roleNumber)) {
        return sendResponse(res, {
          success: false,
          message: "Invalid role. Must be a valid role number",
          status: 400,
        });
      }
      updateData.role = roleNumber;
    }

    if (password && password.trim() !== "") {
      if (password !== confirmPassword) {
        return sendResponse(res, {
          success: false,
          message: "Password and Confirm Password do not match",
          status: 400,
        });
      }
      updateData.password = await bcrypt.hash(password, 10);
    }

    const user = await User.findOneAndUpdate(
      { _id: userId, companyId, isDeleted: false },
      updateData,
      { new: true }
    );

    if (!user) {
      return sendResponse(res, {
        success: false,
        message: "Portal user not found",
        status: 404,
      });
    }

    return sendResponse(res, {
      success: true,
      message: "Portal user updated successfully",
      data: user,
      status: 200,
    });
  } catch (err) {
    console.error("Error updating portal user:", err);
    return sendResponse(res, {
      success: false,
      message: "Error updating portal user",
      data: { error: err.message },
      status: 500,
    });
  }
};

exports.deletePortalUser = async (req, res) => {
  try {
    const { companyId, userId } = req.query;

    if (!companyId || !userId) {
      return sendResponse(res, {
        success: false,
        message: "companyId and userId are required in query",
        status: 400,
      });
    }

    const user = await User.findOneAndUpdate(
      { _id: userId, companyId, isDeleted: false },
      { isDeleted: true, isActive: false },
      { new: true }
    );

    if (!user) {
      return sendResponse(res, {
        success: false,
        message: "Portal user not found",
        status: 404,
      });
    }

    return sendResponse(res, {
      success: true,
      message: "Portal user deleted successfully",
      data: user,
      status: 200,
    });
  } catch (err) {
    console.error("Error deleting portal user:", err);
    return sendResponse(res, {
      success: false,
      message: "Error deleting portal user",
      data: { error: err.message },
      status: 500,
    });
  }
};

exports.getPortalUserById = async (req, res) => {
  try {
    const { companyId, userId } = req.query;

    if (!companyId || !userId) {
      return sendResponse(res, {
        success: false,
        message: "companyId and userId are required in query params",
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

    const user = await User.findOne({
      _id: userId,
      companyId,
      isDeleted: false,
    });

    if (!user) {
      return sendResponse(res, {
        success: false,
        message: "User not found in this company",
        status: 404,
      });
    }

    return sendResponse(res, {
      success: true,
      message: "Portal user fetched successfully",
      data: user,
      status: 200,
    });
  } catch (err) {
    console.error("Error fetching portal user:", err);
    return sendResponse(res, {
      success: false,
      message: "Error fetching portal user",
      data: { error: err.message },
      status: 500,
    });
  }
};

exports.activatePortalUser = async (req, res) => {
  try {
    const { companyId, userId } = req.query;

    if (!companyId || !userId) {
      return sendResponse(res, {
        success: false,
        message: "companyId and userId are required in query params",
        status: 400,
      });
    }

    const user = await User.findOneAndUpdate(
      { _id: userId, companyId, isDeleted: false },
      { isActive: true },
      { new: true }
    );

    if (!user) {
      return sendResponse(res, {
        success: false,
        message: "Portal user not found",
        status: 404,
      });
    }

    return sendResponse(res, {
      success: true,
      message: "Portal user activated successfully",
      data: user,
      status: 200,
    });
  } catch (err) {
    console.error("Error activating portal user:", err);
    return sendResponse(res, {
      success: false,
      message: "Error activating portal user",
      data: { error: err.message },
      status: 500,
    });
  }
};

exports.deactivatePortalUser = async (req, res) => {
  try {
    const { companyId, userId } = req.query;

    if (!companyId || !userId) {
      return sendResponse(res, {
        success: false,
        message: "companyId and userId are required in query params",
        status: 400,
      });
    }

    const user = await User.findOneAndUpdate(
      { _id: userId, companyId, isDeleted: false },
      { isActive: false },
      { new: true }
    );

    if (!user) {
      return sendResponse(res, {
        success: false,
        message: "Portal user not found",
        status: 404,
      });
    }

    return sendResponse(res, {
      success: true,
      message: "Portal user deactivated successfully",
      data: user,
      status: 200,
    });
  } catch (err) {
    console.error("Error deactivating portal user:", err);
    return sendResponse(res, {
      success: false,
      message: "Error deactivating portal user",
      data: { error: err.message },
      status: 500,
    });
  }
};
