const mongoose = require("mongoose");

const inspectionSchema = new mongoose.Schema(
  {
    driverId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Driver",
      required: true,
      index: true,
    },
    vehicleId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Vehicle",
      required: true,
      index: true,
    },
    inspectionDate: { type: Date, required: true, index: true },
    status: { type: String, trim: true, default: "" },
  },
  { timestamps: true, versionKey: false, collection: "inspections" }
);

const getInspectionModel = (connection) =>
  connection.models.Inspection ||
  connection.model("Inspection", inspectionSchema);

module.exports = {
  getInspectionModel,
};
