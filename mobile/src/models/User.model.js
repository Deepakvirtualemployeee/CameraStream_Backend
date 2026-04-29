 
const mongoose = require("mongoose");

const userSchema = new mongoose.Schema({
  firstName: {
    type: String,
    required: [true, "First name is required"],
    trim: true,
  },
  lastName: {
    type: String,
    required: [true, "Last name is required"],
    trim: true,
  },
  email: {
    type: String,
    required: [true, "Email is required"],
    unique: true,
    lowercase: true,
    trim: true,
    match: [
      /^\w+([\.-]?\w+)*@\w+([\.-]?\w+)*(\.\w{2,3})+$/,
      "Please add a valid email",
    ],
  },
  phoneNumber: {
    type: String,
    required: [true, "Phone number is required"],
    trim: true,
  },
  password: {
    type: String,
    required: [true, "Password is required"],
  },
  companyName: {
    type: String,
    required: [true, "Company name is required"],
    trim: true,
  },
  usdot: {
    type: String,
    required: [true, "USDOT is required"],
    trim: true,
  },
  companyAddress: {
    type: String,
    required: [true, "Company address is required"],
    trim: true,
  },
  timeZone: {
    type: String,
    required: [true, "Time zone is required"],
  },
  agreedToTerms: {
    type: Boolean,
    required: true,
    default: false,
  },
  role: {
    type: String,
    enum: [
      // 'system-super-admin',
      // 'system-administrator',
      // 'system-technician',
      'Broker',
      'company-administrator',
      'Fleet Manager',
      // 'company-portal-user',
      // 'company-fleet-manager',
      // 'driver'
    ],
    // default: 'driver'
  },
  isActive: {
    type: Boolean,
    default: false,
  },
    isDeleted:{
        type:Boolean,
        default:false
    },
  resetPasswordToken: {
    type: String,
  },
  resetPasswordExpires: {
    type: Date,
  },

  verificationToken: { type: String },
  verificationTokenExpires: { type: Date },
  emailVerified: { type: Boolean, default: false },
}, { timestamps: true });

// Indexes for performance on frequent search/filter fields
userSchema.index( { unique: true });
userSchema.index({ firstName: 1, lastName: 1 });
userSchema.index({ isActive: 1 });
userSchema.index({ role: 1 });

// (Optional) TTL for expired password resets - auto-removes docs where resetPasswordExpires < now
// userSchema.index({ resetPasswordExpires: 1 }, { expireAfterSeconds: 0 });

// Remove sensitive info in response
userSchema.methods.toJSON = function () {
  const user = this.toObject();
  delete user.password;
  delete user.__v;
  delete user.resetPasswordToken;
  delete user.resetPasswordExpires;
  delete user.verificationToken;
  delete user.verificationTokenExpires;
  return user;
};

module.exports = mongoose.model("User", userSchema);
