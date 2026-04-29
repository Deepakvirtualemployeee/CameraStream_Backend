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

const cameraDeviceSchema = new mongoose.Schema(
  {
    tenantId: {
      type: String,
      required: true,
      trim: true,
      index: true,
    },
    companyId: {
      type: String,
      default: null,
      trim: true,
      index: true,
    },
    deviceId: {
      type: String,
      required: [true, "deviceId is required"],
      trim: true,
      uppercase: true,
      index: true,
    },
    deviceName: {
      type: String,
      required: [true, "deviceName is required"],
      trim: true,
    },
    deviceType: {
      type: String,
      required: [true, "deviceType is required"],
      trim: true,
      uppercase: true,
    },
    audioVideoChannelQty: {
      type: Number,
      default: 0,
      min: 0,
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
      default: null,
      trim: true,
      index: true,
    },
    nodeGuid: {
      type: String,
      default: "0",
      trim: true,
      index: true,
    },
    ioName: {
      type: String,
      default: null,
      trim: true,
    },
    chassisNo: {
      type: String,
      default: null,
      trim: true,
    },
    vehicleId: {
      type: String,
      default: null,
      trim: true,
      index: true,
    },
    driverId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Driver",
      default: null,
      index: true,
    },
    status: {
      type: String,
      enum: ["active", "inactive"],
      default: "active",
      index: true,
    },
    vssSynced: {
      type: Boolean,
      default: false,
      index: true,
    },
    syncError: {
      type: String,
      default: null,
      trim: true,
    },
    lastSyncedAt: {
      type: Date,
      default: null,
    },
    lastVssStatus: {
      type: String,
      default: null,
      trim: true,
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
    deletedBy: {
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
    collection: "camera_devices",
  }
);

cameraDeviceSchema.index(
  { tenantId: 1, companyId: 1, deviceId: 1 },
  {
    unique: true,
    partialFilterExpression: { isDeleted: false },
  }
);
cameraDeviceSchema.index({ tenantId: 1, companyId: 1, status: 1, createdAt: -1 });
cameraDeviceSchema.index({ tenantId: 1, companyId: 1, deviceName: 1 });
cameraDeviceSchema.index({ tenantId: 1, companyId: 1, fleetId: 1 });

const getCameraDeviceModel = (connection) =>
  connection.models.CameraDevice ||
  connection.model("CameraDevice", cameraDeviceSchema);

module.exports = {
  getCameraDeviceModel,
};
