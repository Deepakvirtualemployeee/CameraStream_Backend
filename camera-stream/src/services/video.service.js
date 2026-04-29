const axiosInstance = require("../utils/axiosInstance");
const { getConfiguration } = require("../config/configuration");
const { VssIntegrationError } = require("../utils/vssAuth");
const {
  buildMp4Url,
  getHlsUrl,
  convertMp4UrlToHls,
  sanitizeVideoId,
} = require("./hls.service");
const {
  convertCompanyTimeToUtc,
  formatUtcDateTime,
} = require("../utils/timezone");
const {
  getCameraRecordSearchModel,
  getCameraVideoDownloadTaskModel,
} = require("../models");

const RECORD_FILE_TYPES = new Set([1, 2, 3, 4]);
const RECORD_LOCATIONS = new Set([1, 3, 4, 5]);
const WEB_DOWNLOAD_FORMATS = new Set(["mp4", "csv"]);
const WEB_DOWNLOAD_ACTIONS = new Set([-1, 0, 1]);
const TASK_LIST_STATES = new Set([-10, -9, -8, -7, -1, 0, 1, 2, 1024]);
const DATE_TIME_FORMAT = /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/;
const DATE_ONLY_FORMAT = /^\d{4}-\d{2}-\d{2}$/;

const createHttpError = (message, statusCode) => {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
};

const requireTenantContext = (tenantConn, tenantId) => {
  if (!tenantConn || !tenantId) {
    throw createHttpError("x-tenant-id header is required.", 400);
  }
};

const normalizeString = (value) => {
  if (value === undefined || value === null) {
    return "";
  }

  return String(value).trim();
};

const normalizeCompanyId = (value) => {
  const normalized = normalizeString(value);
  return normalized || null;
};

const requireString = (value, fieldName, maxLength) => {
  const normalized = normalizeString(value);

  if (!normalized) {
    throw createHttpError(`${fieldName} is required.`, 400);
  }

  if (maxLength && normalized.length > maxLength) {
    throw createHttpError(`${fieldName} must be ${maxLength} characters or fewer.`, 400);
  }

  return normalized;
};

const requirePresentString = (value, fieldName, maxLength) => {
  if (value === undefined || value === null) {
    throw createHttpError(`${fieldName} is required.`, 400);
  }

  const normalized = String(value).trim();

  if (maxLength && normalized.length > maxLength) {
    throw createHttpError(`${fieldName} must be ${maxLength} characters or fewer.`, 400);
  }

  return normalized;
};

const parseInteger = (value, fieldName) => {
  const normalized = requireString(value, fieldName, 64);
  const parsed = Number.parseInt(normalized, 10);

  if (!Number.isInteger(parsed)) {
    throw createHttpError(`${fieldName} must be an integer.`, 400);
  }

  return parsed;
};

const validateDateTime = (value, fieldName) => {
  const normalized = requireString(value, fieldName, 19);
  const isDateOnly = DATE_ONLY_FORMAT.test(normalized);
  const isDateTime = DATE_TIME_FORMAT.test(normalized);

  if (!isDateOnly && !isDateTime) {
    throw createHttpError(
      `${fieldName} must be in YYYY-MM-DD or YYYY-MM-DD HH:mm:ss format.`,
      400
    );
  }

  return normalized;
};

const toComparableDate = (value, fieldName) => {
  const normalized = validateDateTime(value, fieldName);
  const comparable = DATE_ONLY_FORMAT.test(normalized)
    ? `${normalized} 00:00:00`
    : normalized;
  const parsed = new Date(comparable.replace(" ", "T"));

  if (Number.isNaN(parsed.getTime())) {
    throw createHttpError(`${fieldName} is not a valid date/time.`, 400);
  }

  return {
    raw: normalized,
    date: parsed,
  };
};

const validateDateRange = (startValue, endValue, startField, endField) => {
  const start = toComparableDate(startValue, startField);
  const end = toComparableDate(endValue, endField);

  if (start.date.getTime() > end.date.getTime()) {
    throw createHttpError(`${startField} must be earlier than or equal to ${endField}.`, 400);
  }

  return {
    start: start.raw,
    end: end.raw,
  };
};

