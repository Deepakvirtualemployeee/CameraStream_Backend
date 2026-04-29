const mongoose = require("mongoose");

const terminalSchema = new mongoose.Schema({
  displayId: { type: String, default: "" },
  address: { type: String, default: "" },
  timeZone: {
    type: String,
    enum: [
      "",
      "America/Chicago",
      "America/Denver",
      "America/Los_Angeles",
      "Asia/Kuala_Lumpur",
      "America/Bermuda",
      "America/Anchorage",
      "Pacific/Honolulu",
      "America/New_York",
      "UTC",
      "ITC",
      "GMT",
    ],
    default: "",
  },
  logStartOffSet: { type: Number, default: 0 },
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
  updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now },
});

const companySchema = new mongoose.Schema({
  displayId: { type: Number, default: 0, index: true }, // For UI sort/order
  companyName: {
    type: String,
    required: [true, "Please add company name"],
    trim: true,
  },
  address: { type: String, default: "" },
  dotNumber: { type: String, default: "" },
  phoneNumber: { type: String, default: "" },
  stripeCustomerId: { type: String },
  status: {
    type: String,
    enum: ["Active", "Inactive"],
    default: "Active",
    index: true,
  },
  subscriptionStatus: {
    type: String,
    enum: ["Paid", "Open", "Expired"],
    default: "Open",
  },

  // Aggregated counts
  activeVehicles: { type: Number, default: 0 },
  subVehicles: { type: Number, default: 0 },

  terminals: [terminalSchema],

  // ELD/Regulation flags (clean, no duplicates)
  exempt: { type: Boolean, default: false },
  cycle: { type: String, default: "" },
  hosRules: {
    type: String,
    // enum: [
    //   "USA 60 Hour / 7 Day",
    //   "USA 70 Hour / 8 Day",
    //   "Canada South Cycle 1",
    //   "Canada South Cycle 2"
    // ],
    // default: "USA 70 Hour / 8 Day"
  },
  cargoType: { type: String, enum: ["", "PROPERTY", "PASSENGER"], default: "" },
  restartHours: { type: String, default: "" },
  restBreak: { type: String, default: "" },
  complianceMode: { type: String, default: "ELD" },

  allowShortHaul: { type: Boolean, default: false },
  allowSplitSleeper: { type: Boolean, default: false },
  allowPersonalConveyance: { type: Boolean, default: false },
  allowYardMove: { type: Boolean, default: false },
  allowManualDriver: { type: Boolean, default: false },
  restrictDriverFromCreationDate: { type: Boolean, default: true },

  // Tracking/Integrations
  allowGPSTracking: { type: Boolean, default: true },
  allowLiveTracking: { type: Boolean, default: true },
  allowIFTA: { type: Boolean, default: true },
  project44: { type: Boolean, default: false },
  macropoint: { type: Boolean, default: false },

  vehicleMotionThreshold: { type: Number, default: 0 },
  timeZoneId: {
    type: String,
    enum: [
      "",
      "America/Chicago",
      "America/Denver",
      "America/Los_Angeles",
      "Asia/Kuala_Lumpur",
      "America/Bermuda",
      "America/Anchorage",
      "Pacific/Honolulu",
      "America/New_York",
      "UTC",
      "ITC",
      "GMT",
    ],
    default: "",
  },

  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now },
  isActive: { type: Boolean, default: true, index: true },
  isDeleted: { type: Boolean, default: false, index: true },
});

// Compound index
companySchema.index({
  isActive: 1,
  isDeleted: 1,
  status: 1,
  companyName: 1,
  dotNumber: 1,
});

module.exports = mongoose.model("Company", companySchema, "companies");
