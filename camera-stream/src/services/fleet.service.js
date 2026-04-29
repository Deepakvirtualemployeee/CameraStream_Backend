const mongoose = require("mongoose");
const axiosInstance = require("../utils/axiosInstance");
const { getConfiguration } = require("../config/configuration");
const { VssIntegrationError } = require("../utils/vssAuth");
const { getCameraFleetModel } = require("../models");

const COMPANY_TIME_ZONES = new Set([
  "",
  "America/Chicago",
  "America/Denver",
  "America/Los_Angeles",
  "Asia/Kuala_Lumpur",
  "America/Bermuda",
  "America/Anchorage",
  "Pacific/Honolulu",
  "America/New_York",
  "UTC",
  "ITC",
  "GMT",
]);

const createHttpError = (message, statusCode) => {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
};

const normalizeString = (value) => {
  if (value === undefined || value === null) {
    return "";
  }

  return String(value).trim();
};

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const getParentFleetNameFromPod = () => {
  const podName = normalizeString(getConfiguration().vss.podName);
  return podName ? podName.split("-")[0] : "";
};

const extractVssData = (responseBody) =>
  responseBody && typeof responseBody === "object" ? responseBody.data ?? null : null;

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

const resolveCompanyRecord = async (tenantConn, companyId) => {
  if (!companyId) {
    return null;
  }

  if (!mongoose.Types.ObjectId.isValid(companyId)) {
    throw createHttpError("companyId must be a valid MongoDB ObjectId.", 400);
  }

  const company = await tenantConn.collection("companies").findOne(
    { _id: new mongoose.Types.ObjectId(companyId) },
    {
      projection: {
        companyName: 1,
        address: 1,
        dotNumber: 1,
        phoneNumber: 1,
        email: 1,
        timeZoneId: 1,
        timeZone: 1,
        terminals: 1,
        status: 1,
        fleetGUID: 1,
      },
    }
  );

  if (!company) {
    throw createHttpError("Company not found.", 404);
  }

  return company;
};

const tryResolveCompanyRecord = async (tenantConn, companyId) => {
  if (!companyId) {
    return null;
  }

  if (!mongoose.Types.ObjectId.isValid(companyId)) {
    throw createHttpError("companyId must be a valid MongoDB ObjectId.", 400);
  }

  return tenantConn.collection("companies").findOne(
    { _id: new mongoose.Types.ObjectId(companyId) },
    {
      projection: {
        companyName: 1,
        address: 1,
        dotNumber: 1,
        phoneNumber: 1,
        email: 1,
        timeZoneId: 1,
        timeZone: 1,
        terminals: 1,
        status: 1,
        fleetGUID: 1,
      },
    }
  );
};

const buildFleetName = (company, body = {}) => {
  const explicitFleetName = normalizeString(body.fleetName);

  if (explicitFleetName) {
    return explicitFleetName;
  }

  const companyName = normalizeString(body.companyName) || normalizeString(company?.companyName);
  const dotNumber = normalizeString(body.dotNumber) || normalizeString(company?.dotNumber);

  if (!companyName) {
    throw createHttpError("fleetName is required when companyName is unavailable.", 400);
  }

  return dotNumber ? `${companyName}-${dotNumber}` : companyName;
};

const buildFleetPayload = (company, companyInfo, body = {}, guid = "") => ({
  fleetName: buildFleetName(company, body),
  contacts:
    normalizeString(body.contacts) ||
    normalizeString(company?.phoneNumber) ||
    normalizeString(companyInfo?.companyName),
  tel: normalizeString(body.tel),
  email: normalizeString(body.email) || normalizeString(company?.email),
  parentId: normalizeString(body.parentId),
  guid: guid || normalizeString(body.guid),
});

const buildFleetLocalPayload = (company, body = {}) => {
  const companyPayload = resolveCompanyPayload(company, body, { requireFields: false });

  return {
    address: companyPayload.address || null,
    dotNumber: companyPayload.dotNumber || null,
    phoneNumber: companyPayload.phoneNumber || null,
    timeZoneId: companyPayload.timeZoneId || null,
    terminals:
      Array.isArray(company?.terminals) && company.terminals.length
        ? company.terminals.map((terminal, index) =>
            index === 0
              ? {
                  ...terminal,
                  address: companyPayload.address || terminal?.address || "",
                  timeZone:
                    companyPayload.timeZoneId || terminal?.timeZone || company?.timeZoneId || "UTC",
                  updatedAt: new Date(),
                }
              : terminal
          )
        : companyPayload.timeZoneId || companyPayload.address
          ? [
              {
                displayId: "",
                address: companyPayload.address || "",
                timeZone: companyPayload.timeZoneId || "UTC",
                logStartOffSet: 0,
                createdAt: new Date(),
                updatedAt: new Date(),
              },
            ]
          : [],
  };
};