const validateScheme = (value) => {
  const normalized = normalizeString(value).toLowerCase();

  if (!normalized) {
    return "";
  }

  if (!["http", "https"].includes(normalized)) {
    throw createHttpError("scheme must be either http or https.", 400);
  }

  return normalized;
};

const validateOptionalBinaryFlag = (value, fieldName) => {
  const normalized = normalizeString(value);

  if (!normalized) {
    return null;
  }

  const parsed = Number.parseInt(normalized, 10);

  if (![0, 1].includes(parsed)) {
    throw createHttpError(`${fieldName} must be 0 or 1 when provided.`, 400);
  }

  return parsed;
};

const validateChannelList = (value, fieldName = "channelList") => {
  const normalized = requireString(value, fieldName, 32);
  const items = normalized.split(";").map((item) => item.trim());

  if (!items.length || items.some((item) => !/^\d+$/.test(item) || Number(item) < 1)) {
    throw createHttpError(
      `${fieldName} must be semicolon-separated positive channel numbers like 1;2;3.`,
      400
    );
  }

  return items.join(";");
};

const buildVideoUrl = (endpoint) => {
  const baseUrl = getConfiguration().vss.baseUrl.replace(/\/+$/, "");
  const normalizedEndpoint = normalizeString(endpoint);

  if (!normalizedEndpoint) {
    throw createHttpError("VSS video endpoint is not configured.", 500);
  }

  return `${baseUrl}${normalizedEndpoint}`;
};

const postToVideoEndpoint = async (endpoint, payload) => {
  const response = await axiosInstance.post(buildVideoUrl(endpoint), payload);
  return response.data;
};

const extractVssData = (responseBody) =>
  responseBody && typeof responseBody === "object" ? responseBody.data ?? null : null;

const getResponseItems = (responseBody) => {
  const data = extractVssData(responseBody);

  if (Array.isArray(data)) {
    return data;
  }

  if (Array.isArray(data?.dataList)) {
    return data.dataList;
  }

  if (Array.isArray(data?.list)) {
    return data.list;
  }

  if (Array.isArray(responseBody?.dataList)) {
    return responseBody.dataList;
  }

  return data && typeof data === "object" ? [data] : [];
};

const findDeviceStatusItem = (responseBody, deviceNo) => {
  const normalizedDeviceNo = normalizeString(deviceNo).toUpperCase();
  const items = getResponseItems(responseBody);

  return (
    items.find((item) => {
      const itemDeviceNo = normalizeString(
        item?.deviceNo || item?.deviceNO || item?.deviceID || item?.deviceId || item?.deviceno
      ).toUpperCase();

      return itemDeviceNo === normalizedDeviceNo;
    }) ||
    items[0] ||
    null
  );
};

const extractAccessMode = (statusItem) => {
  const rawAccessMode =
    statusItem?.accessMode ??
    statusItem?.accessmode ??
    statusItem?.onlineStatus ??
    statusItem?.isOnline;

  if (rawAccessMode === true) {
    return 1;
  }

  if (rawAccessMode === false || rawAccessMode === "") {
    return 0;
  }

  const accessMode = Number(rawAccessMode);
  return Number.isFinite(accessMode) ? accessMode : null;
};

const assertDeviceOnline = async (deviceNo) => {
  const responseBody = await postToVideoEndpoint(
    getConfiguration().vss.endpoints.devices.singleOnlineStatus,
    {
      deviceNo,
      deviceID: deviceNo,
    }
  );
  const statusItem = findDeviceStatusItem(responseBody, deviceNo);
  const accessMode = extractAccessMode(statusItem);

  if (accessMode === null) {
    throw new VssIntegrationError(
      "Unable to resolve device online status from VSS.",
      502,
      responseBody
    );
  }

  if (accessMode < 1) {
    throw createHttpError("Device is offline. Video download task requires an online device.", 400);
  }

  return {
    accessMode,
    status: statusItem,
  };
};

