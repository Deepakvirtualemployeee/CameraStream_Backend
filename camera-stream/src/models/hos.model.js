const mongoose = require("mongoose");

const hosEventSchema = new mongoose.Schema(
  {
    driverId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Driver",
      required: true,
      index: true,
    },
    eventType: { type: String, required: true, trim: true },
    eventTime: { type: Date, required: true, index: true },
  },
  { timestamps: true, versionKey: false, collection: "hos_events" }
);

const getHOSEventModel = (connection) =>
  connection.models.HOSEvent || connection.model("HOSEvent", hosEventSchema);

module.exports = {
  getHOSEventModel,
};
