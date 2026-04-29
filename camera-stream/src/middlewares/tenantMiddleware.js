const { getConnection, getOrCreateTenantConnection } = require("../config/db");
const { getTenantModel } = require("../models");

const attachTenant = async (req, res, next) => {
  try {
    const tenantIdHeader = req.headers["x-tenant-id"];
    const tenantId =
      typeof tenantIdHeader === "string" ? tenantIdHeader.trim() : "";

    if (!tenantId) {
      return res.status(400).json({
        success: false,
        message: "x-tenant-id header is required.",
      });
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
      message: error.message || "Failed to resolve tenant context.",
    });
  }
};

module.exports = {
  attachTenant,
};
