const mongoose = require("mongoose");
const axiosInstance = require("../utils/axiosInstance");
const { getConfiguration } = require("../config/configuration");
const { VssIntegrationError } = require("../utils/vssAuth");
const { getValidVCamAuthToken } = require("../utils/tokenHandlers");
const { getCameraDeviceModel, getCameraDeviceStatusModel } = require("../models");

const DEVICE_SORT_FIELDS = new Set(["deviceName", "lastOnlineTime", "accessMode"]);
const DEVICE_SORT_DIRECTIONS = new Set(["asc", "desc"]);
const LIVE_STREAM_WINDOW_COUNTS = new Set([1, 4, 6, 9, 16]);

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

const normalizeOptionalValue = (value, maxLength, fieldName) => {
  const normalized = normalizeString(value);

  if (!normalized) {
    return "";
  }

  if (maxLength && normalized.length > maxLength) {
    throw createHttpError(`${fieldName} must be ${maxLength} characters or fewer.`, 400);
  }

  return normalized;
};

const normalizeCompanyId = (value) => {
  const normalized = normalizeString(value);
  return normalized || null;
};

const requireString = (value, fieldName, maxLength) => {
  const normalized = normalizeOptionalValue(value, maxLength, fieldName);

  if (!normalized) {
    throw createHttpError(`${fieldName} is required.`, 400);
  }

  return normalized;
};

const parsePositiveInteger = (value, fieldName, { allowZero = true, max = null } = {}) => {
  const normalized = normalizeString(value);

  if (!normalized) {
    return allowZero ? 0 : null;
  }

  const parsed = Number.parseInt(normalized, 10);

  if (!Number.isInteger(parsed)) {
    throw createHttpError(`${fieldName} must be an integer.`, 400);
  }

  if ((!allowZero && parsed < 1) || (allowZero && parsed < 0)) {
    throw createHttpError(
      `${fieldName} must be ${allowZero ? "greater than or equal to 0" : "greater than or equal to 1"}.`,
      400
    );
  }

  if (max !== null && parsed > max) {
    throw createHttpError(`${fieldName} must be less than or equal to ${max}.`, 400);
  }

  return parsed;
};

const parseLiveStreamInteger = (value, fieldName, defaultValue, { allowed = null, min = 0 } = {}) => {
  const normalized = normalizeString(value);
  const parsed = normalized ? Number.parseInt(normalized, 10) : defaultValue;

  if (!Number.isInteger(parsed) || parsed < min) {
    throw createHttpError(`${fieldName} must be a valid integer.`, 400);
  }

  if (allowed && !allowed.has(parsed)) {
    throw createHttpError(`${fieldName} must be one of ${Array.from(allowed).join(", ")}.`, 400);
  }

  return parsed;
};

const normalizeLiveStreamChannels = (value) => {
  const normalized = normalizeString(value || "1").replace(/,/g, "_");
  const channels = normalized.split("_").map((item) => item.trim()).filter(Boolean);

  if (
    !channels.length ||
    channels.some((channel) => !/^\d+$/.test(channel) || Number(channel) < 1)
  ) {
    throw createHttpError("channel must contain positive channel numbers, like 1 or 1_3.", 400);
  }

  return channels.join("_");
};

const parseRequiredPageNumber = (value, fieldName) => {
  const normalized = normalizeString(value);

  if (!normalized) {
    throw createHttpError(`${fieldName} is required.`, 400);
  }

  const parsed = Number.parseInt(normalized, 10);

  if (!Number.isInteger(parsed)) {
    throw createHttpError(`${fieldName} must be an integer.`, 400);
  }

  return parsed;
};

const extractVssData = (responseBody) =>
  responseBody && typeof responseBody === "object" ? responseBody.data ?? null : null;

const buildDeviceUrl = (endpoint) => {
  const baseUrl = getConfiguration().vss.baseUrl.replace(/\/+$/, "");
  const normalizedEndpoint = normalizeString(endpoint);

  if (!normalizedEndpoint) {
    throw createHttpError("VSS device endpoint is not configured.", 500);
  }

  return `${baseUrl}${normalizedEndpoint}`;
};

const postToDeviceEndpoint = async (endpoint, payload) => {
  const response = await axiosInstance.post(buildDeviceUrl(endpoint), payload);
  return response.data;
};

