const mongoose = require("mongoose");

const vehicleSchema = new mongoose.Schema(
  {
    vehicleNumber: { type: String, required: true, trim: true, index: true },
    vin: { type: String, trim: true, index: true },
    status: {
      type: String,
      enum: ["active", "inactive"],
      default: "active",
      index: true,
    },
  },
  { timestamps: true, versionKey: false, collection: "vehicles" }
);

const getVehicleModel = (connection) =>
  connection.models.Vehicle || connection.model("Vehicle", vehicleSchema);

module.exports = {
  getVehicleModel,
};
