const { Result } = require("express-validator");
const { Connection, Disconnection } = require("../database/connect");
const NEOCRED = process.env.NEOCRED_CLIENT_ID;
const ValidationData = require('../model/validation.model.js');
const NotifyData = require('../model/notify.model.js');


// notify controller
// notify the callback request
const notifyCallback = async (req, res) => {
    if (!req.user?._id) {
        return res.status(401).json({
            result: "no",
            message: "User authentication failed. Please provide valid credentials."
        });
    }
    // Extract user ID from token
    const user_id = req.user._id;
    console.log("Getting contracts for User ID:", user_id.toString());

    if (user_id.toString() !== NEOCRED) {
        return res.status(401).json({
            result: "no",
            message: "Access denied. Invalid client credentials."
        });
    }

    try {
        await Connection();
        const validationData = new NotifyData({
            user_id: user_id,
            ...req.body
        });
        await validationData.save();

        return res.status(200).json({
            result: "ok",
            message: "Notification data processed successfully"
        });
    } catch (error) {
        console.error("Error saving validation data:", error);
        return res.status(500).json({
            result: "no",
            message: "Server error occurred while processing notification data"
        });
    }
};

// validate controller
// validate the callback request 
const validateCallback = async (req, res) => {
    if (!req.user?._id) {
        return res.status(401).json({
            decision: "reject",
            message: "User authentication failed. Please provide valid credentials."
        });
    }
    // Extract user ID from token
    const user_id = req.user._id;
    console.log("Getting contracts for User ID:", user_id.toString());

    if (user_id.toString() !== NEOCRED) {
        return res.status(401).json({
            decision: "reject",
            message: "Access denied. Invalid client credentials."
        });
    }

    try {
        await Connection();
        const validationData = new ValidationData({
            user_id: user_id,
            ...req.body
        });
        await validationData.save();

        return res.status(200).json({
            decision: "pass",
            message: "Validation data processed successfully"
        });
    } catch (error) {
        console.error("Error saving validation data:", error);
        return res.status(500).json({
            decision: "fail",
            message: "Server error occurred while processing validation data"
        });
    }
};

module.exports = {
    notifyCallback,
    validateCallback
}