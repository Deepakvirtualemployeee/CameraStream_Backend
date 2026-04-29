const normalizeBaseUrl = (value) => String(value || "").trim().replace(/\/+$/, "");

const getRequiredEnv = (name) => {
  const value = String(process.env[name] || "").trim();

  if (!value) {
    throw new Error(`${name} is required for camera-stream integration.`);
  }

  return value;
};

const getCameraStreamConfig = () => ({
  baseUrl: normalizeBaseUrl(getRequiredEnv("CAMERA_STREAM_BASE_URL")),
  timeoutMs: Number.parseInt(process.env.CAMERA_STREAM_TIMEOUT_MS, 10) || 10000,
});

module.exports = {
  getCameraStreamConfig,
};
