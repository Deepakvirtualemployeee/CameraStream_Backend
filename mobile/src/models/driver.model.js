const mongoose = require("mongoose");

const driverSchema = new mongoose.Schema({
  displayId: { type: String, default: '' },
  companyId: { type: mongoose.Schema.Types.ObjectId, ref: 'Company', required: true },

  userName: {
    type: String,
    required: [true, 'Please add userName'],
    trim: true,
    unique: true,
    lowercase: true
  },
  firstName: { type: String, trim: true, default: '' },
  lastName: { type: String, trim: true, default: '' },
  email: { type: String, trim: true, default: '' },
  phoneNumber: { type: String, trim: true, default: '' },

  password: { type: String, required: [true, 'Please provide password'], trim: true },

  timeLogin: { type: String, default: '' },
  resetPasswordToken: { type: String, default: '' },
  resetPasswordExpires: { type: Date },

  licenseNumber: { type: String, trim: true, default: '' },
  licenseState: { type: String, trim: true, default: '' },

  coDriverId: { type: mongoose.Schema.Types.ObjectId, ref: 'Driver',  },
  assignedVehicleId: { type: mongoose.Schema.Types.ObjectId, ref: 'Vehicle'  },
  latestDeviceId: { type: mongoose.Schema.Types.ObjectId, ref: 'DeviceInfo'  },
  isEldConnected: { type: Boolean, default: false },
  homeTerminal: { type: String, trim: true, default: '' },
  isFirstLogin: { type: Boolean, default: false },
  isActive: { type: Boolean, default: true, index: true },
  isDeleted: { type: Boolean, default: false, index: true },
  isLoggedIn: { type: Boolean, default: false },
  seqId:{type:Number, default:0},
  uniquedeviceid: { type: String, default: '' },
  deviceToken: { type: String, default: '' },

  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },

  activatedAt: { type: Date },
  deactivatedAt: { type: Date }
}, { timestamps: true });

// Indexes for fast search/filter
// driverSchema.index({ userName: 1 });
driverSchema.index({ companyId: 1 });
// driverSchema.index({ isActive: 1 });
// driverSchema.index({ isDeleted: 1 });
driverSchema.index({ companyId: 1, isDeleted: 1, isActive: 1 });
driverSchema.index({ displayId: 1 });

// Set displayId after creation
driverSchema.post("save", async function (doc, next) {
  try {
    if (!doc.displayId) {
      await doc.model("Driver").updateOne({ _id: doc._id }, { displayId: "driver:" + doc._id });
    }
    next();
  } catch (error) {
    next(error);
  }
});

module.exports = mongoose.model("Driver", driverSchema, "drivers");
