const mongoose = require("mongoose");

const unidentifiedEventSchema = new mongoose.Schema(
  {
    displayId: { type: String, default: "" },
      drivers: { type: [String], default: [] },

    linkedEventId: { type: mongoose.Schema.Types.ObjectId },
    parentEventId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "UnidentifiedEvent",
      default: null,
    },

    companyId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Company",
      required: [true, "Please add company id"],
    },

    vehicleId: { type: mongoose.Schema.Types.ObjectId, ref: "Vehicle" },
    eldId: { type: mongoose.Schema.Types.ObjectId, ref: "ELD" },
    logId: { type: mongoose.Schema.Types.ObjectId, ref: "DailyLog" },

    seqId: { type: Number },

    timezone: { type: String, default: "" },
    odometer: { type: String, default: "" },
    engineHours: { type: String, default: "" },
    dayLightSavingsTime: { type: Boolean, default: false },

    eventCode: {
      type: String,
      enum: [
        "DS_OFF",
        "DS_SB",
        "DS_D",
        "DS_ON",
        "DS_WT",
        "DR_SH",
        "DR_MD",
        "DR_RD",
        "DR_IND_YM",
        "DR_LOGIN",
        "DR_IND_PC",
        "DR_LOGOUT",
        "ELD_DIAG_CLEARED",
        "ELD_DIAG",
        "ELD_MALF_CLEARED",
        "ELD_MALF",
        "ENG_DOWN_REDUCED",
        "ENG_DOWN_NORMAL",
        "ENG_UP_REDUCED",
        "ENG_UP_NORMAL",
        "DR_CERT",
        "DR_CERT_1",
        "DR_CERT_2",
        "DR_CERT_3",
        "DR_CERT_4",
        "DR_CERT_5",
        "DR_CERT_6",
        "DR_CERT_7",
        "DR_CERT_8",
        "DR_CERT_9",
        "DR_IND_CLEARED",
        "INTER_REDUCED_PERCISION",
        "INTER_NORMAL_PRECISION",
      ],
      default: "DS_OFF",
      required: true,
    },

    eventStatus: {
      type: String,
      enum: [
        "ACTIVE",
        "INACTIVE_CHANGED",
        "INACTIVE_CHANGE_REQUESTED",
        "INACTIVE_CHANGE_REJECTED",
      ],
      default: "ACTIVE",
    },

    eventDateTime: { type: Date },
    eventEndDateTime: { type: Date },
    eventTime: { type: String, default: "" },

    origin: {
      type: String,
      enum: ["AUTO", "DRIVER", "OTHER_USER", "UNIDENTIFIED_DRIVER"],
      default: "UNIDENTIFIED_DRIVER",
    },

    location: { type: String, default: "" },
    latitude: { type: String, default: "" },
    longitude: { type: String, default: "" },
    source: { type: String, default: "" },
    positioning: { type: String, default: "" },
    isEldConnected: { type: Boolean, default: false },
    timestamp: { type: String, default: "" },
    logDate: { type: String, default: "" },
    notes: { type: Array, default: [] },

    shippingDocs: { type: Array, default: [] },
    trailers: { type: Array, default: [] },

    actions: { type: Array, default: [] },

    certifiedRecordDate: { type: Date },

    editRequestedByUserId: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    suggestedEditEventsId: { type: String, default: "" },

    accumulatedVehicleMiles: { type: Number, default: 0 },
    elapsedEngineHours: { type: Number, default: 0 },
    distSinceLastValidCoords: { type: Number, default: 0 },

    diagnosticIndicatorStatus: { type: Boolean, default: false },
    malfunctionInsdicatorStatus: { type: Boolean, default: false },
    malfunctionAndDiagnosticCode: { type: String, default: "" },

    isLive: { type: Boolean, default: true },
    inspection: { type: Boolean, default: false },

    drivers: { type: [String], default: [] },

  

    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },

    createdAt: { type: Date, default: Date.now },
    updatedAt: { type: Date, default: Date.now },

    isActive: { type: Boolean, default: true },
    isDeleted: { type: Boolean, default: false },
  },
  { versionKey: false }
);

unidentifiedEventSchema.index({
  vehicleId: 1,
  isDeleted: 1,
  eventStatus: 1,
  eventCode: 1,
  eventDateTime: 1,
  logDate: 1,
});
unidentifiedEventSchema.index({
  isDeleted: 1,
  eventStatus: 1,
  vehicleId: 1,
  eventDateTime: 1,
});
unidentifiedEventSchema.index({
  companyId: 1,
  isDeleted: 1,
  eventDateTime: -1,
  eventCode: 1,
});
unidentifiedEventSchema.index({ logId: 1, eventDateTime: -1 });
unidentifiedEventSchema.index({ vehicleId: 1, isDeleted: 1, seqId: -1 });

unidentifiedEventSchema.pre("save", async function (next) {
  try {
    if (!this.seqId && this.logId) {
      const last = await this.constructor
        .find({ logId: this.logId, isDeleted: false, seqId: { $ne: null } })
        .sort({ seqId: -1 })
        .limit(1)
        .lean();

      this.seqId = last.length ? last[0].seqId + 1 : 1;
    }
    next();
  } catch (err) {
    next(err);
  }
});

module.exports = mongoose.model(
  "UnidentifiedEvent",
  unidentifiedEventSchema,
  "unidentifiedevents"
);
