const { getConfiguration } = require("../config/configuration");
const { getConnection } = require("../config/db");
const { getTenantModel } = require("../models");

const getTokenTenantId = () => {
  const tenantId = getConfiguration().vss.tokenTenantId;

  if (!tenantId) {
    throw new Error(
      "VSS_TOKEN_TENANT_ID is required to store the VSS token in the tenants collection."
    );
  }

  return tenantId;
};

const getTenantTokenModel = () => getTenantModel(getConnection("registry"));

const maskToken = (token) => {
  const value = String(token || "");

  if (value.length <= 12) {
    return value ? "[REDACTED]" : "";
  }

  return `${value.slice(0, 6)}...${value.slice(-6)}`;
};

const readToken = async () => {
  const Tenant = getTenantTokenModel();
  const tenant = await Tenant.findOne({
    tenantId: getTokenTenantId(),
    isActive: true,
  })
    .select("vssToken")
    .lean();

  if (!tenant?.vssToken?.token || !tenant.vssToken.expiryTime) {
    return null;
  }

  return {
    token: tenant.vssToken.token,
    expiryTime: new Date(tenant.vssToken.expiryTime).toISOString(),
  };
};

const writeToken = async (tokenState) => {
  if (!tokenState?.token || !tokenState?.expiryTime) {
    await clearToken();
    return;
  }

  const Tenant = getTenantTokenModel();
  const tenantId = getTokenTenantId();
  const result = await Tenant.updateOne(
    {
      tenantId,
      isActive: true,
    },
    {
      $set: {
        "vssToken.token": String(tokenState.token),
        "vssToken.expiryTime": new Date(tokenState.expiryTime),
        "vssToken.updatedAt": new Date(),
      },
    }
  );

  if (result.matchedCount === 0) {
    throw new Error("Configured VSS token tenant was not found or is inactive.");
  }

  console.log("VSS token stored in tenant document:", {
    tenantId,
    token: maskToken(tokenState.token),
    expiryTime: tokenState.expiryTime,
  });
};

const clearToken = async () => {
  const Tenant = getTenantTokenModel();
  await Tenant.updateOne(
    {
      tenantId: getTokenTenantId(),
      isActive: true,
    },
    {
      $unset: {
        vssToken: "",
      },
    }
  );
};

module.exports = {
  readToken,
  writeToken,
  clearToken,
};
