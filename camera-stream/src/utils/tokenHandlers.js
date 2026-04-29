const {
  getValidVssToken,
  clearVssToken,
  getStoredVssTokenState,
} = require("./vssAuth");

const getVCamAuthToken = async () => getStoredVssTokenState();

const setVCamAuthToken = async () => {
  const token = await getValidVssToken();
  const tokenInfo = await getStoredVssTokenState();

  return {
    ...tokenInfo,
    token,
  };
};

const getValidVCamAuthToken = async () => getValidVssToken();

const clearVCamAuthToken = async () => clearVssToken();

module.exports = {
  getVCamAuthToken,
  setVCamAuthToken,
  getValidVCamAuthToken,
  clearVCamAuthToken,
};
