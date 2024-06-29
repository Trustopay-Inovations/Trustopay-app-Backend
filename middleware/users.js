const jwt = require('jsonwebtoken')

module.exports = {
    customRole(...roles) {
        return (req, res, next) => {
            // console.log(roles)
            const authHeader = req.headers['authorization']

            const bearerToken = authHeader.split(' ')

            const token = bearerToken[1]

            const decoded = jwt.verify(token, process.env.ACCESS_SECRET_KEY)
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
}