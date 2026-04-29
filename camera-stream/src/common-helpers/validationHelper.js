"use strict";

const mainApiResponseMethod = require("./apiResponseHelper");
const { errorFunction } = mainApiResponseMethod();

const customValidation = (joiValidator, payloadType, isMobile = false) => {
  return (req, res, next) => {
    const payload = req[payloadType];
    const { error } = joiValidator.validate(payload);

    if (!error) {
      return next();
    }

    const message = error.message.replaceAll('"', "");
    if (isMobile) {
      return res.status(422).json(errorFunction(false, message));
    }
    return res.status(403).json(errorFunction(false, message));
  };
};

module.exports = { customValidation };
