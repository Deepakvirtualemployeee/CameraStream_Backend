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

const requestCameraStream = async (method, path, { body, headers } = {}) => {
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

const searchCameraStreamVideoRecords = async (payload, options = {}) =>
  requestCameraStream("POST", "/api/video/records/search", {
    body: payload,
    headers: {
      "x-tenant-id": options.tenantId,
    },
  });

const createCameraStreamVideoDownloadTask = async (payload, options = {}) =>
  requestCameraStream("POST", "/api/video/download/tasks", {
    body: payload,
    headers: {
      "x-tenant-id": options.tenantId,
    },
  });

const listCameraStreamDevices = async (query = {}, options = {}) => {
  const params = new URLSearchParams();

  Object.entries(query).forEach(([key, value]) => {
    if (value !== undefined && value !== null && String(value).trim() !== "") {
      params.set(key, String(value));
    }
  });

  const queryString = params.toString();
  const path = queryString ? `/api/devices?${queryString}` : "/api/devices";

  return requestCameraStream("GET", path, {
    headers: {
      "x-tenant-id": options.tenantId,
      "x-company-id": options.companyId,
    },
  });
};

const getCameraStreamLiveStreamUrl = async (deviceId, query = {}, options = {}) => {
  const params = new URLSearchParams();

  Object.entries(query).forEach(([key, value]) => {
    if (value !== undefined && value !== null && String(value).trim() !== "") {
      params.set(key, String(value));
    }
  });

  const queryString = params.toString();
  const encodedDeviceId = encodeURIComponent(String(deviceId || "").trim());
  const path = queryString
    ? `/api/devices/live-stream/${encodedDeviceId}?${queryString}`
    : `/api/devices/live-stream/${encodedDeviceId}`;

  return requestCameraStream("GET", path, {
    headers: {
      "x-tenant-id": options.tenantId,
      "x-company-id": options.companyId,
    },
  });
};

const getDriverVideoDownloadTasks = async ({
  companyId,
  driverName,
  deviceNo,
  startTime,
  endTime,
}) => {
  const filter = {
    companyId,
    isDeleted: false,
  };

  if (driverName) {
    filter.driverName = driverName;
  }

  if (deviceNo) {
    filter.deviceNo = deviceNo;
  }

  if (startTime && endTime) {
    filter.resStartTime = { $gte: startTime };
    filter.resEndTime = { $lte: endTime };
  }

  const items = await CameraVideoDownloadTask.find(filter)
    .sort({ createdAt: -1 })
    .lean();

  return items;
};

const getCameraStreamLocalVideoTasks = async (payload, options = {}) =>
  requestCameraStream("POST", "/api/video/local-tasks", {
    body: payload,
    headers: {
      "x-tenant-id": options.tenantId,
    },
  });
module.exports = {
  CameraStreamApiError,
  searchCameraStreamVideoRecords,
  createCameraStreamVideoDownloadTask,
  listCameraStreamDevices,
  getCameraStreamLiveStreamUrl,
   getDriverVideoDownloadTasks,
   getCameraStreamLocalVideoTasks
};