const buildCreatePayload = (body = {}) => {
  const deviceForm = buildLocalDeviceForm(body);
  const deviceID = requireString(body.deviceID || body.deviceId, "deviceID", 64);
  const deviceName = requireString(body.deviceName, "deviceName", 64);
  const deviceType = normalizeDeviceTypeForVss(requireString(body.deviceType, "deviceType"));
  const payload = {
    deviceID,
    deviceName,
    deviceType,
    nodeGuid: deviceForm.nodeGuid,
  };

  payload.channelName = deviceForm.channelName;
  payload.fleetId = deviceForm.fleetId;

  if (deviceForm.ioName) {
    payload.ioName = deviceForm.ioName;
  }

  if (deviceForm.chassisNo) {
    payload.chassisNo = deviceForm.chassisNo;
  }

  return payload;
};

const buildUpdatePayload = (deviceId, body = {}) => {
  const deviceForm = buildLocalDeviceForm(body, { isUpdate: true });
  const payload = {
    deviceID: requireString(deviceId || body.deviceID || body.deviceId, "deviceID", 64),
    deviceName: requireString(body.deviceName, "deviceName", 64),
    deviceType: normalizeDeviceTypeForVss(requireString(body.deviceType, "deviceType")),
  };

  payload.channelName = deviceForm.channelName;

  if (deviceForm.chassisNo) {
    payload.chassisNo = deviceForm.chassisNo;
  }

  return payload;
};

const buildDeletePayload = (deviceId) => ({
  deviceID: requireString(deviceId, "deviceID", 64),
});

const normalizeDeviceTypeForVss = (value) => {
  const normalized = normalizeString(value);

  if (!normalized) {
    return "";
  }

  if (/^Hero-/i.test(normalized)) {
    return normalized;
  }

  return `Hero-${normalized}`;
};

const normalizeChannels = (channels, audioVideoChannelQty) => {
  if (!Array.isArray(channels)) {
    return [];
  }

  const normalizedChannels = channels
    .filter((channel) => channel && (channel.key || channel.name || channel.enabled))
    .map((channel, index) => ({
      key: String(channel.key || `CH${index + 1}`)
        .trim()
        .toUpperCase(),
      name: normalizeString(channel.name),
      enabled: typeof channel.enabled === "boolean" ? channel.enabled : true,
    }));

  if (audioVideoChannelQty && normalizedChannels.length > audioVideoChannelQty) {
    throw createHttpError("channels count cannot be greater than audioVideoChannelQty.", 400);
  }

  if (normalizedChannels.some((channel) => channel.enabled && !channel.name)) {
    throw createHttpError("Each enabled channel must have a channel name.", 400);
  }

  return normalizedChannels;
};

const buildChannelName = (body = {}, channels = []) => {
  const explicitChannelName = normalizeOptionalValue(body.channelName, 256, "channelName");

  if (explicitChannelName) {
    return explicitChannelName;
  }

  return channels
    .filter((channel) => channel.enabled)
    .map((channel) => channel.name)
    .filter(Boolean)
    .join(";");
};

const buildLocalDeviceForm = (body = {}, { isUpdate = false } = {}) => {
  const audioVideoChannelQty = parsePositiveInteger(
    body.audioVideoChannelQty || "0",
    "audioVideoChannelQty",
    { allowZero: true, max: 16 }
  );
  const channels = normalizeChannels(body.channels, audioVideoChannelQty);
  const channelName = buildChannelName(body, channels);
  const fleetId = normalizeOptionalValue(body.fleetId, 255, "fleetId");

  return {
    vehicleId: normalizeOptionalValue(body.vehicleId, 255, "vehicleId") || null,
    audioVideoChannelQty,
    channels,
    channelName: channelName || null,
    fleetId: fleetId || null,
    nodeGuid: normalizeOptionalValue(body.nodeGuid, 128, "nodeGuid") || "0",
    ioName: normalizeOptionalValue(body.ioName || body.ioname, 1000, "ioName") || null,
    chassisNo:
      normalizeOptionalValue(body.chassisNo || body.vinNumber, 255, "chassisNo").toUpperCase() ||
      null,
  };
};

const parseDeviceIds = (value, fieldName = "deviceID") => {
  const normalized = requireString(value, fieldName, 512);
  const deviceIds = normalized
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);

  if (!deviceIds.length) {
    throw createHttpError(`${fieldName} is required.`, 400);
  }

  return deviceIds;
};

