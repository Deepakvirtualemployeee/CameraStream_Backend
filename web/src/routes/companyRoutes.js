const express = require("express");
const {
  getCompanies,
  getCompanyById,
  createCompany,
  updateCompany,
  deleteCompany,
} = require("../controllers/companyController");
const { protect } = require("../middlewares/authMiddleware");

const router = express.Router();

router.get("/", protect, getCompanies);
router.get("/by-id", protect, getCompanyById);
router.post("/", protect, createCompany);
router.put("/", protect, updateCompany);
router.delete("/", protect, deleteCompany);

module.exports = router;
