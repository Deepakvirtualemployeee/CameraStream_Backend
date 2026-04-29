const mongoose = require("mongoose");

const trailerDefectSchema = new mongoose.Schema(
  {
    companyId: { type: mongoose.Schema.Types.ObjectId, ref: "Company" },
    name: { type: String, required: true, trim: true },
    description: { type: String, default: "" },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

trailerDefectSchema.index({ companyId: 1, name: 1 }, { unique: true, sparse: true });

module.exports = mongoose.model("TrailerDefect", trailerDefectSchema);
