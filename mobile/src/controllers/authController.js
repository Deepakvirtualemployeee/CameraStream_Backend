const Driver = require("../models/driver.model");
const User = Driver;
const Company = require("../models/company.models");
const Vehicle = require("../models/vehicle.model");
const Token = require("../models/Token.model");
const { comparePassword } = require("../utils/comparePassword");
const { sendResponse } = require("../utils/sendResponse");
const { generateAccessToken } = require("../config/jwt");
const { ensureContinuousDailyLogs } = require("../services/driverLogService");

const sendNotificationFCM = async () => null;

const loginMobileDriver = async (req, res) => {
  try {
    const { userName, password, deviceToken } = req.body;

    const user = await Driver.findOne({
      userName,
      isActive: true,
      isDeleted: false,
    })
      .select(
        "_id userName firstName lastName password companyId assignedVehicleId isLoggedIn deviceToken coDriverId seqId"
      )
      .collation({ locale: "en", strength: 2 })
      .lean();

    if (!user) {
      return sendResponse(res, {
        success: false,
        message: "Invalid Username or Password",
        status: 402,
      });
    }

    const matched = await comparePassword(password, user.password);

    if (!matched) {
      return sendResponse(res, {
        success: false,
        message: "Invalid Username or Password",
        status: 402,
      });
    }

    const company = await Company.findById(user.companyId).select(
      "timeZoneId isDeleted"
    ).lean();

    if (!company || company.isDeleted) {
      return sendResponse(res, {
        success: false,
        message: "Your company is terminated. Please contact your administrator.",
        status: 403,
      });
    }

    // if (!user.assignedVehicleId) {
    //   return sendResponse(res, {
    //     success: false,
    //     message:
    //       "No vehicle assigned at the moment, contact your company administrator.",
    //     status: 301,
    //   });
    // }

    if (user.isLoggedIn && user.deviceToken && user.deviceToken !== deviceToken) {
      return sendResponse(res, {
        success: false,
        message: "You are already logged in on another device.",
        status: 403,
      });
    }

    const accessToken = generateAccessToken(user);

    const loginTime = new Date();

    await Promise.all([
      Token.findOneAndUpdate(
        { userId: user._id, type: "MOBILE" },
        { token: accessToken, type: "MOBILE" },
        { upsert: true, new: false, setDefaultsOnInsert: true }
      ),
      Driver.updateOne(
        { _id: user._id },
        {
          $set: {
            isLoggedIn: true,
            timeLogin: loginTime,
            ...(deviceToken ? { deviceToken } : {}),
          },
        }
      ),
    ]);

    await ensureContinuousDailyLogs(
      user._id,
      user.companyId,
      company?.timeZoneId
    );

    const assignedVehicle = user.assignedVehicleId
      ? await Vehicle.findById(user.assignedVehicleId)
          .select("_id vehicleNumber vin")
          .lean()
      : null;

    const userData = {
      id: user._id,
      userName: user.userName,
      firstName: user.firstName,
      lastName: user.lastName,
      companyId: user.companyId,
      seqId: user.seqId ?? null,
      vehicleInfo: assignedVehicle
        ? {
            _id: assignedVehicle._id,
            unitNumber: assignedVehicle.vehicleNumber,
            vin: assignedVehicle.vin,
          }
        : null,
      isLoggedIn: true,
    };

    return sendResponse(res, {
      success: true,
      message: "Login successful",
      data: userData,
      accessToken,
      status: 200,
    });
  } catch (err) {
    console.error("Login error:", err);
    return sendResponse(res, {
      success: false,
      message: "Login error",
      data: null,
      status: 500,
    });
  }
};