const buildSingleOnlineStatusPayload = (value) => ({
  deviceID: requireString(value, "deviceID", 64),
});

const buildMultipleOnlineStatusPayload = (value) => ({
  deviceID: parseDeviceIds(value).join(","),
});

const buildGpsStatusPayload = (value) => ({
  deviceID: parseDeviceIds(value).join(","),
});

const buildLiveStreamUrl = async (deviceId, query = {}) => {
  const normalizedDeviceId = requireString(deviceId, "deviceId", 64);
  const token = await getValidVCamAuthToken();
  const baseUrl = getConfiguration().vss.baseUrl.replace(/\/+$/, "");
  const liveStreamPage = normalizeString(getConfiguration().vss.endpoints.devices.liveStreamPage);

  if (!liveStreamPage) {
    throw createHttpError("VSS live stream page path is not configured.", 500);
  }

  const url = new URL(`${baseUrl}${liveStreamPage}`);

  url.searchParams.set("token", token);
  url.searchParams.set("deviceId", normalizedDeviceId);
  url.searchParams.set("chs", normalizeLiveStreamChannels(query.channel || query.chs));
  url.searchParams.set(
    "stream",
    String(parseLiveStreamInteger(query.stream, "stream", 1, { allowed: new Set([0, 1]) }))
  );
  url.searchParams.set(
    "wnum",
    String(parseLiveStreamInteger(query.wnum, "wnum", 1, { allowed: LIVE_STREAM_WINDOW_COUNTS }))
  );
  url.searchParams.set(
    "panel",
    String(parseLiveStreamInteger(query.panel, "panel", 1, { allowed: new Set([0, 1]) }))
  );
  url.searchParams.set(
    "buffer",
    String(parseLiveStreamInteger(query.buffer, "buffer", 0, { min: 0 }))
  );

  return {
    deviceId: normalizedDeviceId,
    liveStreamUrl: url.toString(),
  };
};

const buildListPayload = (query = {}) => {
  const pageNum = parseRequiredPageNumber(query.pageNum, "pageNum");
  const pageCount = parseRequiredPageNumber(query.pageCount, "pageCount");
  const payload = {
    pageNum: String(pageNum),
    pageCount: String(pageCount),
  };
  const isOnline = normalizeString(query.isOnline);
  const keyword = normalizeString(query.keyword);
  const fleetId = normalizeString(query.fleetId || query.fleetid);
  const sort = normalizeString(query.sort).toLowerCase();
  const sortField = normalizeString(query.sortField);

  if (isOnline && !["0", "1"].includes(isOnline)) {
    throw createHttpError("isOnline must be 0 or 1 when provided.", 400);
  }

  if (sort && !DEVICE_SORT_DIRECTIONS.has(sort)) {
    throw createHttpError("sort must be either asc or desc.", 400);
  }

  if (sortField && !DEVICE_SORT_FIELDS.has(sortField)) {
    throw createHttpError(
      "sortField must be one of deviceName, lastOnlineTime, or accessMode.",
      400
    );
  }

  if (isOnline) {
    payload.isOnline = isOnline;
  }

  if (keyword) {
    payload.keyword = keyword;
  }

  if (fleetId) {
    payload.fleetid = fleetId;
  }

  if (sort) {
    payload.sort = sort;
  }

  if (sortField) {
    payload.sortField = sortField;
  }

  return payload;
};

const buildLocalDeviceDocument = (tenantId, companyId, payload, currentState = {}) => ({
  tenantId,
  companyId: normalizeCompanyId(companyId),
  vehicleId: payload.vehicleId || currentState.vehicleId || null,
  deviceId: payload.deviceID,
  deviceName: payload.deviceName,
  deviceType: payload.deviceType,
  audioVideoChannelQty: payload.audioVideoChannelQty ?? currentState.audioVideoChannelQty ?? 0,
  channels: Array.isArray(payload.channels) ? payload.channels : currentState.channels || [],
  channelName: payload.channelName || currentState.channelName || null,
  fleetId: payload.fleetId || currentState.fleetId || null,
  nodeGuid: payload.nodeGuid || currentState.nodeGuid || "0",
  ioName: payload.ioName || currentState.ioName || null,
  chassisNo: payload.chassisNo || currentState.chassisNo || null,
  status: "active",
  vssSynced: true,
  syncError: null,
  lastSyncedAt: new Date(),
  isDeleted: false,
  deletedAt: null,
});

