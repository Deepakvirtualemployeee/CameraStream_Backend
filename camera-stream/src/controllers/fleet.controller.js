const {
  createFleetForCompany,
  updateFleetForCompany,
  deleteFleetForCompany,
  listFleetRecords,
} = require("../services/fleet.service");

const createFleetController = async (req, res, next) => {
  try {
    const data = await createFleetForCompany(req.tenantConn, req.tenantId, req.companyInfo, req.body);

    return res.status(201).json({
      success: true,
      message: "Fleet created successfully.",
      data,
    });
  } catch (error) {
    return next(error);
  }
};

const updateFleetController = async (req, res, next) => {
  try {
    const data = await updateFleetForCompany(
      req.tenantConn,
      req.tenantId,
      req.companyInfo,
      req.params.guid,
      req.body
    );

    return res.status(200).json({
      success: true,
      message: "Fleet updated successfully.",
      data,
    });
  } catch (error) {
    return next(error);
  }
};

const listFleetsController = async (req, res, next) => {
  try {
    const data = await listFleetRecords(req.query);

    return res.status(200).json({
      success: true,
      message: "Fleets fetched successfully.",
      data,
    });
  } catch (error) {
    return next(error);
  }
};

const deleteFleetController = async (req, res, next) => {
  try {
    const data = await deleteFleetForCompany(
      req.tenantConn,
      req.tenantId,
      req.companyInfo,
      req.params.guid,
      req.body
    );

    return res.status(200).json({
      success: true,
      message: "Fleet deleted successfully.",
      data,
    });
  } catch (error) {
    return next(error);
  }
};

module.exports = {
  createFleetController,
  updateFleetController,
  deleteFleetController,
  listFleetsController,
};
