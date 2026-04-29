const express = require("express");
const dotenv = require("dotenv");
const cors = require("cors");
const compression = require("compression");
const { connectDB } = require("./config/db");
const fleetRoutes = require("./routes/fleet.routes");
const cameraDeviceRoutes = require("./routes/cameraDevice.routes");
const videoRoutes = require("./routes/video.routes");
const path = require("path");

dotenv.config();

const app = express();

const parseAllowedOrigins = () =>
  String(process.env.CORS_ORIGIN || process.env.CORS_ORIGINS || "")
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);

const allowedOrigins = parseAllowedOrigins();

app.disable("x-powered-by");

app.use((req, res, next) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "DENY");
  res.setHeader("Referrer-Policy", "no-referrer");
  res.setHeader("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
  next();
});

app.use(
  cors({
    origin(origin, callback) {
      if (!allowedOrigins.length || !origin || allowedOrigins.includes(origin)) {
        return callback(null, true);
      }

      return callback(new Error("Not allowed by CORS."));
    },
    methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    allowedHeaders: [
      "Authorization",
      "Content-Type",
      "x-tenant-id",
      "x-company-id",
      "x-company-timezone",
    ],
  })
);
app.use(compression());
app.use(express.json({ limit: "100kb" }));

app.get("/", (req, res) => {
  return res.status(200).json({
    success: true,
    message: "Camera Stream multi-tenant service is running.",
  });
});

app.use("/api/fleets", fleetRoutes);
app.use("/api/devices", cameraDeviceRoutes);
app.use(
  "/hls",
  express.static(path.join(process.cwd(), "public", "hls"), {
    dotfiles: "deny",
    index: false,
    setHeaders(res) {
      res.setHeader("X-Content-Type-Options", "nosniff");
    },
  })
);
app.use("/api/video", videoRoutes);

app.use((req, res) => {
  return res.status(404).json({
    success: false,
    message: "Route not found.",
  });
});

app.use((error, req, res, next) => {
  const statusCode = error.statusCode || error.status || 500;
  const isProduction = process.env.NODE_ENV === "production";

  console.error(error.stack || error);

  const payload = {
    success: false,
    message:
      !isProduction || statusCode < 500
        ? error.message || "Something went wrong."
        : "Something went wrong.",
  };

  if (error.vssCode !== undefined && error.vssCode !== null && error.vssCode !== "") {
    payload.vss = {
      code: Number.isNaN(Number(error.vssCode)) ? error.vssCode : Number(error.vssCode),
      message: error.message || null,
    };
  }

  return res.status(statusCode).json(payload);
});

const PORT = process.env.PORT || 5003;

const startServer = async () => {
  await connectDB();

  app.listen(PORT, () => {
    console.log(`Camera Stream service running on port ${PORT}`);
  });
};

startServer().catch((error) => {
  console.error("Failed to start Camera Stream service:", error);
  process.exit(1);
});