const requireTenantContext = (tenantConn, tenantId) => {
  if (!tenantConn || !tenantId) {
    throw createHttpError("x-tenant-id header is required.", 400);
  }
};

const validateCompanyField = (value, fieldName, maxLength) => {
  const normalized = normalizeString(value);

  if (!normalized) {
    throw createHttpError(`${fieldName} is required.`, 400);
  }

  if (maxLength && normalized.length > maxLength) {
    throw createHttpError(`${fieldName} must be ${maxLength} characters or fewer.`, 400);
  }

  return normalized;
};

const validateOptionalCompanyField = (value, fieldName, maxLength) => {
  const normalized = normalizeString(value);

  if (!normalized) {
    return "";
  }

  if (maxLength && normalized.length > maxLength) {
    throw createHttpError(`${fieldName} must be ${maxLength} characters or fewer.`, 400);
  }

  return normalized;
};

const resolveCompanyPayload = (company, body = {}, { requireFields = false } = {}) => {
  const companyName = normalizeString(body.companyName) || normalizeString(company?.companyName);
  const dotNumber = normalizeString(body.dotNumber) || normalizeString(company?.dotNumber);
  const address = normalizeString(body.address) || normalizeString(company?.address);
  const timeZoneId = normalizeString(body.timeZoneId || body.timeZone) ||
    normalizeString(company?.timeZoneId) ||
    normalizeString(company?.timeZone);
  const phoneNumber = validateOptionalCompanyField(
    body.phoneNumber || body.contacts || company?.phoneNumber,
    "phoneNumber",
    64
  );
  const email = validateOptionalCompanyField(body.email || company?.email, "email", 255);

  if (requireFields) {
    validateCompanyField(companyName, "companyName", 255);
    validateCompanyField(dotNumber, "dotNumber", 64);
    validateCompanyField(address, "address", 500);
    validateCompanyField(timeZoneId, "timeZoneId", 64);
  }

  if (timeZoneId && !COMPANY_TIME_ZONES.has(timeZoneId)) {
    throw createHttpError("timeZoneId is invalid.", 400);
  }

  return {
    companyName,
    dotNumber,
    address,
    timeZoneId,
    phoneNumber,
    email,
  };
};

