const mongoose = require("mongoose");

const violationSchema = new mongoose.Schema(
  {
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
    violationType: {
      type: String,
      enum: [
        "30M_REST_BREAK",
        "11H_DRIVE_LIMIT",
        "70H_CYCLE_LIMIT",
        "14H_SHIFT_LIMIT",
      ],
      required: true,
    },
    startTime: { type: Date, required: true },
    logDate: { type: Date, required: true },
 

     
  },
  { timestamps: true }
);

violationSchema.index({ companyId: 1, driverId: 1, logDate: -1 });
violationSchema.index({ driverId: 1, violationType: 1, startTime: 1 });
violationSchema.index({ violationType: 1 });

module.exports = mongoose.model("Violation", violationSchema);
