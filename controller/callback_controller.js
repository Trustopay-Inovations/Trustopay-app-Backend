const { Connection } = require("../database/connect");
const ValidationData = require('../model/validation.model.js');
const NotifyData = require('../model/notify.model.js');


// notify controller
// notify the callback request
const notifyCallback = async (req, res) => {  
    try {
        await Connection();
        const validationData = new NotifyData({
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
    try {
        await Connection();
        const validationData = new ValidationData({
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