const mobileContinueLoginCnt = async (req, res) => {
  try {
    const { userName, deviceToken } = req.body;

    if (!userName || !deviceToken) {
      return sendResponse(res, {
        success: false,
        message: "userName and deviceToken are required",
        status: 400,
      });
    }

    const user = await Driver.findOne({
      userName,
      isActive: true,
      isDeleted: false,
    })
      .select(
        "_id userName firstName lastName companyId assignedVehicleId isLoggedIn deviceToken coDriverId seqId"
      )
      .collation({
        locale: "en",
        strength: 2,
      })
      .lean();

    if (!user) {
      return sendResponse(res, {
        success: false,
        message: "User not found",
        status: 401,
      });
    }

    const company = await Company.findById(user.companyId)
      .select("timeZoneId isDeleted")
      .lean();

    if (!company || company.isDeleted) {
      return sendResponse(res, {
        success: false,
        message: "Your company is terminated. Please contact your administrator.",
        status: 403,
      });
    }

    const accessToken = generateAccessToken(user);
    const previousDeviceToken = user.deviceToken;
    const loginTime = new Date();

    await Promise.all([
      Token.findOneAndUpdate(
        { userId: user._id, type: "MOBILE" },
        { token: accessToken, type: "MOBILE" },
        { upsert: true, new: false, setDefaultsOnInsert: true }
      ),
      Driver.updateOne(
        { _id: user._id },
        {
          $set: {
            deviceToken,
            timeLogin: loginTime,
            isLoggedIn: true,
          },
        }
      ),
    ]);

    await ensureContinuousDailyLogs(
      user._id,
      user.companyId,
      company?.timeZoneId
    );

    if (previousDeviceToken && previousDeviceToken !== deviceToken) {
      const payload = {
        notification: {
          title: "Logged out from another device",
          body: "Your session has been terminated because you logged in from another device.",
        },
        data: {
          action: "FORCE_LOGOUT",
          coDriverId: user._id.toString(),
        },
      };

      await sendNotificationFCM(previousDeviceToken, payload, "1001");
    }

    const assignedVehicle = user.assignedVehicleId
      ? await Vehicle.findById(user.assignedVehicleId)
          .select("_id vehicleNumber vin")
          .lean()
      : null;

    const userData = {
      id: user._id,
      userName: user.userName,
      firstName: user.firstName,
      lastName: user.lastName,
      companyId: user.companyId,
      seqId: user.seqId || null,
      vehicleInfo: assignedVehicle
        ? {
            _id: assignedVehicle._id,
            unitNumber: assignedVehicle.vehicleNumber,
            vin: assignedVehicle.vin,
          }
        : null,
      isLoggedIn: true,
    };

    return sendResponse(res, {
      success: true,
      message: "Continue login successful",
      data: userData,
      accessToken,
      status: 200,
    });
  } catch (err) {
    console.error("Continue login error:", err);
    return sendResponse(res, {
      success: false,
      message: "Login error",
      data: null,
      status: 500,
    });
  }
};

const mobileLogoutCnt = async (req, res) => {
  try {
    const userId = req.userId;

    if (!userId) {
      return sendResponse(res, {
        success: false,
        message: "Unauthorized: User not found in token",
        status: 401,
        data: null,
      });
    }

    await User.findByIdAndUpdate(userId, {
      timeLogin: null,
      uniquedeviceid: "",
      isLoggedIn: false,
      deviceToken: "",
    });

    await Token.deleteMany({ userId, type: "MOBILE" });

    return sendResponse(res, {
      success: true,
      message: "Logout successful",
      status: 200,
      data: {},
    });
  } catch (err) {
    console.error("Logout error:", err);
    return sendResponse(res, {
      success: false,
      message: "Logout error",
      data: null,
      status: 500,
    });
  }
};

const mobileForceLogoutCnt = async (req, res) => {
  try {
    const userId = req.userId || req?.user?._id || req?.DriverData?._id;

    if (!userId) {
      return sendResponse(res, {
        success: false,
        message: "User not found in token",
        status: 401,
        data: null,
      });
    }

    const user = await User.findById(userId);

    if (!user) {
      return sendResponse(res, {
        success: false,
        message: "User not found",
        status: 401,
        data: null,
      });
    }

    user.timeLogin = null;
    user.uniquedeviceid = "";
    user.isLoggedIn = false;
    user.deviceToken = "";

    await Promise.all([
      user.save(),
      Token.deleteMany({ userId: user._id, type: "MOBILE" }),
    ]);

    return sendResponse(res, {
      success: true,
      message: "You logged out of all devices successfully. Please login now.",
      data: {},
      status: 200,
    });
  } catch (err) {
    console.error("Force logout error:", err);
    return sendResponse(res, {
      success: false,
      message: "Force logout error",
      data: null,
      status: 500,
    });
  }
};

module.exports = {
  loginMobileDriver,
  mobileContinueLoginCnt,
  mobileLogoutCnt,
  mobileForceLogoutCnt,
};
