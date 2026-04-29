const mongoose = require("mongoose");

const driverSchema = new mongoose.Schema(
  {
    displayId: { type: String, default: "" },
    companyId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Company",
      required: true,
    },

    userName: {
      type: String,
      required: [true, "Please add userName"],
      trim: true,
      unique: true,
      lowercase: true,
    },
    firstName: { type: String, trim: true, default: "" },
    lastName: { type: String, trim: true, default: "" },
    email: { type: String, trim: true, default: "" },
    phoneNumber: { type: String, trim: true, default: "" },

    password: {
      type: String,
      required: [true, "Please provide password"],
      trim: true,
    },

    timeLogin: { type: String, default: "" },
    resetPasswordToken: { type: String, default: "" },
    resetPasswordExpires: { type: Date },

    licenseNumber: { type: String, trim: true, default: "" },
    licenseState: { type: String, trim: true, default: "" },

    coDriverId: { type: mongoose.Schema.Types.ObjectId, ref: "Driver" },
    assignedVehicleId: { type: mongoose.Schema.Types.ObjectId, ref: "Vehicle" },
    latestDeviceId: { type: mongoose.Schema.Types.ObjectId, ref: "DeviceInfo" },
    isEldConnected: { type: Boolean, default: false },
    homeTerminal: { type: String, trim: true, default: "" },

    hosRules: { type: String, trim: true, default: "" },
    cargoType: { type: String, trim: true, default: "" },
    restart: { type: String, trim: true, default: "" },
    restBreak: { type: String, trim: true, default: "" },

    allowShortHaulException: { type: Boolean, default: false },
    allowSplitSleeperBerth: { type: Boolean, default: false },
    allowPersonalConveyance: { type: Boolean, default: false },
    allowYardMove: { type: Boolean, default: false },
    allowManualDriver: { type: Boolean, default: false },
    restrictDriverFromCreationDateAndTime: { type: Boolean, default: false },

    isFirstLogin: { type: Boolean, default: false },
    isActive: { type: Boolean, default: true },
    isDeleted: { type: Boolean, default: false },
    isLoggedIn: { type: Boolean, default: false },
      seqId:{type:Number, default:0},

    uniquedeviceid: { type: String, default: "" },
    appVersion: {
      type: String,
      default: "",
    },
    deviceToken: { type: String, default: "" },
   lastSyncDateAndTime: { type: Date },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },

    activatedAt: { type: Date },
    deactivatedAt: { type: Date },
  },
  { timestamps: true }
);

// driverSchema.index({ userName: 1 });
driverSchema.index({ companyId: 1 });
// driverSchema.index({ isActive: 1 });
// driverSchema.index({ isDeleted: 1 });
driverSchema.index({ companyId: 1, isDeleted: 1, isActive: 1 });
driverSchema.index({ displayId: 1 });

driverSchema.post("save", async function (doc, next) {
  try {
    if (!doc.displayId) {
      await doc
        .model("Driver")
        .updateOne({ _id: doc._id }, { displayId: "driver:" + doc._id });
    }
    next();
  } catch (error) {
    next(error);
  }
});

module.exports = mongoose.model("Driver", driverSchema, "drivers");
