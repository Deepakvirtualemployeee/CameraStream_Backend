const getCameraStreamConfig = () => {
  const baseUrl = String(process.env.CAMERA_STREAM_BASE_URL || "").trim().replace(/\/+$/, "");
  const timeoutMs = Number(process.env.CAMERA_STREAM_TIMEOUT_MS || 10000);

  if (!baseUrl) {
    throw new Error("CAMERA_STREAM_BASE_URL is not configured.");
  }

  return {
    baseUrl,
    timeoutMs: Number.isFinite(timeoutMs) && timeoutMs > 0 ? timeoutMs : 10000,
  };
};

module.exports = {
  getCameraStreamConfig,
};
