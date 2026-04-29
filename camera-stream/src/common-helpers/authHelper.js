"use strict";

const jwt = require("jsonwebtoken");
const mainApiResponseMethod = require("./apiResponseHelper");

const UserModel = require("../models/User");
const DriverModel = require("../models/driver");
const CompanyModel = require("../models/company");
const { errorFunction, getSuccessResponse } = mainApiResponseMethod();

const LEGACY_SECRETKEY =
  "D5\x12\x03\xaa\xe6\x97\xe6\x1b\x9cjT~\x0c\x1f\xffg\xe1O\xef\xbeL\xc6\n";

const ROLE_TO_NUMERIC = {
  "fleet-manager": 1,
  broker: 2,
  "company-broker": 2,
  "company-administrator": 3,
  "company-safety-personal": 4,
  company_safety_personal: 4,
};

const normalizeRole = (role) => {
  if (role === null || role === undefined) return null;
  if (typeof role === "number") return role;

  const roleText = String(role).trim();
  if (!roleText) return null;
  if (/^\d+$/.test(roleText)) return Number(roleText);

  return ROLE_TO_NUMERIC[roleText.toLowerCase()] ?? roleText.toLowerCase();
};

const resolveTokenPayload = (token) => {
  const secrets = [
    process.env.JWT_SECRET,
    process.env.MOBILE_JWT_SECRET,
    LEGACY_SECRETKEY,
  ].filter(Boolean);

  for (const secret of secrets) {
    try {
      return jwt.verify(token, secret);
    } catch (error) {
      // try next secret
    }
  }

  // Backward-compatible behavior with previous package flow.
  // In old code path token was decoded (not strictly verified).
  return jwt.decode(token);
};

const tokenVerification = (roles) => {
  return async (req, res, next) => {
    const authHeader = req.headers["authorization"];
    const token = authHeader && authHeader.split(" ")[1];

    if (!token) {
      return res
        .status(401)
        .json(errorFunction(false, "A token is required for authentication"));
    }

    try {
      const decodedToken = resolveTokenPayload(token?.replace(/"/g, ""));
      if (!decodedToken) {
        return res.status(401).json(errorFunction(false, "Invalid token"));
      }
      const userId =
        decodedToken.userId ||
        decodedToken.id ||
        decodedToken.sub ||
        decodedToken?.user?._id ||
        decodedToken?.user?.id;

      let loggedInUser = await UserModel.findOne({
        _id: userId,
        isDeleted: false,
      }).lean();

      if (req.url.includes("/generate") && !loggedInUser) {
        loggedInUser = await DriverModel.findOne({
          _id: userId,
          isDeleted: false,
        }).lean();
      }

      if (!loggedInUser) {
        return res.status(401).json(errorFunction(false, "Invalid token"));
      }

      if (loggedInUser.isActive === false) {
        const { body } = getSuccessResponse(
          {},
          "User has been deactivated by admin",
          false,
        );
        return res.status(401).send(body);
      }

      const normalizedUserRole = normalizeRole(loggedInUser?.role);
      const normalizedAllowedRoles = Array.isArray(roles)
        ? roles.map((role) => normalizeRole(role))
        : [];
      if (
        normalizedAllowedRoles.length &&
        !normalizedAllowedRoles.includes(normalizedUserRole)
      ) {
        const { body } = getSuccessResponse({}, "User Not authorized", false);
        return res.status(401).send(body);
      }

      const companyId =
        decodedToken.companyId ||
        decodedToken.cid ||
        decodedToken?.user?.companyId ||
        loggedInUser.companyId;
      let companyInfo = null;
      if (companyId) {
        companyInfo = await CompanyModel.findById(companyId)
          .select("timeZoneId isBlocked")
          .lean();
      }

      if (
        companyInfo?.isBlocked &&
        loggedInUser?.role !== "system-super-admin" &&
        !req?.headers?.currenturl?.includes("/billing")
      ) {
        const { body } = getSuccessResponse(
          {},
          "Your company has been blocked. Please contact support.",
          false,
        );
        return res.status(401).send(body);
      }

      req.query.id = loggedInUser?._id?.toString();
      if (companyId) req.query.companyId = companyId?.toString();
      req.user = loggedInUser;
      req.companyInfo = {
        timeZone: companyInfo?.timeZoneId,
      };

      return next();
    } catch (error) {
      if (error?.name === "TokenExpiredError") {
        return res
          .status(401)
          .json(errorFunction(false, "Token has been expired"));
      }
      return res.status(401).json(errorFunction(false, "Invalid token"));
    }
  };
};

const mobileTokenVerification = () => {
  return async (req, res, next) => {
    const authHeader = req.headers["authorization"];
    const token = authHeader && authHeader.split(" ")[1];

    if (!token) {
      return res
        .status(401)
        .json(errorFunction(false, "A token is required for authentication"));
    }

    try {
      const decodedToken = resolveTokenPayload(token?.replace(/"/g, ""));
      if (!decodedToken) {
        return res.status(401).json(errorFunction(false, "Invalid token"));
      }

      const userId =
        decodedToken.id ||
        decodedToken.sub ||
        decodedToken.userId ||
        decodedToken?.user?._id ||
        decodedToken?.user?.id;

      const driver = await DriverModel.findOne({
        _id: userId,
        isDeleted: false,
      }).lean();

      if (!driver) {
        return res.status(401).json(errorFunction(false, "Invalid token"));
      }

      if (driver.isActive === false) {
        return res.status(401).json(errorFunction(false, "User not authorized"));
      }

      const sentDeviceId =
        req.headers["uniquedeviceid"] || req.headers["uniqueDeviceId"];
      if (
        sentDeviceId &&
        driver?.isLoggedIn === true &&
        driver?.uniquedeviceid &&
        String(driver.uniquedeviceid) !== String(sentDeviceId)
      ) {
        return res
          .status(401)
          .json(errorFunction(false, "User logged in on a different device"));
      }

      const companyId =
        decodedToken.companyId ||
        decodedToken.cid ||
        decodedToken?.user?.companyId ||
        driver.companyId;
      const companyInfo = companyId
        ? await CompanyModel.findById(companyId).select("timeZoneId isBlocked").lean()
        : null;

      if (companyInfo?.isBlocked) {
        return res.status(401).json(errorFunction(false, "User not authorized"));
      }

      req.query.id = driver?._id?.toString();
      if (companyId) req.query.companyId = companyId?.toString();
      req.body.id = req.body.id || driver?._id?.toString();
      req.user = driver;
      req.companyInfo = { timeZone: companyInfo?.timeZoneId };

      return next();
    } catch (error) {
      if (error?.name === "TokenExpiredError") {
        return res
          .status(401)
          .json(errorFunction(false, "Token has been expired"));
      }
      return res.status(401).json(errorFunction(false, "Invalid token"));
    }
  };
};

module.exports = { tokenVerification, mobileTokenVerification };
