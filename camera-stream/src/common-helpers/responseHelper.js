'use strict';

// const errorHelper = require('./error.helper');


const createResponseHandler = (request, response, statusCode) => {
    return function ([data, message, success]) {
        if (data) {
            if (statusCode) {
                response.status(statusCode);
            }
            return response.send({data: data, message: message, success: success});
        }
        return response.status(404).send(buildErrorResponse(request, { message: 'Not found<<<responseHelper.js' }));
    };
}

// const createErrorHandler = (request, response, next) => {
//     return function (error) {
//       if (error) {
//         var responseMessage = buildErrorResponse(request, error);
//         if (error.type === errorHelper.VALIDATION_ERROR_KEY) {
//           return response.status(400).send(responseMessage);
//         } else if (error.type === errorHelper.NOT_FOUND_ERROR_KEY) {
//           return response.status(404).send(responseMessage);
//         } else if (error.type === errorHelper.DUPLICATE_ERROR_KEY) {
//           return response.status(409).send(responseMessage);
//         }else if (error.type === errorHelper.NOT_AUTHORIZED_ERROR_KEY) {
//           return response.status(403).send(responseMessage);
//         }else if (error.type === errorHelper.REQUEST_VALIDATION_ERROR_KEY) {
//           return response.status(422).send(responseMessage);
//         }else if (error.type === errorHelper.TOO_MANY_REQUESTS_ERROR_KEY) {
//           return response.status(429).send(responseMessage);
//         }else if (error.type === errorHelper.REQUEST_HEADER_ERROR) {
//             return response.status(417).send(responseMessage);
//         }else if (error.type === errorHelper.SESSION_EXPIRED) {
//             return response.status(419).send(responseMessage);
//         }else {
//           return next(error);
//         }
//       }
//     };
//   }

//   const sendValidationErrorResponse = (request, response) => {
//     var error = errorHelper.wrapRequestValidationErrors(request.validationErrors);
//     var responseMessage = buildErrorResponse(request, error);
//     response.status(400).send(responseMessage);
//   }
  
  const buildErrorResponse = (request, error) => {
    if (error && error.type) {
      return { error: error?.error || "", url: request.originalUrl, message: error.message, type: error.type };
    }
    return { url: request.originalUrl, message: error.message, error: error };
  }
  


exports.createResponseHandler = createResponseHandler;
// exports.createErrorHandler = createErrorHandler;
// exports.sendValidationErrorResponse = sendValidationErrorResponse;
