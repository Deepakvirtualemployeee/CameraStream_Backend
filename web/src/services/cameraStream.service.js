const { getCameraStreamConfig } = require("../config/cameraStream");

class CameraStreamApiError extends Error {
  constructor(message, statusCode = 502, details = null) {
    super(message);
    this.name = "CameraStreamApiError";
    this.statusCode = statusCode;
    this.details = details;
  }
}

const buildUrl = (path) => {
  const { baseUrl } = getCameraStreamConfig();
  const normalizedPath = String(path || "").trim();

  if (!normalizedPath.startsWith("/")) {
    throw new Error("camera-stream path must start with '/'.");
  }

  return `${baseUrl}${normalizedPath}`;
};

const buildHeaders = (headers = {}) => {
  const finalHeaders = {
    "Content-Type": "application/json",
  };

  Object.entries(headers).forEach(([key, value]) => {
    if (value !== undefined && value !== null && String(value).trim() !== "") {
      finalHeaders[key] = String(value);
    }
  });

  return finalHeaders;
};

const request = async (method, path, { body, headers } = {}) => {
  const { timeoutMs } = getCameraStreamConfig();
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(buildUrl(path), {
      method,
      headers: buildHeaders(headers),
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: controller.signal,
    });

    const contentType = response.headers.get("content-type") || "";
    const responseBody = contentType.includes("application/json")
      ? await response.json()
      : await response.text();

    if (!response.ok || (responseBody && responseBody.success === false)) {
      throw new CameraStreamApiError(
        responseBody?.message || `camera-stream request failed with status ${response.status}.`,
        response.status || 502,
        responseBody
      );
    }

    return responseBody;
  } catch (error) {
    if (error.name === "AbortError") {
      throw new CameraStreamApiError("camera-stream request timed out.", 504);
    }

    if (error instanceof CameraStreamApiError) {
      throw error;
    }

    throw new CameraStreamApiError(
      "Unable to reach camera-stream service.",
      502,
      error.message || null
    );
  } finally {
    clearTimeout(timeout);
  }
};

const buildTenantHeaders = ({ tenantId, companyId } = {}) => ({
  "x-tenant-id": tenantId,
  "x-company-id": companyId,
});

const createFleet = async (payload, options = {}) =>
  request("POST", "/api/fleets", {
    body: payload,
    headers: buildTenantHeaders(options),
  });

const updateFleet = async (fleetGuid, payload, options = {}) => {
  if (!fleetGuid) {
    throw new Error("fleetGuid is required.");
  }

  return request("PUT", `/api/fleets/${encodeURIComponent(fleetGuid)}`, {
    body: payload,
    headers: buildTenantHeaders(options),
  });
};

const createDevice = async (payload, options = {}) =>
  request("POST", "/api/devices", {
    body: payload,
    headers: buildTenantHeaders(options),
  });

const updateDevice = async (deviceId, payload, options = {}) => {
  if (!deviceId) {
    throw new Error("deviceId is required.");
  }

  return request("PUT", `/api/devices/${encodeURIComponent(deviceId)}`, {
    body: payload,
    headers: buildTenantHeaders(options),
  });
};

const deleteDevice = async (deviceId, payload, options = {}) => {
  if (!deviceId) {
    throw new Error("deviceId is required.");
  }

  return request("DELETE", `/api/devices/${encodeURIComponent(deviceId)}`, {
    body: payload,
    headers: buildTenantHeaders(options),
  });
};

const searchVideoRecords = async (payload, options = {}) =>
  request("POST", "/api/video/records/search", {
    body: payload,
    headers: buildTenantHeaders(options),
  });

const createVideoDownloadTask = async (payload, options = {}) =>
  request("POST", "/api/video/download/tasks", {
    body: payload,
    headers: buildTenantHeaders(options),
  });

const getVideoDownloadProgress = async (payload, options = {}) =>
  request("POST", "/api/video/download/tasks/progress", {
    body: payload,
    headers: buildTenantHeaders(options),
  });

const manageVideoDownloadTask = async (payload, options = {}) =>
  request("POST", "/api/video/download/tasks/manage", {
    body: payload,
    headers: buildTenantHeaders(options),
  });

const listVideoDownloadTasks = async (payload, options = {}) =>
  request("POST", "/api/video/download/tasks/list", {
    body: payload,
    headers: buildTenantHeaders(options),
  });

module.exports = {
  CameraStreamApiError,
  requestCameraStream: request,
  createCameraStreamFleet: createFleet,
  updateCameraStreamFleet: updateFleet,
  createCameraStreamDevice: createDevice,
  updateCameraStreamDevice: updateDevice,
  deleteCameraStreamDevice: deleteDevice,
  searchCameraStreamVideoRecords: searchVideoRecords,
  createCameraStreamVideoDownloadTask: createVideoDownloadTask,
  getCameraStreamVideoDownloadProgress: getVideoDownloadProgress,
  manageCameraStreamVideoDownloadTask: manageVideoDownloadTask,
  listCameraStreamVideoDownloadTasks: listVideoDownloadTasks,
};