const upsertCompanyRecord = async (
  tenantConn,
  companyId,
  body = {},
  existingCompany = null,
  fleetGuid = null
) => {
  const companyPayload = resolveCompanyPayload(existingCompany, body, {
    requireFields: !existingCompany,
  });
  const terminalTimeZone = companyPayload.timeZoneId || "UTC";
  const terminalAddress = companyPayload.address || "";

  const updateDocument = {
    companyName: companyPayload.companyName,
    address: companyPayload.address,
    dotNumber: companyPayload.dotNumber,
    phoneNumber: companyPayload.phoneNumber,
    email: companyPayload.email,
    timeZoneId: companyPayload.timeZoneId,
    fleetGUID: fleetGuid || normalizeString(existingCompany?.fleetGUID) || null,
    updatedAt: new Date(),
    isActive: true,
    isDeleted: false,
    status: existingCompany?.status || "Active",
    terminals:
      Array.isArray(existingCompany?.terminals) && existingCompany.terminals.length
        ? existingCompany.terminals.map((terminal, index) =>
            index === 0
              ? {
                  ...terminal,
                  address: terminalAddress,
                  timeZone: terminalTimeZone,
                  updatedAt: new Date(),
                }
              : terminal
          )
        : [
            {
              displayId: "",
              address: terminalAddress,
              timeZone: terminalTimeZone,
              logStartOffSet: 0,
              createdAt: new Date(),
              updatedAt: new Date(),
            },
          ],
  };

  if (companyId) {
    const objectId = new mongoose.Types.ObjectId(companyId);
    const existingRecord = await tenantConn.collection("companies").findOne({ _id: objectId });

    if (existingRecord) {
      const result = await tenantConn.collection("companies").findOneAndUpdate(
        { _id: objectId },
        {
          $set: updateDocument,
        },
        {
          returnDocument: "after",
        }
      );

      const updatedCompany = result && result.value ? result.value : result;

      if (!updatedCompany) {
        throw createHttpError("Company not found.", 404);
      }

      return updatedCompany;
    }

    const createdCompany = {
      _id: objectId,
      displayId: 0,
      companyName: companyPayload.companyName,
      address: companyPayload.address,
      dotNumber: companyPayload.dotNumber,
      phoneNumber: companyPayload.phoneNumber,
      status: "Active",
      subscriptionStatus: "Open",
      activeVehicles: 0,
      subVehicles: 0,
      terminals: updateDocument.terminals,
      exempt: false,
      cycle: "",
      cargoType: "",
      restartHours: "",
      restBreak: "",
      complianceMode: "ELD",
      allowShortHaul: false,
      allowSplitSleeper: false,
      allowPersonalConveyance: false,
      allowYardMove: false,
      allowManualDriver: false,
      restrictDriverFromCreationDate: true,
      allowGPSTracking: true,
      allowLiveTracking: true,
      allowIFTA: true,
      project44: false,
      macropoint: false,
      vehicleMotionThreshold: 0,
      timeZoneId: companyPayload.timeZoneId,
      email: companyPayload.email,
      fleetGUID: fleetGuid || null,
      createdAt: new Date(),
      updatedAt: new Date(),
      isActive: true,
      isDeleted: false,
    };

    await tenantConn.collection("companies").insertOne(createdCompany);
    return createdCompany;
  }

  const createdCompany = {
    displayId: 0,
    companyName: companyPayload.companyName,
    address: companyPayload.address,
    dotNumber: companyPayload.dotNumber,
    phoneNumber: companyPayload.phoneNumber,
    status: "Active",
    subscriptionStatus: "Open",
    activeVehicles: 0,
    subVehicles: 0,
    terminals: updateDocument.terminals,
    exempt: false,
    cycle: "",
    cargoType: "",
    restartHours: "",
    restBreak: "",
    complianceMode: "ELD",
    allowShortHaul: false,
    allowSplitSleeper: false,
    allowPersonalConveyance: false,
    allowYardMove: false,
    allowManualDriver: false,
    restrictDriverFromCreationDate: true,
    allowGPSTracking: true,
    allowLiveTracking: true,
    allowIFTA: true,
    project44: false,
    macropoint: false,
    vehicleMotionThreshold: 0,
    timeZoneId: companyPayload.timeZoneId,
    email: companyPayload.email,
    fleetGUID: fleetGuid || null,
    createdAt: new Date(),
    updatedAt: new Date(),
    isActive: true,
    isDeleted: false,
  };

  const insertResult = await tenantConn.collection("companies").insertOne(createdCompany);
  return {
    ...createdCompany,
    _id: insertResult.insertedId,
  };
};

const persistFleetGuid = async (tenantConn, companyId, fleetGuid) => {
  if (!fleetGuid) {
    return;
  }

  await tenantConn.collection("companies").updateOne(
    { _id: new mongoose.Types.ObjectId(companyId) },
    {
      $set: {
        fleetGUID: fleetGuid,
        updatedAt: new Date(),
      },
    }
  );
};

const findLocalFleet = async (tenantConn, tenantId, fleetGuid) => {
  requireTenantContext(tenantConn, tenantId);

  const resolvedFleetGuid = normalizeString(fleetGuid);

  if (!resolvedFleetGuid) {
    return null;
  }

  const CameraFleet = getCameraFleetModel(tenantConn);
  return CameraFleet.findOne({
    tenantId,
    fleetGUID: resolvedFleetGuid,
  }).lean();
};

const extractFleetGuid = (responseBody) => {
  if (!responseBody || typeof responseBody !== "object") {
    return null;
  }

  return (
    responseBody.guid ||
    responseBody.data?.guid ||
    responseBody.data?.data?.guid ||
    responseBody.result?.guid ||
    null
  );
};

