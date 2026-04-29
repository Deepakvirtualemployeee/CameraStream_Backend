const mongoose = require("mongoose");

const vehicleSchema = new mongoose.Schema(
  {
    companyId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Company",
      required: true,
    },
    vehicleNumber: {
      type: String,
      required: [true, "Please add vehicle number"],
      unique: true,
      trim: true,
      uppercase: true,
    },
    licensePlateNumber: {
      type: String,
      required: [true, "Please add license plate number"],
      trim: true,
      uppercase: true,
    },
    licensePlateState: {
      type: String,
      required: [true, "Please add license plate issuing state"],
      trim: true,
      uppercase: true,
    },
    year: {
      type: String,
      required: [true, "Please add vehicle year"],
      trim: true,
    },
    make: {
      type: String,
      required: [true, "Please add make"],
      trim: true,
    },
    model: {
      type: String,
      required: [true, "Please add model"],
      trim: true,
    },
    vin: {
      type: String,
      required: [true, "Please add VIN"],
      unique: true,
      trim: true,
      uppercase: true,
    },
    fuelType: {
      type: String,
      enum: [
        "Diesel",
        "Gasoline",
        "Propane",
        "Liquid Natural Gas",
        "Compressed Natural Gas",
        "Ethanol",
        "Methanol",
        "E-85",
        "M-85",
        "A-55",
        "Biodiesel",
        "Other",
      ],
      default: "Diesel",
    },
    cameraId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Camera",
      default: null,
    },
    status: {
      type: String,
      enum: ["Active", "Inactive"],
      default: "Active",
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
    },
    updatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
    },
    isDeleted: {
      type: Boolean,
      default: false,
      index: true,
    },
  },
  { timestamps: true }
);
vehicleSchema.index({ companyId: 1 });
vehicleSchema.index({ status: 1 });
// vehicleSchema.index({ vin: 1 });
vehicleSchema.index({ licensePlateNumber: 1 });
// vehicleSchema.index({ vehicleNumber: 1 });

module.exports = mongoose.model("Vehicle", vehicleSchema);
