const mongoose = require("mongoose");

const dailyLogSchema = new mongoose.Schema(
  {
    logDate: { type: Date, required: true }, // acts as primary key (with companyId + driverId)
    companyId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Company",
      required: true,
    },
    driverId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Driver",
      required: true,
    },
        coDriverId:{
        type:mongoose.Schema.Types.ObjectId,
        ref:'Driver'
    },
       vehicles: [
      {
        vehicleId: { type: mongoose.Schema.Types.ObjectId, ref: "Vehicle" },
        vehicleNumber: { type: String },
       
      }
    ],
    trailers: [{ type: Array, default: [] }],
    shippingDocs: [{ type: Array, default: [] }],

    form: { type: Boolean, default: false },
    isCertified: { type: Boolean, default: false },
    isEldConnected: { type: Boolean, default: false },
    createdAt: { type: Date, default: Date.now },
    updatedAt: { type: Date, default: Date.now },
  },
  { versionKey: false }
);

// Composite unique index: companyId + driverId + logDate
dailyLogSchema.index(
  { companyId: 1, driverId: 1, logDate: 1 },
  { unique: true }
);

module.exports = mongoose.model("DailyLog", dailyLogSchema, "dailyLog");
