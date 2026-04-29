const crypto = require("crypto");
const axios = require("axios");
const { getConfiguration } = require("../config/configuration");
const { readToken, writeToken, clearToken } = require("./tokenStore");

class VssIntegrationError extends Error {
  constructor(message, statusCode = 502, details = null, vssCode = null) {
    super(message);
    this.name = "VssIntegrationError";
    this.statusCode = statusCode;
    this.details = details;
    this.vssCode = vssCode;
  }
}

let loginPromise = null;

const getObjectValue = (source, paths) => {
  for (const targetPath of paths) {
    const value = targetPath.split(".").reduce((current, key) => {
      if (current === null || current === undefined) {
        return undefined;
      }

      return current[key];
    }, source);

    if (value !== undefined && value !== null && value !== "") {
      return value;
    }
  }

  return null;
};

const extractVssCode = (body) =>
  getObjectValue(body, [
    "status",
    "code",
    "statusCode",
    "resultCode",
    "result.code",
    "result.status",
    "data.status",
    "data.code",
  ]);

const extractVssMessage = (body) =>
  getObjectValue(body, [
    "message",
    "msg",
    "errorMessage",
    "errorMsg",
    "resultMessage",
    "result.message",
    "data.message",
  ]);

const getHttpStatusForVssCode = (code) => {
  switch (Number(code)) {
    case 10004:
    case 10023:
    case 10090:
      return 401;
    case 10082:
      return 429;
    case 10018:
      return 403;
    case 10006:
    case 10008:
    case 10009:
    case 10024:
      return 404;
    case 10016:
    case 10029:
    case 10058:
    case 10086:
      return 409;
    case 10005:
    case 10026:
    case 10043:
    case 10092:
    case 10095:
    case 10129:
      return 400;
    default:
      return 502;
  }
};

const buildResolvedVssMessage = (body, fallbackMessage) => {
  const explicitMessage = extractVssMessage(body);

  if (explicitMessage) {
    return explicitMessage;
  }

  return getConfiguration().vss.errorMessages[Number(extractVssCode(body))] || fallbackMessage;
};

const isSuccessfulVssCode = (code) => {
  const numericCode = Number(code);
  return Number.isNaN(numericCode) || numericCode === 0 || numericCode === 200 || numericCode === 10000;
};

const assertVssSuccess = (body, fallbackMessage) => {
  const vssCode = extractVssCode(body);

  if (!isSuccessfulVssCode(vssCode)) {
    throw new VssIntegrationError(
      buildResolvedVssMessage(body, fallbackMessage),
      getHttpStatusForVssCode(vssCode),
      body,
      vssCode
    );
  }

  return body;
};

const buildLoginPassword = () => {
  const { vss } = getConfiguration();

  if (vss.passwordMd5) {
    return vss.passwordMd5;
  }

  if (!vss.password) {
    throw new Error("VSS_PASSWORD or VSS_PASSWORD_MD5 is required for VSS integration.");
  }

  if (vss.passwordEncoding === "md5") {
    return crypto.createHash("md5").update(vss.password).digest("hex");
  }

  return vss.password;
};

const getTokenExpiryTime = (body) => {
  const expiresAt = getObjectValue(body, [
    "expiresAt",
    "expireTime",
    "data.expiresAt",
    "data.expireTime",
    "result.expiresAt",
  ]);

  if (expiresAt) {
    const timestamp = new Date(expiresAt).getTime();

    if (!Number.isNaN(timestamp)) {
      return new Date(timestamp).toISOString();
    }
  }

  const expiresInSeconds = Number(
    getObjectValue(body, ["expiresIn", "data.expiresIn", "result.expiresIn", "expireIn"])
  );
  const ttlMs =
    !Number.isNaN(expiresInSeconds) && expiresInSeconds > 0
      ? expiresInSeconds * 1000
      : getConfiguration().vss.tokenTtlMs;

  return new Date(Date.now() + ttlMs).toISOString();
};

const isTokenExpired = (tokenState) => {
  if (!tokenState?.token || !tokenState?.expiryTime) {
    return true;
  }

  const expiryTime = new Date(tokenState.expiryTime).getTime();

  if (Number.isNaN(expiryTime)) {
    return true;
  }

  return expiryTime <= Date.now();
};

const loginToVss = async () => {
  const { vss } = getConfiguration();

  let response;

  try {
    response = await axios.post(
      `${vss.baseUrl}${vss.endpoints.login}`,
      {
        username: vss.username,
        password: buildLoginPassword(),
      },
      {
        proxy: false,
        timeout: vss.timeoutMs,
        headers: {
          "Content-Type": "application/json",
        },
      }
    );
  } catch (error) {
    const responseBody = error.response?.data;
    const vssCode = extractVssCode(responseBody);

    throw new VssIntegrationError(
      buildResolvedVssMessage(responseBody, "Failed to login to VSS."),
      error.response ? getHttpStatusForVssCode(vssCode) : 502,
      responseBody || error.message,
      vssCode
    );
  }

  let responseBody;

  responseBody = assertVssSuccess(response.data, "Failed to login to VSS.");
  const token = getObjectValue(responseBody, [
    "token",
    "data.token",
    "result.token",
    "data.data.token",
  ]);

  if (!token) {
    throw new VssIntegrationError("VSS login succeeded but no token was returned.", 502, responseBody);
  }

  const tokenState = {
    token: String(token),
    expiryTime: getTokenExpiryTime(responseBody),
  };

  await writeToken(tokenState);
  return tokenState.token;
};

const getValidVssToken = async () => {
  const tokenState = await readToken();

  if (!isTokenExpired(tokenState)) {
    return tokenState.token;
  }

  if (!loginPromise) {
    loginPromise = loginToVss().finally(() => {
      loginPromise = null;
    });
  }

  return loginPromise;
};

module.exports = {
  VssIntegrationError,
  extractVssCode,
  extractVssMessage,
  buildResolvedVssMessage,
  assertVssSuccess,
  getValidVssToken,
  getStoredVssTokenState: readToken,
  refreshVssToken: getValidVssToken,
  clearVssToken: clearToken,
};
