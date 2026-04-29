const { verifyAccessToken } = require("../config/jwt");

const isCameraStreamAuthRequired = () =>
  String(process.env.CAMERA_STREAM_REQUIRE_AUTH || "")
    .trim()
    .toLowerCase() === "true";

const protectTenantRoute = async (req, res, next) => {
  try {
    const authorizationHeader = req.headers.authorization;

    if (!authorizationHeader || !authorizationHeader.startsWith("Bearer ")) {
      return res.status(401).json({
        success: false,
        message: "Authorization token is missing or invalid.",
      });
    }

    const token = authorizationHeader.split(" ")[1];
    const decoded = verifyAccessToken(token);

    if (decoded.tenantId !== req.tenantId || decoded.dbKey !== req.dbKey) {
      return res.status(403).json({
        success: false,
        message: "Cross-tenant access is not allowed.",
      });
    }

    req.user = {
      id: decoded.sub,
      email: decoded.email,
      role: decoded.role,
      tenantId: decoded.tenantId,
      dbKey: decoded.dbKey,
    };

    return next();
  } catch (error) {
    return res.status(401).json({
      success: false,
      message: "Not authorized to access this route.",
    });
  }
};

const optionallyProtectTenantRoute = (req, res, next) => {
  if (!isCameraStreamAuthRequired()) {
    return next();
  }

  return protectTenantRoute(req, res, next);
};

module.exports = {
  protectTenantRoute,
  optionallyProtectTenantRoute,
};
