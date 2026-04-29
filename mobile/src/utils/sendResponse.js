const sendResponse = (res, payload, explicitStatus) => {
  const status = explicitStatus || payload.status || 200;
  return res.status(status).json({
    status,
    ...payload,
  });
};

module.exports = {
  sendResponse,
};
