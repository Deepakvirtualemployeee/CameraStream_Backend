const bcrypt = require("bcryptjs");
const { generateToken } = require("../config/jwt");
const User = require("../models/User.model");

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const bcryptHashPattern = /^\$2[aby]\$\d{2}\$/;

const buildLoginResponse = (res, user) => {
  const token = generateToken({
    userId: user.id || user._id || user.userId,
    email: user.email,
    name: user.name,
  });

  return res.status(200).json({
    success: true,
    message: "Login successful.",
    data: {
      token,
      user: {
        id: user.id || user._id || user.userId,
        name: user.name,
        email: user.email,
      },
    },
  });
};

const login = async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({
        success: false,
        message: "Email and password are required.",
      });
    }

    const normalizedEmail = email.trim().toLowerCase();

    if (!emailPattern.test(normalizedEmail)) {
      return res.status(400).json({
        success: false,
        message: "Valid email is required.",
      });
    }

    const user = await User.findOne({ email: normalizedEmail })
      .select("firstName lastName name email password")
      .lean();

    if (!user) {
      return res.status(401).json({
        success: false,
        message: "Authentication failed",
      });
    }

    if (!user.password) {
      return res.status(401).json({
        success: false,
        message: "Authentication failed",
      });
    }

    const isPasswordHashed = bcryptHashPattern.test(String(user.password));
    const isPasswordValid = isPasswordHashed
      ? await bcrypt.compare(password, user.password)
      : String(password) === String(user.password);

    if (!isPasswordValid) {
      return res.status(401).json({
        success: false,
        message: "Authentication failed",
      });
    }

    const userId = user.id || user._id || user.userId;

    if (!userId) {
      return res.status(401).json({
        success: false,
        message: "Authentication failed",
      });
    }

    return buildLoginResponse(res, {
      id: userId,
      email: user.email || normalizedEmail,
      name:
        user.name ||
        [user.firstName, user.lastName].filter(Boolean).join(" ") ||
        "User",
    });
  } catch (error) {
    if (error.statusCode === 401 || error.statusCode === 403) {
      return res.status(error.statusCode).json({
        success: false,
        message: error.message || "Authentication failed",
      });
    }

    return res.status(error.statusCode || 500).json({
      success: false,
      message: error.message || "Authentication failed",
    });
  }
};

const logout = async (req, res) => {
  try {
    return res.status(200).json({
      success: true,
      message: "Logout successful. Remove the token on the client side.",
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Server error during logout.",
      error: error.message,
    });
  }
};

module.exports = {
  login,
  logout,
};
