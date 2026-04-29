const mongoose = require("mongoose");

const deviceSchema = new mongoose.Schema(
  {
    serialNumber: { type: String, required: true, trim: true, index: true },
    vehicleId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Vehicle",
      index: true,
      default: null,
    },
    status: {
      type: String,
      enum: ["active", "inactive"],
      default: "active",
      index: true,
    },
  },
  { timestamps: true, versionKey: false, collection: "devices" }
);

const getDeviceModel = (connection) =>
  connection.models.Device || connection.model("Device", deviceSchema);

module.exports = {
  getDeviceModel,
};