const findFleetByName = async (fleetName) => {
  const normalizedFleetName = normalizeString(fleetName).toLowerCase();

  if (!normalizedFleetName) {
    return null;
  }
  const attempts = [0, 400, 900];

  for (const delayMs of attempts) {
    if (delayMs > 0) {
      await sleep(delayMs);
    }

    try {
      const responseBody = await postToFleetEndpoint(
        getConfiguration().vss.endpoints.fleets.list,
        {
          pageNum: "-1",
          pageCount: "-1",
          scheme: "https",
          lang: "en_US",
        }
      );

      const fleet =
        getFleetListItems(responseBody).find((item) => {
          const candidateName = normalizeString(item?.fleetname || item?.fleetName).toLowerCase();
          return candidateName === normalizedFleetName;
        }) || null;

      if (fleet) {
        return fleet;
      }
    } catch (error) {
      if (Number(error?.vssCode) !== 10025) {
        throw error;
      }
    }
  }

  return null;
};

const persistLocalFleet = async (
  tenantConn,
  tenantId,
  companyId,
  payload,
  fleetGuid,
  currentState = {},
  company = null,
  body = {}
) => {
  requireTenantContext(tenantConn, tenantId);

  const resolvedFleetGuid = normalizeString(fleetGuid);

  if (!resolvedFleetGuid) {
    throw createHttpError("Fleet GUID could not be resolved after VSS success.", 502);
  }

  const CameraFleet = getCameraFleetModel(tenantConn);
  const localCompanyPayload = buildFleetLocalPayload(company, body);

  return CameraFleet.findOneAndUpdate(
    {
      tenantId,
      fleetGUID: resolvedFleetGuid,
    },
    {
      $set: {
        tenantId,
        companyId: companyId || currentState.companyId || null,
        fleetGUID: resolvedFleetGuid,
        fleetName: payload.fleetName || currentState.fleetName,
        address: localCompanyPayload.address || currentState.address || null,
        dotNumber: localCompanyPayload.dotNumber || currentState.dotNumber || null,
        email: payload.email || currentState.email || null,
        phoneNumber: localCompanyPayload.phoneNumber || currentState.phoneNumber || null,
        timeZoneId: localCompanyPayload.timeZoneId || currentState.timeZoneId || null,
        terminals:
          localCompanyPayload.terminals.length > 0
            ? localCompanyPayload.terminals
            : currentState.terminals || [],
        parentId: payload.parentId || currentState.parentId || null,
        status: "active",
        vssSynced: true,
        syncError: null,
        lastSyncedAt: new Date(),
        isDeleted: false,
        deletedAt: null,
      },
      $unset: {
        companyName: "",
        contacts: "",
        tel: "",
      },
    },
    {
      new: true,
      upsert: true,
      setDefaultsOnInsert: true,
    }
  ).lean();
};

const softDeleteLocalFleet = async (tenantConn, tenantId, fleetGuid) => {
  requireTenantContext(tenantConn, tenantId);

  const resolvedFleetGuid = normalizeString(fleetGuid);

  if (!resolvedFleetGuid) {
    throw createHttpError("Fleet guid is required to delete a fleet.", 400);
  }

  const CameraFleet = getCameraFleetModel(tenantConn);

  return CameraFleet.findOneAndUpdate(
    {
      tenantId,
      fleetGUID: resolvedFleetGuid,
      isDeleted: false,
    },
    {
      $set: {
        status: "inactive",
        vssSynced: true,
        syncError: null,
        lastSyncedAt: new Date(),
        isDeleted: true,
        deletedAt: new Date(),
      },
    },
    {
      new: true,
    }
  ).lean();
};

const getFleetListItems = (responseBody) => {
  const data = extractVssData(responseBody);

  if (Array.isArray(data)) {
    return data;
  }

  if (Array.isArray(data?.dataList)) {
    return data.dataList;
  }

  if (Array.isArray(data?.items)) {
    return data.items;
  }

  return [];
};

const normalizeEndpointCandidates = (value) => {
  if (Array.isArray(value)) {
    return value;
  }

  return [value];
};

const buildFleetCandidateUrls = (endpointCandidates) => {
  const baseUrl = getConfiguration().vss.baseUrl.replace(/\/+$/, "");
  const baseUrlWithoutVss = baseUrl.replace(/\/vss$/i, "");
  const baseUrlWithVss = /\/vss$/i.test(baseUrl) ? baseUrl : `${baseUrl}/vss`;
  const candidates = new Set();

  normalizeEndpointCandidates(endpointCandidates).forEach((endpoint) => {
    const normalizedEndpoint = String(endpoint || "").trim();

    if (!normalizedEndpoint) {
      return;
    }

    candidates.add(`${baseUrl}${normalizedEndpoint}`);

    if (/^\/vss\//i.test(normalizedEndpoint)) {
      candidates.add(`${baseUrlWithoutVss}${normalizedEndpoint}`);
    }

    if (/^\/fleet\//i.test(normalizedEndpoint)) {
      candidates.add(`${baseUrlWithVss}${normalizedEndpoint}`);
    }
  });

  return Array.from(candidates);
};

