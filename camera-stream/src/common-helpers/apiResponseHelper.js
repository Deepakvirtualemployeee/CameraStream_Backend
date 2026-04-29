const mainApiResponseMethod = () => {

  const errorFunction = (errorBit, msg) => {
    return {
      success: errorBit,
      message: msg
    };
  };
  const getSuccessResponse = (info, message, status, token) => {

    let obj = {
      message: message,
      data: info,
      success: status,
    };
    if (token)
      obj.token = token;
    return {
      statusCode: 200,
      //   headers: {
      //     'Content-Type': 'application/json',
      //     'Access-Control-Allow-Origin': '*',
      //     'Access-Control-Allow-Credentials': true,
      //   },
      body: obj,

    };
  };

  const getAuthorizedResponse = (info, message, status, token) => {
    let obj = {
      message: message,
      success: status,
    };
    if (token)
      obj.token = token;
    return {
      statusCode: 401,
      headers: {
        'Content-Type': 'application/json',
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Credentials': true,
      },
      body: JSON.stringify(obj),
    };
  };

  const getAlreadyLoginResponse = (info, message, status, token) => {
    let obj = {
      message: message,
      success: status,
    };
    if (token)
      obj.token = token;
    return {
      statusCode: 406,
      headers: {
        'Content-Type': 'application/json',
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Credentials': true,
      },
      body: JSON.stringify(obj),
    };
  };

  const getValidationResponse = (info, message, status, token) => {
    let obj = {
      message: message,
      success: status,
    };
    if (info) obj.error = info.error;
    if (token)
      obj.token = token;
    return {
      statusCode: 422,
      // headers: {
      //   'Content-Type': 'application/json',
      //   'Access-Control-Allow-Origin': '*',
      //   'Access-Control-Allow-Credentials': true,
      // },
      body: obj,
    };
  };

  const getUnableResponse = (info, message, status, token) => {
    let obj = {
      message: message,
      success: status,
    };
    if (token)
      obj.token = token;
    return {
      statusCode: 417,
      headers: {
        'Content-Type': 'application/json',
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Credentials': true,
      },
      body: JSON.stringify(obj),
    };
  };

  const getExistResponse = (info, message, status, token) => {
    let obj = {
      message: message,
      success: status,
    };
    if (token)
      obj.token = token;
    return {
      statusCode: 409,
      headers: {
        'Content-Type': 'application/json',
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Credentials': true,
      },
      body: JSON.stringify(obj),
    };
  };
  const ApiResponse = (body, message, statusCode) => {
    return {
      message: message,
      data: body,
      success: statusCode
    }
  }
  const mobileHeaders = {
    'Content-Type': 'application/json',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Credentials': true,
  }

  const SendMobileResponse = (res, info, message, status, statusCode, token) => {
    let obj = {
      message: message,
      success: status,
    };
    if (status && info) obj.data = info;

    if (token) obj.token = token;
    if (message === "User logged in on a different device") obj.isLoggedIn = true;
    if (message === "The aunthenticated session expired.Please sign-in again.") obj.isLoggedIn = true;


    return res.set(mobileHeaders).status(statusCode).send(obj)

  };
  const MobileServerError = (res, error) => {

    return res.status(error.statusCode ? error.statusCode : 500).json(error.body ? error.body : "Something went wrong!")
  }
  return {
    SendMobileResponse,
    getSuccessResponse,
    getAuthorizedResponse,
    getValidationResponse,
    getUnableResponse,
    getExistResponse,
    getAlreadyLoginResponse,
    ApiResponse,
    MobileServerError,
    errorFunction
  }
}
module.exports = mainApiResponseMethod;