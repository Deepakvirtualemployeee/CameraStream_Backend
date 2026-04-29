const DEFAULT_PAGE_NUMBER = 1;
const DEFAULT_PAGE_SIZE = 20;
const MAX_PAGE_SIZE = 200;
const VALID_DURATION_TYPES = ["minutes", "hours", "seconds"];

const createHttpError = (message, statusCode) => {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
};

const normalizeRequiredString = (value, fieldName) => {
  if (typeof value !== "string" || !value.trim()) {
    throw createHttpError(`${fieldName} is required.`, 400);
  }

  return value.trim();
};

const normalizeOptionalString = (value) => {
  if (value === undefined || value === null) {
    return undefined;
  }

  const normalized = String(value).trim();
  return normalized || undefined;
};

const normalizeDateInput = (value) => {
  if (!value) {
    throw createHttpError("startTime is required.", 400);
  }

  const parsedDate = new Date(value);

  if (Number.isNaN(parsedDate.getTime())) {
    throw createHttpError("startTime must be a valid date.", 400);
  }

  return typeof value === "string" ? value.trim() : value;
};

const normalizePositiveNumber = (value, fieldName) => {
  const parsedValue = Number(value);

  if (!Number.isFinite(parsedValue) || parsedValue <= 0) {
    throw createHttpError(`${fieldName} must be a positive number.`, 400);
  }

  return parsedValue;
};

const validateVideoDownloadFromCameraPayload = (payload = {}) => {
  const durationType = normalizeRequiredString(payload.durationType, "durationType").toLowerCase();

  if (!VALID_DURATION_TYPES.includes(durationType)) {
    throw createHttpError(
      "durationType must be one of minutes, hours, or seconds.",
      400
    );
  }

  return {
    deviceNo: normalizeRequiredString(payload.deviceNo, "deviceNo"),
    startTime: normalizeDateInput(payload.startTime),
    duration: normalizePositiveNumber(payload.duration, "duration"),
    durationType,
    channel: normalizeOptionalString(payload.channel) || "1",
  };
};

const validateVideoDownloadProgressPayload = (payload = {}) => ({
  taskId: normalizeRequiredString(payload.taskId, "taskId"),
  resWebPath: normalizeRequiredString(payload.resWebPath, "resWebPath"),
  action: normalizeOptionalString(payload.action),
});

const validateVideoListsQuery = (query = {}) => {
  const parsedPage = Number.parseInt(query.pageNum ?? query.page, 10);
  const parsedPageSize = Number.parseInt(query.pageCount ?? query.pageSize, 10);

  return {
    pageNum:
      Number.isNaN(parsedPage) || parsedPage < 1 ? DEFAULT_PAGE_NUMBER : parsedPage,
    pageCount:
      Number.isNaN(parsedPageSize) || parsedPageSize < 1
        ? DEFAULT_PAGE_SIZE
        : Math.min(parsedPageSize, MAX_PAGE_SIZE),
    taskState: normalizeOptionalString(query.taskState) || "1,2",
    taskStartTime: normalizeOptionalString(query.taskStartTime) || "",
    taskEndTime: normalizeOptionalString(query.taskEndTime) || "",
    deviceNo: normalizeOptionalString(query.deviceNo),
    username: normalizeOptionalString(query.username) || "",
    scheme: normalizeOptionalString(query.scheme) || "",
    channel: normalizeOptionalString(query.channel),
  };
};

module.exports = {
  validateVideoDownloadFromCameraPayload,
  validateVideoDownloadProgressPayload,
  validateVideoListsQuery,
};
