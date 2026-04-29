const { getConnection, getOrCreateTenantConnection } = require("../config/db");
const { getTenantModel } = require("../models");

const normalizeString = (value) => {
  if (value === undefined || value === null) {
    return "";
  }

  return String(value).trim();
};

const attachOptionalTenantContext = async (req, res, next) => {
  try {
    const tenantId = normalizeString(req.headers["x-tenant-id"]);
    const companyId =
      normalizeString(req.headers["x-company-id"]) ||
      normalizeString(req.query?.companyId) ||
      normalizeString(req.body?.companyId);

    req.companyInfo = {
      companyId: companyId || null,
      companyName: null,
      timeZone: "UTC",
    };

    if (!tenantId) {
      return next();
    }

    const registryConn = getConnection("registry");
    const Tenant = getTenantModel(registryConn);
    const tenant = await Tenant.findOne({
      tenantId,
      isActive: true,
    })
      .select("tenantId dbKey name isActive")
      .lean();

    if (!tenant) {
      return res.status(404).json({
        success: false,
        message: "Tenant not found or inactive.",
      });
    }

    req.tenantId = tenant.tenantId;
    req.dbKey = tenant.dbKey;
    req.tenant = tenant;
    req.tenantConn = await getOrCreateTenantConnection(tenant.dbKey);

    return next();
  } catch (error) {
    return res.status(error.statusCode || 500).json({
      success: false,
      message: error.message || "Failed to resolve optional tenant context.",
    });
  }
};

module.exports = {
  attachOptionalTenantContext,
};
