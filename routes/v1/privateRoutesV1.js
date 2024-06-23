const express = require('express');
const router = express.Router();

const {body} = require('express-validator');

const {createContract,getAllContract,updateContract,deleteContract,projectContractCreate,getAllProjectContractWithRespectToUser,updateProjectContractWithRespectToUser ,getContractForm} = require('../../controller/contract_controller');
const { verifyAccessToken } = require('../../middleware/config');
const { verifyOtpTwilio } = require('../../controller/auth_controller');
const { fetchAllUsers, fetchUserData } = require('../../controller/user_controller');

const createProjectContractValidation = [

    body('trade_type')
    .notEmpty().withMessage('trade_type is required'),
    body('services')
    .notEmpty().withMessage('services is required'),
    body('project_name')
    .notEmpty().withMessage('project_name is required'),
    body('project_amount')
    .notEmpty().withMessage('project_amount is required'),
    body('project_deadline')
    .notEmpty().withMessage('project_deadline is required'),
    body('receiver')
    .notEmpty().withMessage('receiver is required'),
    
];
const getAllProjectContractValidation = [

];
const updateProjectContractValidation = [
    body('trade_type')
    .notEmpty().withMessage('trade_type is required'),
    body('services')
    .notEmpty().withMessage('services is required'),
    body('project_name')
    .notEmpty().withMessage('project_name is required'),
    body('project_amount')
    .notEmpty().withMessage('project_amount is required'),
    body('project_deadline')
    .notEmpty().withMessage('project_deadline is required'),
    body('receiver')
    .notEmpty().withMessage('receiver is required'),
];


//CRUD API's
router.post('/create-contract',verifyAccessToken, createContract);
router.get('/get-all-contracts',verifyAccessToken,getAllContract);
router.patch('/update-contract',verifyAccessToken,updateContract);
router.delete('/delete-contract',verifyAccessToken,deleteContract);

router.post('/create-project-contract/:id',createProjectContractValidation,verifyAccessToken,projectContractCreate);
router.get('/get-all-contract-user/:phone',verifyAccessToken,getAllProjectContractWithRespectToUser);
router.patch('/update-contract-user/:id',updateProjectContractValidation,verifyAccessToken,updateProjectContractWithRespectToUser)

//to fetch all the users 
router.get('/fetch-all-users',verifyAccessToken,fetchAllUsers);
router.get('/get-user-data/:id',verifyAccessToken,fetchUserData)

module.exports = router;