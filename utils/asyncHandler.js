const { ApiError } = require("./ApiError");
const { apiResponse } = require("./ApiResponse");

/**
 *
 * @param {(req: import("express").Request, res:import("express").Response, next:import("express").NextFunction) => void} requestHandler
 */
const asyncHandler = (requestHandler) => {
  try {
    requestHandler();
  } catch (error) {
    if (process.env.ENVRONMENT === "development") {
      console.log(error);
      let stackTree = error.stack.split("\n");

      return apiResponse(error.statusCode, null, stackTree);
    }
    throw new Error(error.statusCode, error.message, error.errors, error.stack);
  }
};

module.exports = { asyncHandler };
