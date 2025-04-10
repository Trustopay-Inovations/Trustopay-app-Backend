const { Connection } = require("../database/connect");
const ValidationData = require('../model/validation.model.js');
const NotifyData = require('../model/notify.model.js');
const crypto = require('crypto');

const key = 'e0DM4ZNo8Ro8Aq610Qhuog=='; // Must be 16, 24, or 32 bytes when decoded

class CryptoUtil {
    static encrypt(data, key) {
        try {
            // Decode base64 key
            const keyBuffer = Buffer.from(key, 'base64');

            // Create cipher
            const cipher = crypto.createCipheriv('aes-128-ecb', keyBuffer, null);

            // Encrypt data
            let encrypted = cipher.update(data, 'utf8', 'base64');
            encrypted += cipher.final('base64');

            return encrypted;
        } catch (error) {
            throw new Error(`Encryption failed: ${error.message}`);
        }
    }

    static decrypt(encryptedData, key) {
        try {
            // Decode base64 key
            const keyBuffer = Buffer.from(key, 'base64');

            // Create decipher
            const decipher = crypto.createDecipheriv('aes-128-ecb', keyBuffer, null);

            // Decrypt data
            let decrypted = decipher.update(encryptedData, 'base64', 'utf8');
            decrypted += decipher.final('utf8');

            return decrypted;
        } catch (error) {
            throw new Error(`Decryption failed: ${error.message}`);
        }
    }
}

const notifyCallback = async (req, res) => {
    try {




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

        const data = req.body.req_root.body.payload;
        const decryptedStr = CryptoUtil.decrypt(data, key);
        console.log("Decrypted data:", decryptedStr);
        const decryptedJson = JSON.parse(decryptedStr);

        // Create a NotifyData instance to ensure type safety
        const updatedata = new ValidationData(decryptedJson);
        await Connection();
        await updatedata.save(); // Save the NotifyData instance directly

        const resdata = {
            "result": "yes"
        };

        const encryptedData = CryptoUtil.encrypt(JSON.stringify(resdata), key);
        console.log("Encrypted response:", encryptedData);
        const responseData = {
            req_root: {
                header: {
                    cde: "199914",
                    requestId: req.body.req_root.header.requestId,
                    version: "1.0",
                    dateTime: Date.now().toString()
                },
                body: {
                    payload: encryptedData
                }
            }
        };

        return res.status(200).json(responseData);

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