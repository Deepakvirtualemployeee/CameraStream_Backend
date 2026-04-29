const mongoose = require("mongoose");

const dvirSchema = new mongoose.Schema(
  {
    companyId: { type: mongoose.Schema.Types.ObjectId, ref: "Company" },
    vehicleId: { type: mongoose.Schema.Types.ObjectId, ref: "Vehicle", required: true },
    driverId: { type: mongoose.Schema.Types.ObjectId, ref: "Driver", required: true },
    trailers: { type: String, default: "" },
    location: { type: String, required: true, trim: true },
    dateTime: { type: Date, required: true },
    odometer: { type: Number, default: 0 },
    unitDefects: [{ type: mongoose.Schema.Types.ObjectId, ref: "UnitDefect", default: [] }],
    trailerDefects: [{ type: mongoose.Schema.Types.ObjectId, ref: "TrailerDefect", default: [] }],
    manualUnitDefects: {type: String, trim: true, default: ""},
    manualTrailerDefects: { type: String, trim: true, default: "" },
    status: { type: String, required: true },
    safetyStatus: { type: String, required: true },
    notes: { type: String, default: "" },
  },
  { timestamps: true }
);

dvirSchema.index({ companyId: 1 });
dvirSchema.index({ vehicleId: 1 });
dvirSchema.index({ driverId: 1 });
dvirSchema.index({ dateTime: -1 });

module.exports = mongoose.model("DVIR", dvirSchema);
