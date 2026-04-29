const mongoose = require("mongoose");

const userSchema = new mongoose.Schema(
  {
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

    companyId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Company",
    },
    companies: [{ type: mongoose.Schema.Types.ObjectId, ref: "Company" }],
    accessAllCompanies: {
      type: Boolean,
      default: false,
    },
    timeZoneId: {
      type: String,
    },

    agreedToTerms: {
      type: Boolean,
      required: true,
      default: false,
    },
    role: {
      type: Number,
      enum: [1, 2, 3, 4, 5]
    },

    isActive: { type: Boolean, default: false },
    isDeleted: { type: Boolean, default: false },
    assignedGroup: {
      type: mongoose.Schema.Types.ObjectId,
      default: null,
    },

    resetPasswordToken: { type: String },
    resetPasswordExpires: { type: Date },
    verificationToken: { type: String },
    verificationTokenExpires: { type: Date },
    emailVerified: { type: Boolean, default: false },
    otp: { type: Number, default: 0 },
  },
  { timestamps: true }
);

// userSchema.index({ email: 1 }, { unique: true });
userSchema.index({ companyId: 1 });
userSchema.index({ companies: 1 });
userSchema.index({ accessAllCompanies: 1 });
userSchema.index({ role: 1 });
userSchema.index({ isActive: 1 });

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