const toUtcDateTimeString = (value, timeZone, fieldName) => {
  validateDateTime(value, fieldName);
  return formatUtcDateTime(convertCompanyTimeToUtc(value, timeZone));
};

const runVssThenSync = async ({ actionLabel, pushToVss, syncLocal, buildResponse }) => {
  let vssResponse;

  try {
    vssResponse = await pushToVss();
  } catch (error) {
    console.error(`${actionLabel} VSS step failed:`, error.message);

    if (error instanceof VssIntegrationError || error.statusCode) {
      throw error;
    }

    throw new VssIntegrationError(`Failed to ${actionLabel} in VSS.`, 502, error.message);
  }

  const localState = await syncLocal(vssResponse);

  return typeof buildResponse === "function"
    ? buildResponse({ vssResponse, localState })
    : { vssResponse, localState };
};

const buildRecordSearchPayload = (body = {}) => {
  const range = validateDateRange(body.startTime, body.endTime, "startTime", "endTime");
  const payload = {
    deviceID: requireString(body.deviceID || body.deviceId, "deviceID", 64),
    startTime: range.start,
    endTime: range.end,
    channelList: validateChannelList(body.channelList),
    fileType: parseInteger(body.fileType, "fileType"),
    location: parseInteger(body.location, "location"),
  };
  const scheme = validateScheme(body.scheme);
  const stream = validateOptionalBinaryFlag(body.stream, "stream");

  if (!RECORD_FILE_TYPES.has(payload.fileType)) {
    throw createHttpError("fileType must be one of 1, 2, 3, or 4.", 400);
  }

  if (!RECORD_LOCATIONS.has(payload.location)) {
    throw createHttpError("location must be one of 1, 3, 4, or 5.", 400);
  }

  if (scheme) {
    payload.scheme = scheme;
  }

  if (stream !== null) {
    payload.stream = stream;
  }

  return payload;
};

const buildAddDownloadTaskPayload = (body = {}, companyInfo = {}) => {
  const range = validateDateRange(
    body.resStartTime,
    body.resEndTime,
    "resStartTime",
    "resEndTime"
  );
  const timeZone = normalizeString(body.timeZone || companyInfo.timeZone) || "UTC";
  const payload = {
    username: normalizeString(body.username),
    deviceNo: requirePresentString(body.deviceNo, "deviceNo", 64),
    channel: parseInteger(body.channel, "channel"),
    resStartTime: toUtcDateTimeString(range.start, timeZone, "resStartTime"),
    resEndTime: toUtcDateTimeString(range.end, timeZone, "resEndTime"),
    resDeviceFileName: normalizeString(body.resDeviceFileName || body.resDeviceFilename),
    fileFormat: requireString(body.fileFormat, "fileFormat", 16).toLowerCase(),
  };
  const mediaType = normalizeString(body.mediaType).toLowerCase();
  const retryCount = normalizeString(body.retryCount);
  const stream = validateOptionalBinaryFlag(body.stream, "stream");
  const scheme = validateScheme(body.scheme);
  const lang = normalizeString(body.lang);

  if (payload.channel < 1) {
    throw createHttpError("channel must be greater than or equal to 1.", 400);
  }

  if (!WEB_DOWNLOAD_FORMATS.has(payload.fileFormat)) {
    throw createHttpError("fileFormat currently supports only mp4 or csv.", 400);
  }

  if (mediaType) {
    if (mediaType !== "gps") {
      throw createHttpError("mediaType currently supports only gps when provided.", 400);
    }
    payload.mediaType = mediaType;
  }

  if (retryCount) {
    payload.retryCount = parseInteger(retryCount, "retryCount");
    if (payload.retryCount < 0) {
      throw createHttpError("retryCount must be greater than or equal to 0.", 400);
    }
  }

  if (stream !== null) {
    payload.stream = stream;
  }

  if (scheme) {
    payload.scheme = scheme;
  }

  if (lang) {
    payload.lang = lang;
  }

  if (payload.fileFormat === "csv" && payload.mediaType && payload.mediaType !== "gps") {
    throw createHttpError("csv download is only supported for gps mediaType.", 400);
  }

  return payload;
};

