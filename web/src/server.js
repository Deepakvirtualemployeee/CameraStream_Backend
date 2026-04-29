const express = require("express");
const dotenv = require("dotenv");
const connectDB = require("./config/db");
const authRoutes = require("./routes/authRoutes");
const companyRoutes = require("./routes/companyRoutes");
const vehicleRoutes = require("./routes/vehicleRoutes");
const cameraRoutes = require("./routes/cameraRoutes");
const deviceRoutes = require("./routes/deviceRoutes");
const videoRoutes = require("./routes/videoRoutes");
const driverRoutes = require("./routes/driverRoutes");
const portalUsersRoutes = require("./routes/portalUsersRoutes");
const { protect } = require("./middlewares/authMiddleware");
const cors = require("cors");
dotenv.config();

const app = express();
app.use(cors());
connectDB();

app.use(express.json());

app.get("/", (req, res) => {
  return res.status(200).json({
    success: true,
    message: "API is running.",
  });
});

app.use("/api/auth", authRoutes);
app.use("/api/companies", companyRoutes);
app.use("/api/vehicles", vehicleRoutes);
app.use("/api/cameras", cameraRoutes);
app.use("/api/devices", deviceRoutes);
app.use("/api/video", videoRoutes);
app.use("/api/drivers", driverRoutes);
app.use("/api/portal-users", portalUsersRoutes);

// Sample protected route to verify JWT authentication.
app.get("/api/protected", protect, (req, res) => {
  return res.status(200).json({
    success: true,
    message: "Protected route accessed successfully.",
    data: {
      user: {
        id: req.user._id,
        name: req.user.name,
        email: req.user.email,
      },
    },
  });
});

app.use((req, res) => {
  return res.status(404).json({
    success: false,
    message: "Route not found.",
  });
});

app.use((error, req, res, next) => {
  console.error(error.stack);
  return res.status(500).json({
    success: false,
    message: "Something went wrong.",
    error: error.message,
  });
});

const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
