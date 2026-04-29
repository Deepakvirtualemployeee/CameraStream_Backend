const mongoose = require("mongoose");
const vehicleStatusSchema = new mongoose.Schema(
  {
    vehicleNumber: { type: String, required: true, trim: true },

    vehicleId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Vehicle",
      required: true,
      index: true
    },
      companyId: {
          type: mongoose.Schema.Types.ObjectId,
          ref: "Company",
          required: true,
          index: true
        },

    driverName: { type: String, required: true },

    driverId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Driver",
      required: true,
      index: true
    },

    location: { type: String, required: true },

    VehicleStatus: {
      type: String,
      enum: ["STATIONARY", "IN_MOTION"],
      default: "STATIONARY",
    },

    latitude: { type: Number, required: true },
    longitude: { type: Number, required: true },

    calcLocation: { type: String, default: "" },
    state: { type: String, default: "" },
    stateCode: { type: String, default: "" },

    distance: { type: Number, default: 0 },
    speed: { type: Number },

    odometer: { type: String, default: "" },
    engineHours: { type: String, default: "" }
  },
  { timestamps: true }
);

vehicleStatusSchema.index({ vehicleId: 1, updatedAt: -1 });

module.exports = mongoose.model("VehicleStatus", vehicleStatusSchema);
