const express = require("express");
const {
  loginMobileDriver,
  mobileContinueLoginCnt,
  mobileLogoutCnt,
  mobileForceLogoutCnt,
} = require("../controllers/authController");
const { protectMobile } = require("../middlewares/authMiddleware");

const router = express.Router();

router.post("/login", loginMobileDriver);
router.post("/continue-login", mobileContinueLoginCnt);
router.post("/logout", protectMobile, mobileLogoutCnt);
router.post("/force-logout", protectMobile, mobileForceLogoutCnt);

module.exports = router;