const buildProgressPayload = (body = {}) => ({
  taskId: requireString(body.taskId, "taskId", 128),
  resWebPath: requireString(body.resWebPath, "resWebPath", 256),
});

const buildTaskManagementPayload = (body = {}) => {
  const payload = {
    username: requireString(body.username, "username", 32),
    taskId: requireString(body.taskId, "taskId", 128),
    action: parseInteger(body.action, "action"),
    resWebPath: requireString(body.resWebPath, "resWebPath", 256),
  };

  if (!WEB_DOWNLOAD_ACTIONS.has(payload.action)) {
    throw createHttpError("action must be -1, 0, or 1.", 400);
  }

  return payload;
};

const buildTaskListPayload = (body = {}) => {
  const range = validateDateRange(
    body.taskStartTime,
    body.taskEndTime,
    "taskStartTime",
    "taskEndTime"
  );
  const payload = {
    pageNum: parseInteger(body.pageNum, "pageNum"),
    pageCount: parseInteger(body.pageCount, "pageCount"),
    taskStartTime: range.start,
    taskEndTime: range.end,
    deviceNo: requirePresentString(body.deviceNo, "deviceNo", 64),
    username: requirePresentString(body.username, "username", 32),
  };
  const taskStateRaw = normalizeString(body.taskState);
  const scheme = validateScheme(body.scheme);

  if (payload.pageNum !== -1 && payload.pageNum < 1) {
    throw createHttpError("pageNum must be -1 or greater than or equal to 1.", 400);
  }

  if (payload.pageCount !== -1 && payload.pageCount < 1) {
    throw createHttpError("pageCount must be -1 or greater than or equal to 1.", 400);
  }

  if (taskStateRaw) {
    const taskState = parseInteger(taskStateRaw, "taskState");

    if (!TASK_LIST_STATES.has(taskState)) {
      throw createHttpError(
        "taskState must be one of -10, -9, -8, -7, -1, 0, 1, 2, or 1024.",
        400
      );
    }

    payload.taskState = taskState;
  }

  if (scheme) {
    payload.scheme = scheme;
  }

  return payload;
};

const persistRecordSearch = async (tenantConn, tenantId, companyId, payload, files) => {
  const CameraRecordSearch = getCameraRecordSearchModel(tenantConn);
  const record = await CameraRecordSearch.create({
    tenantId,
    companyId: normalizeCompanyId(companyId),
    deviceId: payload.deviceID,
    startTime: payload.startTime,
    endTime: payload.endTime,
    channelList: payload.channelList,
    fileType: payload.fileType,
    location: payload.location,
    scheme: payload.scheme || null,
    stream: payload.stream ?? null,
    files,
    vssSynced: true,
    syncError: null,
    lastSyncedAt: new Date(),
  });

  return record.toObject();
};

const upsertVideoTask = async (tenantConn, tenantId, companyId, taskId, patch) => {
  const CameraVideoDownloadTask = getCameraVideoDownloadTaskModel(tenantConn);

  return CameraVideoDownloadTask.findOneAndUpdate(
    {
      tenantId,
      companyId: normalizeCompanyId(companyId),
      taskId,
    },
    {
      $set: {
        tenantId,
        companyId: normalizeCompanyId(companyId),
        taskId,
        ...patch,
        vssSynced: true,
        syncError: null,
        lastSyncedAt: new Date(),
      },
    },
    {
      new: true,
      upsert: true,
      setDefaultsOnInsert: true,
    }
  ).lean();
};

