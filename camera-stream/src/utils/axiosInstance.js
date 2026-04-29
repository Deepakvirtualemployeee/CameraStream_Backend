const axios = require("axios");
const { getConfiguration } = require("../config/configuration");
const {
  VssIntegrationError,
  extractVssCode,
  buildResolvedVssMessage,
  assertVssSuccess,
  clearVssToken,
} = require("./vssAuth");
const { getValidVCamAuthToken } = require("./tokenHandlers");

const axiosInstance = axios.create({
  proxy: false,
  headers: {
    "Content-Type": "application/json",
  },
});

const buildNoResponseMessage = (details) => {
  if (details.code === "ECONNABORTED" || details.code === "ETIMEDOUT") {
    return `VSS request timed out after ${details.timeout || "unknown"}ms.`;
  }

  if (details.code === "ECONNREFUSED") {
    return "VSS server refused the connection.";
  }

  if (details.code === "ECONNRESET") {
    return "VSS server closed the connection unexpectedly.";
  }

  if (details.code === "EHOSTUNREACH" || details.code === "ENETUNREACH") {
    return "VSS server is unreachable from this backend.";
  }

  if (details.message) {
    return `Unable to reach VSS server${details.code ? ` (${details.code})` : ""}: ${details.message}`;
  }

  return `Unable to reach VSS server${details.code ? ` (${details.code})` : ""}.`;
};

const redactUrl = (value) => {
  if (!value) {
    return null;
  }

  try {
    const url = new URL(String(value));
    if (url.searchParams.has("token")) {
      url.searchParams.set("token", "[REDACTED]");
    }
    return url.toString();
  } catch (error) {
    return String(value).replace(/token=[^&]*/i, "token=[REDACTED]");
  }
};

const attachToken = (config, token) => {
  if (config.skipVssAuth) {
    return config;
  }

  if (config.url && String(config.url).includes("token=")) {
    config.url = String(config.url).replace(/token=[^&]*/i, `token=${encodeURIComponent(token)}`);
    return config;
  }

  if (config.data && typeof config.data.append === "function") {
    config.data.set ? config.data.set("token", token) : config.data.append("token", token);
    return config;
  }

  if (!config.data || typeof config.data !== "object") {
    config.data = {};
  }

  config.data.token = token;
  return config;
};

const isSessionExpiredError = (error) => {
  const vssCode = Number(error?.vssCode);
  const message = String(error?.message || "").toLowerCase();

  return (
    [10004, 10023, 10090].includes(vssCode) ||
    message.includes("session expired") ||
    message.includes("please log in again") ||
    message.includes("not logged in") ||
    message.includes("access token error")
  );
};

axiosInstance.interceptors.request.use(async (config) => {
  config.timeout = config.timeout || getConfiguration().vss.timeoutMs;

  if (config.skipVssAuth) {
    return config;
  }

  const token = await getValidVCamAuthToken();
  return attachToken(config, token);
});

axiosInstance.interceptors.response.use(
  async (response) => {
    try {
      assertVssSuccess(response.data, "VSS request failed.");
      return response;
    } catch (error) {
      const originalRequest = response.config || {};

      if (!originalRequest._retry && isSessionExpiredError(error)) {
        originalRequest._retry = true;
        await clearVssToken();
        const token = await getValidVCamAuthToken();
        return axiosInstance.request(attachToken(originalRequest, token));
      }

      throw error;
    }
  },
  async (error) => {
    if (!error.response) {
      const details = {
        code: error.code || null,
        message: error.message || null,
        method: error.config?.method || null,
        url: redactUrl(error.config?.url),
        timeout: error.config?.timeout || null,
      };

      console.error("VSS request did not receive a response:", details);

      throw new VssIntegrationError(
        buildNoResponseMessage(details),
        502,
        details
      );
    }

    const responseBody = error.response.data;
    const integrationError = new VssIntegrationError(
      buildResolvedVssMessage(
        responseBody,
        `VSS request failed with status ${error.response.status}.`
      ),
      error.response.status,
      responseBody,
      extractVssCode(responseBody)
    );

    const originalRequest = error.config || {};

    if (!originalRequest._retry && isSessionExpiredError(integrationError)) {
      originalRequest._retry = true;
      await clearVssToken();
      const token = await getValidVCamAuthToken();
      return axiosInstance.request(attachToken(originalRequest, token));
    }

    throw integrationError;
  }
);

module.exports = axiosInstance;
