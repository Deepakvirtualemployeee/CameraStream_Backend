const mongoose = require("mongoose");

const cameraFleetSchema = new mongoose.Schema(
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
    fleetGUID: {
      type: String,
      required: [true, "fleetGUID is required"],
      trim: true,
      uppercase: true,
      index: true,
    },
    fleetName: {
      type: String,
      required: [true, "fleetName is required"],
      trim: true,
      index: true,
    },
    address: {
      type: String,
      default: null,
      trim: true,
    },
    dotNumber: {
      type: String,
      default: null,
      trim: true,
      index: true,
    },
    email: {
      type: String,
      default: null,
      trim: true,
      lowercase: true,
    },
    phoneNumber: {
      type: String,
      default: null,
      trim: true,
    },
    timeZoneId: {
      type: String,
      default: null,
      trim: true,
      index: true,
    },
    terminals: {
      type: [mongoose.Schema.Types.Mixed],
      default: [],
    },
    parentId: {
      type: String,
      default: null,
      trim: true,
      uppercase: true,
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
    collection: "camera_fleets",
  }
);

cameraFleetSchema.index(
  { tenantId: 1, fleetGUID: 1 },
  {
    unique: true,
    partialFilterExpression: { isDeleted: false },
  }
);
cameraFleetSchema.index({ tenantId: 1, companyId: 1, fleetName: 1 });

const getCameraFleetModel = (connection) =>
  connection.models.CameraFleet || connection.model("CameraFleet", cameraFleetSchema);

module.exports = {
  getCameraFleetModel,
};
