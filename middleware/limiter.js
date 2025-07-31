// rateLimiter.js or any appropriate file
const rateLimit = require("express-rate-limit");
const { ipKeyGenerator } = require("express-rate-limit");
const { extractUserIdAfterToken } = require("../middleware/config"); // Adjust the path as necessary

const createUserRateLimiter = () => {
  return rateLimit({
    keyGenerator: (req) => {
      const userId = extractUserIdAfterToken(req);
      return userId ? userId.toString() : ipKeyGenerator(req);
    },
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 10, // Limit each user to 10 requests per `window`
    standardHeaders: true,
    legacyHeaders: false,
    message: "Too many requests, please try again later.",
  });
};

module.exports = createUserRateLimiter;
