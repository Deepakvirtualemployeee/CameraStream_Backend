const VSS_ERROR_MESSAGES = {
  10000: "Operation successful",
  10001: "Account or password error",
  10004: "Not logged in",
  10005: "Please fill in the mandatory parameter",
  10006: "Device not exist",
  10007: "Operation failed",
  10008: "Vehicle not exist",
  10009: "Fleet not exist",
  10016: "Account already existed",
  10018: "No authority",
  10023: "Access token error",
  10024: "Record not exist",
  10026: "Illegal parameter",
  10029: "Device already exist",
  10043: "Device is offline",
  10058: "Fleet name already exists",
  10082: "Login too frequently",
  10086: "Fleet name already exists",
  10090: "Logged out",
  10092: "Parent fleet cannot be the fleet itself",
  10095: "This fleet still has sub-fleets",
  10129: "Requests too frequent.",
};

const getRequiredEnv = (name) => {
  const value = String(process.env[name] || "").trim();

  if (!value) {
    throw new Error(`${name} is required for VSS integration.`);
  }

  return value;
};

const getConfiguration = () => ({
  
  vss: {
    baseUrl: String(getRequiredEnv("VSS_BASE_URL")).replace(/\/+$/, ""),
    username: getRequiredEnv("VSS_USERNAME"),
    password: String(process.env.VSS_PASSWORD || "").trim(),
    passwordMd5: String(process.env.VSS_PASSWORD_MD5 || "").trim(),
    passwordEncoding: String(process.env.VSS_PASSWORD_ENCODING || "md5").trim().toLowerCase(),
    timeoutMs: Number.parseInt(process.env.VSS_TIMEOUT_MS, 10) || 30000,
    tokenTtlMs: Number.parseInt(process.env.VSS_TOKEN_TTL_MS, 10) || 30 * 60 * 1000,
    tokenTenantId: String(
      process.env.VSS_TOKEN_TENANT_ID ||
        process.env.VSS_TENANT_ID ||
        process.env.TENANT_ID ||
        ""
    ).trim(),
    podName: String(process.env.POD_NAME || "").trim(),
    endpoints: {
      login: "/vss/user/apiLogin.action",
      fleets: {
        list: ["/fleet/findAll.action", "/vss/fleet/findAll.action"],
        add: ["/fleet/insert.action", "/vss/fleet/insert.action"],
        update: ["/vss/fleet/update.action"],
        remove: ["/fleet/delete.action", "/vss/fleet/delete.action"],
      },
      devices: {
        list: "/vss/vehicle/findAll.action",
        add: "/vss/vehicle/apiAddDevice.action",
        update: "/vss/vehicle/apiModifyDevice.action",
        remove: "/vss/vehicle/apiRemoveDevice.action",
        onlineOfflineStatus: "/vss/vehicle/getOnlineAndOfflineStatus.action",
        singleOnlineStatus: "/vss/onoffline/queryDeviceStatus.action",
        multipleOnlineStatus: "/vss/onoffline/queryMoreDeviceStatus.action",
        gpsStatus: "/vss/vehicle/getDeviceStatus.action",
        liveStreamPage: "/vss/apiPage/RealVideo.html",
      },
      video: {
        recordSearch: "/vss/record/videoFileSearch.action",
        addDownloadTask: "/vss/webdownrecord/insert.action",
        downloadProgress: "/vss/webdownrecord/findTaskProgress.action",
        taskManagement: "/vss/webdownrecord/taskManagement.action",
        taskList: "/vss/webdownrecord/findPage.action",
      },
    },
    errorMessages: VSS_ERROR_MESSAGES,
  },
});

module.exports = {
  getConfiguration,
};
