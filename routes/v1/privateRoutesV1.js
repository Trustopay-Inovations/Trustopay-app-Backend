const express = require('express');
const router = express.Router();

const {body} = require('express-validator');

const {createContract,getAllContract,updateContract,deleteContract,projectContractCreate,getAllProjectContractWithRespectToUser, getContractForm} = require('../../controller/contract_controller');
const { verifyAccessToken } = require('../../middleware/config');
const { verifyOtpTwilio } = require('../../controller/auth_controller');
const { fetchAllUsers, fetchUserData } = require('../../controller/user_controller');

const verifyOTPTwilioValidation = [
    body('otp')
    .notEmpty().withMessage('OTP is required'),
    body('phone')
    .notEmpty().withMessage('mobile number is required')
]

router.post('/verify-otp-twilio',verifyOTPTwilioValidation,verifyAccessToken,verifyOtpTwilio);

//CRUD API's
router.post('/create-contract',verifyAccessToken, createContract);
router.get('/get-contract',getAllContract);
router.patch('/update-contract',verifyAccessToken,updateContract);
router.delete('/delete-contract',verifyAccessToken,deleteContract);

router.post('/create-project-contract/:id',verifyAccessToken,projectContractCreate);
router.get('/get-all-contract-user/:phone',verifyAccessToken,getAllProjectContractWithRespectToUser);

//to fetch all the users 
router.get('/fetch-all-users',verifyAccessToken,fetchAllUsers);
router.get('/get-user-data/:id',verifyAccessToken,fetchUserData)

module.exports = router;