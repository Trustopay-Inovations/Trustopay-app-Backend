const jwt = require('jsonwebtoken')

/**
 * Middleware function to check if user has required role(s)
 * @param {...string} roles - Array of allowed roles
 * @returns {Function} Express middleware function
 * @throws {401} If token is missing or empty
 * @throws {403} If user's role is not included in allowed roles
 * @description This middleware verifies the JWT token and checks if the user's role matches any of the allowed roles.
 * If the token is missing/empty or role verification fails, it returns appropriate error responses.
 * Otherwise, it allows the request to proceed to the next middleware/route handler.
 */
 function customRole(...roles) {
    return (req, res, next) => {
      const result_token = req.dec_token;
      if (!result_token || result_token.trim() === '') {
        return res.status(401).json({
          status: 401,
          success: false,
          message: 'Token is missing or empty'
        });
      }
        const decoded = jwt.verify(result_token, process.env.ACCESS_SECRET_KEY)
        console.log('decoded->', decoded)
        if (!roles.includes(decoded.role)) {
            return res.status(403).json({
                status: 403,
                success:false,
                message: 'You are not allowed to use this resourceful api OR access granted :('
              });
        }
        next()
    }
}

module.exports = {
    customRole,
}