const searchRecords = async (tenantConn, tenantId, companyInfo, body = {}) => {
  requireTenantContext(tenantConn, tenantId);
  const companyId = normalizeString(body.companyId) || normalizeString(companyInfo?.companyId);
  const payload = buildRecordSearchPayload(body);

  return runVssThenSync({
    actionLabel: "search records",
    pushToVss: async () => {
      try {
        return await postToVideoEndpoint(getConfiguration().vss.endpoints.video.recordSearch, payload);
      } catch (error) {
        error.message = `Record search failed in VSS: ${error.message}`;
        throw error;
      }
    },
    syncLocal: async (responseBody) => {
      const files = extractVssData(responseBody)?.files || [];
      const localRecordSearch = await persistRecordSearch(
        tenantConn,
        tenantId,
        companyId,
        payload,
        files
      );

      return {
        companyId: companyId || null,
        deviceId: payload.deviceID,
        localRecordSearch,
      };
    },
    buildResponse: ({ vssResponse, localState }) => ({
      ...localState,
      vssResponse,
    }),
  });
};

const createVideoDownloadTask = async (
  tenantConn,
  tenantId,
  companyInfo,
  body = {},
  req = null
) => {
  requireTenantContext(tenantConn, tenantId);

  const companyId = normalizeString(body.companyId) || normalizeString(companyInfo?.companyId);
  const driverName = normalizeString(body.driverName);
  const payload = buildAddDownloadTaskPayload(body, companyInfo);

  return runVssThenSync({
    actionLabel: "create video download task",

    pushToVss: async () => {
      await assertDeviceOnline(payload.deviceNo);
      return postToVideoEndpoint(getConfiguration().vss.endpoints.video.addDownloadTask, payload);
    },

    syncLocal: async (responseBody) => {
      const task = extractVssData(responseBody) || {};

      const videoId = sanitizeVideoId(task.taskId || `${payload.deviceNo}_ch${payload.channel}`);
      const mp4Url = buildMp4Url(task.fileServerHost, task.resWebPath);

      let hlsUrl = null;

      if (req && mp4Url && payload.fileFormat === "mp4") {
        await convertMp4UrlToHls(mp4Url, videoId);
        hlsUrl = getHlsUrl(req, videoId);
      }

      const localTask = await upsertVideoTask(tenantConn, tenantId, companyId, task.taskId, {
        username: payload.username || null,
        driverName: driverName || null,

        deviceNo: payload.deviceNo || null,
        channel: payload.channel,
        resStartTime: payload.resStartTime,
        resEndTime: payload.resEndTime,
        resDeviceFileName: payload.resDeviceFileName || null,
        fileFormat: payload.fileFormat,
        mediaType: payload.mediaType || null,
        retryCount: payload.retryCount ?? null,
        stream: payload.stream ?? null,

        fileServerHost: task.fileServerHost || null,
        resWebPath: task.resWebPath || null,

        mp4Url: mp4Url || null,
        hlsUrl: hlsUrl || null,

        repeat: task.repeat ?? null,
        taskCreateTime: task.taskCreateTime || null,
        isDeleted: false,
        deletedAt: null,
      });

      return {
        companyId: companyId || null,
        taskId: task.taskId || null,
        driverName: driverName || null,
        mp4Url,
        hlsUrl,
        localTask,
      };
    },

    buildResponse: ({ vssResponse, localState }) => ({
      ...localState,
      vssResponse,
    }),
  });
};

const getVideoDownloadProgress = async (tenantConn, tenantId, companyInfo, body = {}) => {
  requireTenantContext(tenantConn, tenantId);
  const companyId = normalizeString(body.companyId) || normalizeString(companyInfo?.companyId);
  const payload = buildProgressPayload(body);

  return runVssThenSync({
    actionLabel: "fetch video download progress",
    pushToVss: async () =>
      postToVideoEndpoint(getConfiguration().vss.endpoints.video.downloadProgress, payload),
    syncLocal: async (responseBody) => {
      const progressData = extractVssData(responseBody) || {};
      const localTask = await upsertVideoTask(tenantConn, tenantId, companyId, payload.taskId, {
        resWebPath: payload.resWebPath,
        downState: progressData.downState ?? null,
        progress:
          progressData.progress === undefined || progressData.progress === null
            ? null
            : Number(progressData.progress),
      });

      return {
        companyId: companyId || null,
        taskId: payload.taskId,
        localTask,
      };
    },
    buildResponse: ({ vssResponse, localState }) => ({
      ...localState,
      vssResponse,
    }),
  });
};

