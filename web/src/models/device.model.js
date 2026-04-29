const mongoose = require("mongoose");

const deviceChannelSchema = new mongoose.Schema(
  {
    key: {
      type: String,
      required: true,
      trim: true,
      uppercase: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
    },
    enabled: {
      type: Boolean,
      default: true,
    },
  },
  { _id: false }
);

const deviceSchema = new mongoose.Schema(
  {
    companyId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Company",
      required: true,
      index: true,
    },
    vehicleId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Vehicle",
      required: true,
      index: true,
    },
    deviceId: {
      type: String,
      required: [true, "Please add device id"],
      trim: true,
      uppercase: true,
    },
    deviceName: {
      type: String,
      required: [true, "Please add device name"],
      trim: true,
    },
    deviceType: {
      type: String,
      required: [true, "Please add device type"],
      trim: true,
      uppercase: true,
    },
    audioVideoChannelQty: {
      type: Number,
      required: [true, "Please add audio-video channel quantity"],
      min: 1,
      max: 16,
    },
    channels: {
      type: [deviceChannelSchema],
      default: [],
    },
    channelName: {
      type: String,
      default: "",
      trim: true,
    },
    fleetId: {
      type: String,
      default: "",
      trim: true,
    },
    nodeGuid: {
      type: String,
      default: "0",
      trim: true,
    },
    ioName: {
      type: String,
      default: "",
      trim: true,
    },
    chassisNo: {
      type: String,
      default: "",
      trim: true,
      uppercase: true,
    },
    status: {
      type: String,
      enum: ["Active", "Inactive"],
      default: "Active",
      index: true,
    },
    cameraStreamSynced: {
      type: Boolean,
      default: false,
      index: true,
    },
    cameraStreamSyncError: {
      type: String,
      default: null,
      trim: true,
    },
    lastCameraStreamSyncedAt: {
      type: Date,
      default: null,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    updatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    isDeleted: {
      type: Boolean,
      default: false,
      index: true,
    },
    deletedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
    versionKey: false,
    collection: "devices",
  }
);

deviceSchema.index(
  { companyId: 1, deviceId: 1 },
  {
    unique: true,
    partialFilterExpression: { isDeleted: false },
  }
);
deviceSchema.index({ companyId: 1, vehicleId: 1 });
deviceSchema.index({ companyId: 1, deviceName: 1 });
deviceSchema.index({ companyId: 1, status: 1 });

module.exports = mongoose.model("Device", deviceSchema);
