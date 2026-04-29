const mongoose = require("mongoose");

const tripSchema = new mongoose.Schema(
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
    startedAt: { type: Date, required: true, index: true },
    endedAt: { type: Date, default: null },
    status: {
      type: String,
      enum: ["planned", "active", "completed"],
      default: "planned",
      index: true,
    },
  },
  { timestamps: true, versionKey: false, collection: "trips" }
);

const getTripModel = (connection) =>
  connection.models.Trip || connection.model("Trip", tripSchema);

module.exports = {
  getTripModel,
};
