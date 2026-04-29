const mongoose = require("mongoose");

const vssTokenSchema = new mongoose.Schema(
  {
    token: {
      type: String,
      required: true,
      trim: true,
    },
    expiryTime: {
      type: Date,
      required: true,
      index: true,
    },
    lastRefreshedAt: {
      type: Date,
      default: Date.now,
    },
  },
  {
    timestamps: true,
    versionKey: false,
    collection: "vss_tokens",
  }
);

const getVssTokenModel = (connection) =>
  connection.models.VssToken || connection.model("VssToken", vssTokenSchema);

module.exports = {
  getVssTokenModel,
};