const buildStatusUpsertQuery = (tenantId, companyId, deviceId) => ({
  tenantId,
  companyId: normalizeCompanyId(companyId),
  deviceId: normalizeString(deviceId).toUpperCase(),
});

const upsertDeviceStatus = async (tenantConn, tenantId, companyId, deviceId, patch) => {
  if (!tenantConn || !tenantId) {
    return null;
  }

  const CameraDeviceStatus = getCameraDeviceStatusModel(tenantConn);

  return CameraDeviceStatus.findOneAndUpdate(
    buildStatusUpsertQuery(tenantId, companyId, deviceId),
    {
      $set: {
        tenantId,
        companyId: normalizeCompanyId(companyId),
        deviceId: normalizeString(deviceId).toUpperCase(),
        ...patch,
        vssSynced: true,
        syncError: null,
      },
    },
    {
      new: true,
      upsert: true,
      setDefaultsOnInsert: true,
    }
  ).lean();
};

const normalizeSingleOnlineStatusData = (deviceId, statusData) => ({
  deviceId: normalizeString(deviceId).toUpperCase(),
  queryTime: normalizeString(statusData?.queryTime) || null,
  accessMode:
    statusData?.accessMode === undefined || statusData?.accessMode === null
      ? null
      : Number(statusData.accessMode),
  lastOnlineTime: normalizeString(statusData?.lastOnlineTime) || null,
  lastOfflineTime: normalizeString(statusData?.lastOfflineTime) || null,
  raw: statusData || null,
});

const normalizeMultipleOnlineStatusData = (deviceIds, statusList) => {
  const normalizedDeviceIds = deviceIds.map((deviceId) => normalizeString(deviceId).toUpperCase());
  const normalizedList = Array.isArray(statusList) ? statusList : [];

  return normalizedDeviceIds.map((deviceId, index) =>
    normalizeSingleOnlineStatusData(deviceId, normalizedList[index] || {})
  );
};

const normalizeGpsStatusList = (statusList) => {
  const items = Array.isArray(statusList) ? statusList : [];

  return items.map((item) => ({
    deviceId: normalizeString(item?.deviceguid || item?.deviceno || item?.deviceID || item?.deviceId),
    raw: item,
  }));
};

const findExistingLocalDevice = async (tenantConn, tenantId, companyId, deviceId) => {
  if (!tenantConn || !tenantId) {
    return null;
  }

  const CameraDevice = getCameraDeviceModel(tenantConn);
  const query = {
    tenantId,
    deviceId,
    isDeleted: false,
  };

  const normalizedCompanyId = normalizeCompanyId(companyId);

  if (normalizedCompanyId) {
    query.companyId = normalizedCompanyId;
  } else {
    query.$or = [{ companyId: null }, { companyId: "" }, { companyId: { $exists: false } }];
  }

  return CameraDevice.findOne(query).lean();
};

const upsertLocalDevice = async (tenantConn, tenantId, companyId, payload, currentState = {}) => {
  if (!tenantConn || !tenantId) {
    return null;
  }

  const CameraDevice = getCameraDeviceModel(tenantConn);
  const document = buildLocalDeviceDocument(tenantId, companyId, payload, currentState);
  const normalizedCompanyId = normalizeCompanyId(companyId);

  if (currentState && currentState._id) {
    return CameraDevice.findByIdAndUpdate(
      currentState._id,
      {
        $set: {
          ...document,
          companyId: normalizedCompanyId,
        },
      },
      {
        new: true,
      }
    ).lean();
  }

  return CameraDevice.findOneAndUpdate(
    {
      tenantId,
      deviceId: payload.deviceID,
      companyId: normalizedCompanyId,
    },
    {
      $set: document,
    },
    {
      new: true,
      upsert: true,
      setDefaultsOnInsert: true,
    }
  ).lean();
};

