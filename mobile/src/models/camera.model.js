const mongoose = require("mongoose");

const cameraChannelSchema = new mongoose.Schema(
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

const cameraSchema = new mongoose.Schema(
  {
    companyId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Company",
      required: true,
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
      type: [cameraChannelSchema],
      default: [],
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

cameraSchema.index(
  { companyId: 1, deviceId: 1 },
  {
    unique: true,
    partialFilterExpression: { isDeleted: false },
  }
);
cameraSchema.index({ companyId: 1, deviceName: 1 });
cameraSchema.index({ companyId: 1, status: 1 });

module.exports = mongoose.model("Camera", cameraSchema);
