const mongoose = require("mongoose");

const cameraDeviceStatusSchema = new mongoose.Schema(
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
      required: true,
      trim: true,
      uppercase: true,
      index: true,
    },
    onlineStatus: {
      queryTime: {
        type: String,
        default: null,
        trim: true,
      },
      accessMode: {
        type: Number,
        default: null,
      },
      lastOnlineTime: {
        type: String,
        default: null,
        trim: true,
      },
      lastOfflineTime: {
        type: String,
        default: null,
        trim: true,
      },
      raw: {
        type: mongoose.Schema.Types.Mixed,
        default: null,
      },
    },
    gpsStatus: {
      type: mongoose.Schema.Types.Mixed,
      default: null,
    },
    lastOnlineStatusSyncedAt: {
      type: Date,
      default: null,
    },
    lastGpsStatusSyncedAt: {
      type: Date,
      default: null,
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
  },
  {
    timestamps: true,
    versionKey: false,
    collection: "camera_device_statuses",
  }
);

cameraDeviceStatusSchema.index({ tenantId: 1, companyId: 1, deviceId: 1 }, { unique: true });

const getCameraDeviceStatusModel = (connection) =>
  connection.models.CameraDeviceStatus ||
  connection.model("CameraDeviceStatus", cameraDeviceStatusSchema);

module.exports = {
  getCameraDeviceStatusModel,
};
