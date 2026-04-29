const jwt = require("jsonwebtoken");
const { sendResponse } = require("../utils/sendResponse");

const protectMobile = async (req, res, next) => {
  try {
    const authorizationHeader = req.headers.authorization;

    if (!authorizationHeader || !authorizationHeader.startsWith("Bearer ")) {
      return sendResponse(res, {
        success: false,
        message: "Authorization token is missing or invalid.",
        status: 401,
        data: null,
      });
    }

    const token = authorizationHeader.split(" ")[1];
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    req.userId = decoded.id || decoded.userId;
    req.user = decoded;
    return next();
  } catch (error) {
    return sendResponse(res, {
      success: false,
      message: "Not authorized to access this route.",
      status: 401,
      data: null,
    });
  }
};

module.exports = {
  protectMobile,
};
