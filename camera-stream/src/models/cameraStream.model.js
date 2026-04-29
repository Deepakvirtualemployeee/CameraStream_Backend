const mongoose = require("mongoose");

const cameraStreamSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, "name is required"],
      trim: true,
      index: true,
    },
    streamUrl: {
      type: String,
      required: [true, "streamUrl is required"],
      trim: true,
    },
    status: {
      type: String,
      enum: ["active", "inactive"],
      default: "active",
      index: true,
    },
  },
  {
    timestamps: true,
    versionKey: false,
    collection: "camera_streams",
  }
);

cameraStreamSchema.index({ status: 1, createdAt: -1 });
cameraStreamSchema.index({ name: 1 });

const getCameraStreamModel = (connection) =>
  connection.models.CameraStream ||
  connection.model("CameraStream", cameraStreamSchema);

module.exports = {
  getCameraStreamModel,
};
