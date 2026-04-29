const mongoose = require("mongoose");

const cameraRecordSearchSchema = new mongoose.Schema(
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
    startTime: {
      type: String,
      required: true,
      trim: true,
    },
    endTime: {
      type: String,
      required: true,
      trim: true,
    },
    channelList: {
      type: String,
      required: true,
      trim: true,
    },
    fileType: {
      type: Number,
      required: true,
    },
    location: {
      type: Number,
      required: true,
    },
    scheme: {
      type: String,
      default: null,
      trim: true,
      lowercase: true,
    },
    stream: {
      type: Number,
      default: null,
    },
    files: {
      type: [mongoose.Schema.Types.Mixed],
      default: [],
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
  },
  {
    timestamps: true,
    versionKey: false,
    collection: "camera_record_searches",
  }
);

cameraRecordSearchSchema.index({ tenantId: 1, companyId: 1, deviceId: 1, createdAt: -1 });

const getCameraRecordSearchModel = (connection) =>
  connection.models.CameraRecordSearch ||
  connection.model("CameraRecordSearch", cameraRecordSearchSchema);

module.exports = {
  getCameraRecordSearchModel,
};
