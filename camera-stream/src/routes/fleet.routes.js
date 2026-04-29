const express = require("express");
const {
  createFleetController,
  updateFleetController,
  deleteFleetController,
  listFleetsController,
} = require("../controllers/fleet.controller");
const { attachTenant } = require("../middlewares/tenantMiddleware");
const { attachCompanyContext } = require("../middlewares/companyContextMiddleware");
const { optionallyProtectTenantRoute } = require("../middlewares/authMiddleware");

const router = express.Router();

router.use(attachTenant);
router.use(optionallyProtectTenantRoute);
router.use(attachCompanyContext);

router.post("/", createFleetController);
router.put("/:guid", updateFleetController);
router.delete("/:guid", deleteFleetController);
router.get("/", listFleetsController);

module.exports = router;