const manageVideoDownloadTask = async (tenantConn, tenantId, companyInfo, body = {}) => {
  requireTenantContext(tenantConn, tenantId);
  const companyId = normalizeString(body.companyId) || normalizeString(companyInfo?.companyId);
  const payload = buildTaskManagementPayload(body);

  return runVssThenSync({
    actionLabel: "manage video download task",
    pushToVss: async () =>
      postToVideoEndpoint(getConfiguration().vss.endpoints.video.taskManagement, payload),
    syncLocal: async (responseBody) => {
      const localTask = await upsertVideoTask(tenantConn, tenantId, companyId, payload.taskId, {
        username: payload.username,
        resWebPath: payload.resWebPath,
        lastManagementAction: payload.action,
        isDeleted: payload.action === -1,
        deletedAt: payload.action === -1 ? new Date() : null,
      });

      return {
        companyId: companyId || null,
        taskId: payload.taskId,
        localTask,
      };
    },
    buildResponse: ({ vssResponse, localState }) => ({
      ...localState,
      vssResponse,
    }),
  });
};

const listVideoDownloadTasks = async (tenantConn, tenantId, companyInfo, body = {}) => {
  requireTenantContext(tenantConn, tenantId);
  const companyId = normalizeString(body.companyId) || normalizeString(companyInfo?.companyId);
  const payload = buildTaskListPayload(body);

  return runVssThenSync({
    actionLabel: "list video download tasks",
    pushToVss: async () =>
      postToVideoEndpoint(getConfiguration().vss.endpoints.video.taskList, payload),
    syncLocal: async (responseBody) => {
      const taskListData = extractVssData(responseBody) || {};
      const items = Array.isArray(taskListData.dataList) ? taskListData.dataList : [];
      const localTasks = [];

      for (const item of items) {
        const localTask = await upsertVideoTask(
          tenantConn,
          tenantId,
          companyId,
          normalizeString(item.guid),
          {
            username: payload.username || null,
            deviceNo: item.deviceNo || payload.deviceNo || null,
            channel:
              item.channel === undefined || item.channel === null ? null : Number(item.channel),
            resStartTime: item.resSTime || null,
            resEndTime: item.resETime || null,
            resDeviceFileName: item.resDeviceFilePath || null,
            resWebPath: item.resWebPath || null,
            downUrl: item.downUrl || null,
            taskCreateTime: item.createTime || null,
            taskState:
              item.taskState === undefined || item.taskState === null
                ? null
                : Number(item.taskState),
            isDeleted: false,
            deletedAt: null,
          }
        );
        localTasks.push(localTask);
      }

      return {
        companyId: companyId || null,
        totalCount: taskListData.totalCount ?? 0,
        localTasks,
      };
    },
    buildResponse: ({ vssResponse, localState }) => ({
      ...localState,
      vssResponse,
    }),
  });
};
const getLocalVideoDownloadTasks = async (tenantConn, tenantId, companyInfo, body = {}) => {
  requireTenantContext(tenantConn, tenantId);

  const companyId = normalizeString(body.companyId) || normalizeString(companyInfo?.companyId);

  const CameraVideoDownloadTask = getCameraVideoDownloadTaskModel(tenantConn);

  const query = {
    tenantId,
    companyId: normalizeCompanyId(companyId),
    isDeleted: false,
  };

  if (body.deviceNo) {
    query.deviceNo = normalizeString(body.deviceNo);
  }

  if (body.driverName) {
    query.driverName = normalizeString(body.driverName);
  }

  if (body.startTime && body.endTime) {
    query.resStartTime = { $gte: body.startTime };
    query.resEndTime = { $lte: body.endTime };
  }

return CameraVideoDownloadTask.find(query)
  .select("_id taskId mp4Url hlsUrl companyId createdAt channel resStartTime resEndTime")
  .sort({ createdAt: -1 })
  .lean();
};

module.exports = {
  searchRecords,
  createVideoDownloadTask,
  getVideoDownloadProgress,
  manageVideoDownloadTask,
  listVideoDownloadTasks,
  getLocalVideoDownloadTasks
};
