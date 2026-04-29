const { getConnection } = require("../config/db");
const { getVssTokenModel } = require("../models");

const getVssTokenStoreModel = () => getVssTokenModel(getConnection("registry"));

const maskToken = (token) => {
  const value = String(token || "");

  if (value.length <= 12) {
    return value ? "[REDACTED]" : "";
  }

  return `${value.slice(0, 6)}...${value.slice(-6)}`;
};

const readToken = async () => {
  const VssToken = getVssTokenStoreModel();
  const tokenDocument = await VssToken.findOne({})
    .select("token expiryTime")
    .sort({ updatedAt: -1 })
    .lean();

  if (!tokenDocument?.token || !tokenDocument.expiryTime) {
    return null;
  }

  return {
    token: tokenDocument.token,
    expiryTime: new Date(tokenDocument.expiryTime).toISOString(),
  };
};

const writeToken = async (tokenState) => {
  if (!tokenState?.token || !tokenState?.expiryTime) {
    await clearToken();
    return;
  }

  const VssToken = getVssTokenStoreModel();
  const existingToken = await VssToken.findOne({}).select("_id").sort({ updatedAt: -1 });
  let activeTokenId;

  if (existingToken) {
    const updatedToken = await VssToken.findByIdAndUpdate(
      existingToken._id,
      {
        $set: {
          token: String(tokenState.token),
          expiryTime: new Date(tokenState.expiryTime),
          lastRefreshedAt: new Date(),
        },
      },
      {
        new: true,
      }
    );
    activeTokenId = updatedToken._id;
  } else {
    const createdToken = await VssToken.create({
      token: String(tokenState.token),
      expiryTime: new Date(tokenState.expiryTime),
      lastRefreshedAt: new Date(),
    });
    activeTokenId = createdToken._id;
  }

  await VssToken.deleteMany(
    {
      _id: {
        $ne: activeTokenId,
      },
    }
  );

 
};

const clearToken = async () => {
  const VssToken = getVssTokenStoreModel();
  await VssToken.deleteMany({});
};

module.exports = {
  readToken,
  writeToken,
  clearToken,
};
