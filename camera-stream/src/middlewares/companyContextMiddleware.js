const mongoose = require("mongoose");

const resolveUserDocument = async (tenantConn, userId) => {
  if (!userId || !mongoose.Types.ObjectId.isValid(userId)) {
    return null;
  }

  return tenantConn.collection("users").findOne(
    { _id: new mongoose.Types.ObjectId(userId) },
    {
      projection: {
        companyId: 1,
        companies: 1,
        timeZoneId: 1,
        timeZone: 1,
      },
    }
  );
};

const resolveCompanyDocument = async (tenantConn, companyId) => {
  if (!companyId || !mongoose.Types.ObjectId.isValid(companyId)) {
    return null;
  }

  return tenantConn.collection("companies").findOne(
    { _id: new mongoose.Types.ObjectId(companyId) },
    {
      projection: {
        companyName: 1,
        timeZoneId: 1,
        timeZone: 1,
        terminals: 1,
      },
    }
  );
};

const attachCompanyContext = async (req, res, next) => {
  try {
    const userDocument = await resolveUserDocument(req.tenantConn, req.user && req.user.id);
    const headerCompanyId = req.headers["x-company-id"];
    const companyId =
      (typeof headerCompanyId === "string" && headerCompanyId.trim()) ||
      (req.query && typeof req.query.companyId === "string" && req.query.companyId.trim()) ||
      (req.body && typeof req.body.companyId === "string" && req.body.companyId.trim()) ||
      (userDocument && userDocument.companyId ? String(userDocument.companyId) : "") ||
      (userDocument &&
      Array.isArray(userDocument.companies) &&
      userDocument.companies.length === 1
        ? String(userDocument.companies[0])
        : "");
    const companyDocument = await resolveCompanyDocument(req.tenantConn, companyId);
    const headerTimeZone = req.headers["x-company-timezone"];
    const timeZone =
      (companyDocument && companyDocument.timeZoneId) ||
      (companyDocument && companyDocument.timeZone) ||
      (companyDocument &&
        Array.isArray(companyDocument.terminals) &&
        companyDocument.terminals.find((terminal) => terminal && terminal.timeZone)?.timeZone) ||
      (userDocument && userDocument.timeZoneId) ||
      (userDocument && userDocument.timeZone) ||
      (typeof headerTimeZone === "string" && headerTimeZone.trim()) ||
      "UTC";

    req.companyInfo = {
      companyId: companyId || null,
      companyName: companyDocument ? companyDocument.companyName || null : null,
      timeZone,
    };

    return next();
  } catch (error) {
    return res.status(error.statusCode || 500).json({
      success: false,
      message: error.message || "Failed to resolve company context.",
    });
  }
};

module.exports = {
  attachCompanyContext,
};