const postToFleetEndpoint = async (endpointCandidates, payload) => {
  const candidates = buildFleetCandidateUrls(endpointCandidates);
  let lastError = null;

  for (const url of candidates) {
    try {
      const response = await axiosInstance.post(url, payload);

      return response.data;
    } catch (error) {
      lastError = error;

      if (error?.statusCode !== 404) {
        throw error;
      }
    }
  }

  if (lastError) {
    lastError.message = `${lastError.message}. Tried URLs: ${candidates.join(", ")}`;
  }

  throw lastError;
};

const listFleets = async ({ pageNum = -1, pageCount = -1 } = {}) => {
  const responseBody = await postToFleetEndpoint(
    getConfiguration().vss.endpoints.fleets.list,
    {
      pageNum: String(pageNum),
      pageCount: String(pageCount),
      scheme: "https",
      lang: "en_US",
    }
  );

  return extractVssData(responseBody);
};

const getFleetGUID = async (fleetName) => {
  const normalizedFleetName = normalizeString(fleetName).toLowerCase();

  if (!normalizedFleetName) {
    throw createHttpError("Parent fleet name could not be resolved from POD_NAME.", 400);
  }

  const responseBody = await postToFleetEndpoint(
    getConfiguration().vss.endpoints.fleets.list,
    {
      pageNum: "-1",
      pageCount: "-1",
      scheme: "https",
      lang: "en_US",
    }
  );

  const fleet = getFleetListItems(responseBody).find((item) => {
    const candidateName = normalizeString(item?.fleetname || item?.fleetName).toLowerCase();
    return candidateName === normalizedFleetName;
  });

  if (!fleet?.guid) {
    throw createHttpError(`Parent fleet "${fleetName}" was not found in VSS.`, 404);
  }

  return fleet.guid;
};

const createFleet = async (payload = {}) => {
  return postToFleetEndpoint(
    getConfiguration().vss.endpoints.fleets.add,
    {
      ...payload,
      scheme: payload.scheme || "https",
      lang: payload.lang || "en_US",
    }
  );
};

const updateFleet = async (payload = {}) => {
  return postToFleetEndpoint(
    getConfiguration().vss.endpoints.fleets.update,
    {
      ...payload,
      scheme: payload.scheme || "https",
      lang: payload.lang || "en_US",
    }
  );
};

const removeFleet = async (payload = {}) => {
  return postToFleetEndpoint(
    getConfiguration().vss.endpoints.fleets.remove,
    {
      ...payload,
      scheme: payload.scheme || "https",
      lang: payload.lang || "en_US",
    }
  );
};

const createFleetForCompany = async (tenantConn, tenantId, companyInfo, body = {}) => {
  requireTenantContext(tenantConn, tenantId);
  const companyId = normalizeString(body.companyId) || normalizeString(companyInfo?.companyId);
  const company = await tryResolveCompanyRecord(tenantConn, companyId);
  resolveCompanyPayload(company, body, { requireFields: true });

  if (company?.fleetGUID && !body.allowExisting) {
    throw createHttpError(
      "Fleet already exists for this company. Use the update endpoint to modify it.",
      409
    );
  }

  return runVssThenSync({
    actionLabel: "create fleet",
    pushToVss: async () => {
      const parentFleetGuid =
        normalizeString(body.parentId) || (await getFleetGUID(getParentFleetNameFromPod()));
      const payload = {
        ...buildFleetPayload(company, companyInfo, body),
        parentId: parentFleetGuid,
      };

      return {
        vssResponse: await createFleet(payload),
        payload,
      };
    },
    syncLocal: async ({ vssResponse, payload }) => {
      let fleetGuid = extractFleetGuid(vssResponse);

      if (!fleetGuid) {
        const matchedFleet = await findFleetByName(payload.fleetName);
        fleetGuid = normalizeString(matchedFleet?.guid);
      }

      const companyRecord = await upsertCompanyRecord(
        tenantConn,
        companyId,
        {
          ...body,
          email: payload.email,
          contacts: payload.contacts,
        },
        company,
        fleetGuid
      );
      const resolvedCompanyId = companyId || (companyRecord?._id ? String(companyRecord._id) : null);
      const localFleet = await persistLocalFleet(
        tenantConn,
        tenantId,
        resolvedCompanyId,
        payload,
        fleetGuid,
        {},
        company,
        body
      );

      if (companyRecord?._id) {
        await persistFleetGuid(tenantConn, String(companyRecord._id), fleetGuid);
      }

      return {
        companyId: resolvedCompanyId,
        fleetGUID: fleetGuid || null,
        localFleet,
        company: companyRecord || null,
      };
    },
    buildResponse: ({ vssResponse, localState }) => ({
      vssResponse: vssResponse.vssResponse,
      ...localState,
    }),
  });
};

