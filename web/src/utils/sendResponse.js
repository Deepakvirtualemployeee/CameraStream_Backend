const sendResponse = (res, payload) => {
  const {
    status = 200,
    success = true,
    message = "",
    data,
    ...rest
  } = payload;

  return res.status(status).json({
    success,
    message,
    ...(data !== undefined ? { data } : {}),
    ...rest,
  });
};

module.exports = sendResponse;
