const mongoose = require("mongoose");

const tenantSchema = new mongoose.Schema(
  {
    tenantId: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      index: true,
    },
    dbKey: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
    },
    isActive: {
      type: Boolean,
      default: true,
      index: true,
    },
    vssToken: {
      token: {
        type: String,
        trim: true,
        default: null,
      },
      expiryTime: {
        type: Date,
        default: null,
      },
      updatedAt: {
        type: Date,
        default: null,
      },
    },
  },
  {
    timestamps: true,
    versionKey: false,
    collection: "tenants",
  }
);

const getTenantModel = (connection) =>
  connection.models.Tenant || connection.model("Tenant", tenantSchema);

module.exports = {
  getTenantModel,
};
