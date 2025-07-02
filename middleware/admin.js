const jwt = require('jsonwebtoken');

const verifyadminAccessToken = (req, res, next) => {
    try {
        const authHeader = req.headers['authorization'];
        if (!authHeader) {
            console.error('Authorization header missing');
            return res.status(401).json({ message: 'Unauthorized: No token provided' });
        }

        const token = authHeader.split(' ')[1];
        if (!token) {
            console.error('Token missing in authorization header');
            return res.status(401).json({ message: 'Unauthorized: No token provided' });
        }

        jwt.verify(token, process.env.ADMIN_SECRET_KEY, (err, decoded) => {
            if (err) {
                if (err.name === 'TokenExpiredError') {
                    console.error('JWT token expired');
                    return res.status(401).json({ message: 'Unauthorized: Token expired' });
                }
                console.error('JWT verification failed:', err.message);
                return res.status(403).json({ message: 'Forbidden: Invalid token' });
            }
            if (!decoded || decoded.email !== process.env.ADMIN_EMAIL) {
                console.error('Invalid admin email in token');
                return res.status(403).json({ message: 'Forbidden: Invalid email' });
            }
            req.user = decoded; // Attach user info to request
            next();
        });
    } catch (error) {
        console.error('Error verifying admin access token:', error);
        return res.status(500).json({ message: 'Internal Server Error' });
    }
};


// This middleware is used to give access token for admin data
module.exports = { verifyadminAccessToken };