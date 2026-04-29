const express = require("express");
const {
  getPortalUsers,
  createPortalUser,
  updatePortalUser,
  deletePortalUser,
  getPortalUserById,
  activatePortalUser,
  deactivatePortalUser,
} = require("../controllers/portalUsers.controller");
const { protect } = require("../middlewares/authMiddleware");

const router = express.Router();

router.get("/", protect, getPortalUsers);
router.post("/", protect, createPortalUser);
router.get("/by-id", protect, getPortalUserById);
router.put("/", protect, updatePortalUser);
router.patch("/activate", protect, activatePortalUser);
router.patch("/deactivate", protect, deactivatePortalUser);
router.delete("/", protect, deletePortalUser);

module.exports = router;