const updateFleetForCompany = async (tenantConn, tenantId, companyInfo, guid, body = {}) => {
  requireTenantContext(tenantConn, tenantId);
  const companyId = normalizeString(body.companyId) || normalizeString(companyInfo?.companyId);
  const company = await resolveCompanyRecord(tenantConn, companyId);
  const fleetGuid = normalizeString(guid) || normalizeString(company?.fleetGUID);

  if (!fleetGuid) {
    throw createHttpError("Fleet guid is required to update a fleet.", 400);
  }

  return runVssThenSync({
    actionLabel: "update fleet",
    pushToVss: async () => {
      const parentFleetGuid =
        normalizeString(body.parentId) || (await getFleetGUID(getParentFleetNameFromPod()));
      const currentState = await findLocalFleet(tenantConn, tenantId, fleetGuid);
      const payload = {
        ...buildFleetPayload(company, companyInfo, body, fleetGuid),
        parentId: parentFleetGuid,
      };

      return {
        vssResponse: await updateFleet(payload),
        payload,
        currentState,
      };
    },
    syncLocal: async ({ payload, currentState }) => {
      const localFleet = await persistLocalFleet(
        tenantConn,
        tenantId,
        companyId,
        payload,
        fleetGuid,
        currentState || {},
        company,
        body
      );
      const companyRecord = companyId
        ? await upsertCompanyRecord(
            tenantConn,
            companyId,
            {
              ...body,
              email: payload.email,
              contacts: payload.contacts,
            },
            company,
            fleetGuid
          )
        : null;

      if (companyRecord?._id) {
        await persistFleetGuid(tenantConn, String(companyRecord._id), fleetGuid);
      }

      return {
        companyId: companyRecord?._id ? String(companyRecord._id) : companyId || null,
        fleetGUID: fleetGuid,
        localFleet,
        company: companyRecord,
      };
    },
    buildResponse: ({ vssResponse, localState }) => ({
      vssResponse: vssResponse.vssResponse,
      ...localState,
    }),
  });
};

const deleteFleetForCompany = async (tenantConn, tenantId, companyInfo, guid, body = {}) => {
  requireTenantContext(tenantConn, tenantId);
  const companyId = normalizeString(body.companyId) || normalizeString(companyInfo?.companyId);
  const fleetGuid = normalizeString(guid) || normalizeString(body.guid);

  if (!fleetGuid) {
    throw createHttpError("Fleet guid is required to delete a fleet.", 400);
  }

  return runVssThenSync({
    actionLabel: "delete fleet",
    pushToVss: async () =>
      removeFleet({
        guid: fleetGuid,
      }),
    syncLocal: async () => {
      const localFleet = await softDeleteLocalFleet(tenantConn, tenantId, fleetGuid);

      if (companyId && mongoose.Types.ObjectId.isValid(companyId)) {
        await tenantConn.collection("companies").updateOne(
          { _id: new mongoose.Types.ObjectId(companyId) },
          {
            $set: {
              fleetGUID: null,
              updatedAt: new Date(),
            },
          }
        );
      }

      return {
        companyId: companyId || null,
        fleetGUID: fleetGuid,
        localFleet,
      };
    },
    buildResponse: ({ vssResponse, localState }) => ({
      vssResponse,
      ...localState,
    }),
  });
};

const listFleetRecords = async (query = {}) =>
  listFleets({
    pageNum: query.pageNum,
    pageCount: query.pageCount,
  });

module.exports = {
  listFleets,
  getFleetGUID,
  createFleet,
  updateFleet,
  removeFleet,
  createFleetForCompany,
  updateFleetForCompany,
  deleteFleetForCompany,
  listFleetRecords,
};
