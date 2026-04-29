const mongoose = require("mongoose");

const logSchema = new mongoose.Schema(
  {
    driverId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Driver",
      required: true,
      index: true,
    },
    logDate: { type: Date, required: true, index: true },
    status: { type: String, trim: true, default: "" },
  },
  { timestamps: true, versionKey: false, collection: "logs" }
);

const getLogModel = (connection) =>
  connection.models.Log || connection.model("Log", logSchema);

module.exports = {
  getLogModel,
};
