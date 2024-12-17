const { response } = require("express");

const responseFormatter = (req, res, next) => {
  res.success = (statusCode = 200, data, message = "Success") => {
    if (statusCode > 400) {
      throw new Error("status code should be less than 400");
    }
    res.status(statusCode).json({
      status: statusCode,
      success: statusCode < 400,
      data,
      message,
    });
  };

  res.error = (statusCode, data, message = "Something went wrong") => {
    res.status(statusCode).json({
      status: statusCode,
      success: false,
      data,
      message,
    });
  };

  next();
};

module.exports = responseFormatter;
