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
    nodeName: {
      type: String,
      default: "Central node",
      trim: true,
    },
    intercomQty: {
      type: Number,
      default: 0,
      min: 0,
    },
    inputQty: {
      type: Number,
      default: 0,
      min: 0,
    },
    outputQty: {
      type: Number,
      default: 0,
      min: 0,
    },
    ioQty: {
      type: Number,
      default: 0,
      min: 0,
    },
    ioName: {
      type: String,
      default: "",
      trim: true,
    },
    hubIoQuantity: {
      type: Number,
      default: 0,
      min: 0,
    },
    alarmAudioPrefix: {
      type: String,
      default: "",
      trim: true,
    },
    simNo: {
      type: String,
      default: "",
      trim: true,
    },
    imsi: {
      type: String,
      default: "",
      trim: true,
    },
    contactNo: {
      type: String,
      default: "",
      trim: true,
    },
    engineNo: {
      type: String,
      default: "",
      trim: true,
    },
    vinNumber: {
      type: String,
      default: "",
      trim: true,
      uppercase: true,
    },
    plateNo: {
      type: String,
      default: "",
      trim: true,
      uppercase: true,
    },
    drivingLicenseId: {
      type: String,
      default: "",
      trim: true,
    },
    vehicleType: {
      type: String,
      default: "",
      trim: true,
    },
    remarks: {
      type: String,
      default: "",
      trim: true,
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
