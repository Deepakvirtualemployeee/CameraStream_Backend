const mongoose = require("mongoose");

const driverSchema = new mongoose.Schema(
  {
    firstName: { type: String, required: true, trim: true },
    lastName: { type: String, required: true, trim: true },
    licenseNumber: { type: String, trim: true, index: true },
    status: {
      type: String,
      enum: ["active", "inactive"],
      default: "active",
      index: true,
    },
  },
  { timestamps: true, versionKey: false, collection: "drivers" }
);

const getDriverModel = (connection) =>
  connection.models.Driver || connection.model("Driver", driverSchema);

module.exports = {
  getDriverModel,
};