const softDeleteLocalDevice = async (tenantConn, tenantId, companyId, deviceId) => {
  if (!tenantConn || !tenantId) {
    return null;
  }

  const CameraDevice = getCameraDeviceModel(tenantConn);
  const query = {
    tenantId,
    deviceId,
    isDeleted: false,
  };

  const normalizedCompanyId = normalizeCompanyId(companyId);

  if (normalizedCompanyId) {
    query.companyId = normalizedCompanyId;
  } else {
    query.$or = [{ companyId: null }, { companyId: "" }, { companyId: { $exists: false } }];
  }

  return CameraDevice.findOneAndUpdate(
    query,
    {
      $set: {
        isDeleted: true,
        deletedAt: new Date(),
        status: "inactive",
        vssSynced: true,
        syncError: null,
        lastSyncedAt: new Date(),
      },
    },
    {
      new: true,
    }
  ).lean();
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

const addDevice = async (tenantConn, tenantId, companyInfo, body = {}) => {
  requireTenantContext(tenantConn, tenantId);
  const companyId = normalizeString(body.companyId) || normalizeString(companyInfo?.companyId);
  const payload = {
    ...buildCreatePayload(body),
    ...buildLocalDeviceForm(body),
  };

  return runVssThenSync({
    actionLabel: "create device",
    pushToVss: async () =>
      postToDeviceEndpoint(getConfiguration().vss.endpoints.devices.add, payload),
    syncLocal: async () => {
      const localDevice = await upsertLocalDevice(tenantConn, tenantId, companyId, payload);

      return {
        companyId: companyId || null,
        deviceId: payload.deviceID,
        localSynced: Boolean(localDevice),
      };
    },
    buildResponse: ({ vssResponse, localState }) => ({
      ...localState,
      vssResponse,
    }),
  });
};

const updateDevice = async (tenantConn, tenantId, companyInfo, deviceId, body = {}) => {
  requireTenantContext(tenantConn, tenantId);
  const companyId = normalizeString(body.companyId) || normalizeString(companyInfo?.companyId);
  const payload = {
    ...buildUpdatePayload(deviceId, body),
    ...buildLocalDeviceForm(body, { isUpdate: true }),
  };

  return runVssThenSync({
    actionLabel: "update device",
    pushToVss: async () =>
      postToDeviceEndpoint(getConfiguration().vss.endpoints.devices.update, payload),
    syncLocal: async () => {
      const currentState = await findExistingLocalDevice(
        tenantConn,
        tenantId,
        companyId,
        payload.deviceID
      );
      const localDevice = await upsertLocalDevice(
        tenantConn,
        tenantId,
        companyId,
        payload,
        currentState || {}
      );

      return {
        companyId: companyId || null,
        deviceId: payload.deviceID,
        localSynced: Boolean(localDevice),
      };
    },
    buildResponse: ({ vssResponse, localState }) => ({
      ...localState,
      vssResponse,
    }),
  });
};

const removeDevice = async (tenantConn, tenantId, companyInfo, deviceId, body = {}) => {
  requireTenantContext(tenantConn, tenantId);
  const companyId = normalizeString(body.companyId) || normalizeString(companyInfo?.companyId);
  const payload = buildDeletePayload(deviceId || body.deviceID || body.deviceId);

  return runVssThenSync({
    actionLabel: "delete device",
    pushToVss: async () =>
      postToDeviceEndpoint(getConfiguration().vss.endpoints.devices.remove, payload),
    syncLocal: async () => {
      const localDevice = await softDeleteLocalDevice(
        tenantConn,
        tenantId,
        companyId,
        payload.deviceID
      );

      return {
        companyId: companyId || null,
        deviceId: payload.deviceID,
        localSynced: Boolean(localDevice),
      };
    },
    buildResponse: ({ vssResponse, localState }) => ({
      ...localState,
      vssResponse,
    }),
  });
};

const listDevices = async (tenantConn, tenantId, query = {}) => {
  requireTenantContext(tenantConn, tenantId);
  const payload = buildListPayload(query);
  const responseBody = await postToDeviceEndpoint(
    getConfiguration().vss.endpoints.devices.list,
    payload
  );

  return extractVssData(responseBody);
};

const getSingleDeviceOnlineStatus = async (tenantConn, tenantId, companyInfo, body = {}) => {
  requireTenantContext(tenantConn, tenantId);
  const companyId = normalizeString(body.companyId) || normalizeString(companyInfo?.companyId);
  const payload = buildSingleOnlineStatusPayload(body.deviceID || body.deviceId);

  return runVssThenSync({
    actionLabel: "fetch device online status",
    pushToVss: async () =>
      postToDeviceEndpoint(getConfiguration().vss.endpoints.devices.singleOnlineStatus, payload),
    syncLocal: async (responseBody) => {
      const statusData = normalizeSingleOnlineStatusData(payload.deviceID, extractVssData(responseBody));
      const localStatus = await upsertDeviceStatus(tenantConn, tenantId, companyId, payload.deviceID, {
        onlineStatus: statusData,
        lastOnlineStatusSyncedAt: new Date(),
      });

      return {
        companyId: companyId || null,
        deviceId: statusData.deviceId,
        localSynced: Boolean(localStatus),
        localStatus,
      };
    },
    buildResponse: ({ vssResponse, localState }) => ({
      ...localState,
      vssResponse,
    }),
  });
};

const getMultipleDevicesOnlineStatus = async (tenantConn, tenantId, companyInfo, body = {}) => {
  requireTenantContext(tenantConn, tenantId);
  const companyId = normalizeString(body.companyId) || normalizeString(companyInfo?.companyId);
  const deviceIds = parseDeviceIds(body.deviceID || body.deviceId);
  const payload = buildMultipleOnlineStatusPayload(deviceIds.join(","));

  return runVssThenSync({
    actionLabel: "fetch multiple device online statuses",
    pushToVss: async () =>
      postToDeviceEndpoint(getConfiguration().vss.endpoints.devices.multipleOnlineStatus, payload),
    syncLocal: async (responseBody) => {
      const normalizedStatuses = normalizeMultipleOnlineStatusData(deviceIds, extractVssData(responseBody));
      const localStatuses = [];

      for (const statusData of normalizedStatuses) {
        const localStatus = await upsertDeviceStatus(
          tenantConn,
          tenantId,
          companyId,
          statusData.deviceId,
          {
            onlineStatus: statusData,
            lastOnlineStatusSyncedAt: new Date(),
          }
        );
        localStatuses.push(localStatus);
      }

      return {
        companyId: companyId || null,
        deviceIds: normalizedStatuses.map((item) => item.deviceId),
        localSynced: localStatuses.length > 0,
        localStatuses,
      };
    },
    buildResponse: ({ vssResponse, localState }) => ({
      ...localState,
      vssResponse,
    }),
  });
};

const getDevicesGpsStatus = async (tenantConn, tenantId, companyInfo, body = {}) => {
  requireTenantContext(tenantConn, tenantId);
  const companyId = normalizeString(body.companyId) || normalizeString(companyInfo?.companyId);
  const deviceIds = parseDeviceIds(body.deviceID || body.deviceId);
  const payload = buildGpsStatusPayload(deviceIds.join(","));

  return runVssThenSync({
    actionLabel: "fetch device gps status",
    pushToVss: async () =>
      postToDeviceEndpoint(getConfiguration().vss.endpoints.devices.gpsStatus, payload),
    syncLocal: async (responseBody) => {
      const gpsStatusList = normalizeGpsStatusList(extractVssData(responseBody));
      const localStatuses = [];

      for (const statusData of gpsStatusList) {
        if (!statusData.deviceId) {
          continue;
        }

        const localStatus = await upsertDeviceStatus(
          tenantConn,
          tenantId,
          companyId,
          statusData.deviceId,
          {
            gpsStatus: statusData.raw,
            lastGpsStatusSyncedAt: new Date(),
          }
        );
        localStatuses.push(localStatus);
      }

      return {
        companyId: companyId || null,
        deviceIds,
        localSynced: localStatuses.length > 0,
        localStatuses,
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
    query.deviceNo = normalizeString(body.deviceNo).toUpperCase();
  }

  if (body.driverName) {
    query.driverName = normalizeString(body.driverName);
  }

  if (body.startTime && body.endTime) {
    query.resStartTime = { $gte: normalizeString(body.startTime) };
    query.resEndTime = { $lte: normalizeString(body.endTime) };
  }

  return CameraVideoDownloadTask.find(query)
    .sort({ createdAt: -1 })
    .lean();
};
module.exports = {
  addDevice,
  updateDevice,
  removeDevice,
  listDevices,
  buildLiveStreamUrl,
  getSingleDeviceOnlineStatus,
  getMultipleDevicesOnlineStatus,
  getDevicesGpsStatus,
  getLocalVideoDownloadTasks,
};
