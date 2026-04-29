const mongoose = require("mongoose");

const cameraVideoDownloadTaskSchema = new mongoose.Schema(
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
    driverName: {
  type: String,
  default: null,
  trim: true,
},

mp4Url: {
  type: String,
  default: null,
  trim: true,
},

hlsUrl: {
  type: String,
  default: null,
  trim: true,
},
    taskId: {
      type: String,
      required: true,
      trim: true,
      index: true,
    },
    username: {
      type: String,
      default: null,
      trim: true,
    },
    deviceNo: {
      type: String,
      default: null,
      trim: true,
      uppercase: true,
      index: true,
    },
    channel: {
      type: Number,
      default: null,
    },
    resStartTime: {
      type: String,
      default: null,
      trim: true,
    },
    resEndTime: {
      type: String,
      default: null,
      trim: true,
    },
    resDeviceFileName: {
      type: String,
      default: null,
      trim: true,
    },
    fileFormat: {
      type: String,
      default: null,
      trim: true,
      lowercase: true,
    },
    mediaType: {
      type: String,
      default: null,
      trim: true,
      lowercase: true,
    },
    retryCount: {
      type: Number,
      default: null,
    },
    stream: {
      type: Number,
      default: null,
    },
    fileServerHost: {
      type: String,
      default: null,
      trim: true,
    },
    resWebPath: {
      type: String,
      default: null,
      trim: true,
    },
    downUrl: {
      type: String,
      default: null,
      trim: true,
    },
    repeat: {
      type: Number,
      default: null,
    },
    taskCreateTime: {
      type: String,
      default: null,
      trim: true,
    },
    taskState: {
      type: Number,
      default: null,
    },
    downState: {
      type: Number,
      default: null,
    },
    progress: {
      type: Number,
      default: null,
    },
    lastManagementAction: {
      type: Number,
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
    lastSyncedAt: {
      type: Date,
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
    collection: "camera_video_download_tasks",
  }
);

cameraVideoDownloadTaskSchema.index({ tenantId: 1, companyId: 1, taskId: 1 }, { unique: true });

const getCameraVideoDownloadTaskModel = (connection) =>
  connection.models.CameraVideoDownloadTask ||
  connection.model("CameraVideoDownloadTask", cameraVideoDownloadTaskSchema);

module.exports = {
  getCameraVideoDownloadTaskModel,
};
