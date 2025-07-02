const jwt = require('jsonwebtoken');
const { Connection } = require("../database/connect");
const URL = process.env.MONGO_CONN;
const { Users } = require('../model/user.model');

const giveAccessToken = async (req, res) => {
    console.log("giveAccessToken middleware called");

    if (req.body.email !== process.env.ADMIN_EMAIL && req.body.password !== process.env.ADMIN_PASSWORD) {
        return res.status(403).json({
            message: "Forbidden: Invalid email or password",
        });
    }

    const token = jwt.sign({ email: req.body.email }, process.env.ADMIN_SECRET_KEY, { expiresIn: '1m' });

    res.status(200).json({ token });
    console.log("Access token granted for admin data");
};



const userdatalist = async (req, res) => {
    try {
        await Connection(URL); // Ensure connection
        const page = parseInt(req.query.page) || 1;
        const limit = parseInt(req.query.limit) || 10;
        const skip = (page - 1) * limit;

        const total = await Users.countDocuments();
        const users = await Users.find().skip(skip).limit(limit);
        if (users.length === 0) {
            return res.status(404).json({
                message: "No users found",
                data: []
            });
        }

        return res.status(200).json({
            message: "User data list fetched successfully",
            data: users,
            pagination: {
                total,
                page,
                limit,
                totalPages: Math.ceil(total / limit)
            }
        });
    }
    catch (error) {
        console.error("Error fetching user data list:", error);
        return res.status(500).json({
            message: "Internal Server Error",
            error: error.message
        });
    }
};

const homepagedata = async (req, res) => {
    res.status(200).json({
        message: "Homepage data fetched successfully"
    });
};



// This middleware is used to give access token for admin data
module.exports = { giveAccessToken, homepagedata, userdatalist };