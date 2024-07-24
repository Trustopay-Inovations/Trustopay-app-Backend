const express = require('express');
const router = express.Router();

const {body} = require('express-validator');

const {createContract,getAllContract,updateContract,deleteContract,projectContractCreate,getProjectContractFromParams,getAllProjectContractWithRespectToUser,getAllProjectContractWithRespectToReceiver,updateProjectContractWithRespectToUser ,getContractForm, updateContractAcceptanceStatus} = require('../../controller/contract_controller');
const { verifyAccessToken } = require('../../middleware/config');
const {customRole} = require('../../middleware/users')
const { verifyOtpTwilio } = require('../../controller/auth_controller');
const { fetchAllUsers, fetchUserData } = require('../../controller/user_controller');
const {sendUPIPaymentRequestOfSubspace} = require('../../controller/payment_controller')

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
const updateAcceptanceStatusValidation = [
    body('action_type')
    .notEmpty().withMessage('action type is required')
]
const upiPaymentRequestOfSubspaceValidation =[
    body('phone')
    .notEmpty().withMessage('phone number is required'),
    body('email')
    .notEmpty().withMessage('email is required'),
    body('vpa')
    .notEmpty().withMessage('vpa-id or upi-id is required'),
    body('pan')
    .notEmpty().withMessage('pan number is required'),
    body('purpose')
    .notEmpty().withMessage('purpose is required'),
    body('amount')
    .notEmpty().withMessage('amount is required'),
    body('metadata')
    .notEmpty().withMessage('meta-data should required')
]


//CRUD API's
router.post('/create-contract',verifyAccessToken,customRole('admin','personal'), createContract);
router.get('/get-all-contracts',verifyAccessToken,customRole('admin','personal'),getAllContract);
router.patch('/update-contract',verifyAccessToken,customRole('admin','personal'),updateContract);
router.delete('/delete-contract',verifyAccessToken,customRole('admin','personal'),deleteContract);

// CONTRACT's API's
router.post('/create-project-contract/:id',createProjectContractValidation,verifyAccessToken,customRole('admin','personal'),projectContractCreate);
router.get('/get-all-contract-user/:id',verifyAccessToken,customRole('admin','personal'),getAllProjectContractWithRespectToUser);
router.get('/get-all-contract-user-receiver/:id',verifyAccessToken,customRole('admin','personal'),getAllProjectContractWithRespectToReceiver);
// router.get('/get-all-contract-user-friend/:id',verifyAccessToken,customRole('admin','personal'),getAllProjectContractWithRespectToUserFriend)
router.get('/get-contract-details/:id',verifyAccessToken,customRole('admin','personal'),getProjectContractFromParams)
router.patch('/update-contract-user/:id',updateProjectContractValidation,verifyAccessToken,customRole('admin','personal'),updateProjectContractWithRespectToUser)
router.patch('/action-update-contract/:id',updateAcceptanceStatusValidation,verifyAccessToken,customRole('admin','personal'),updateContractAcceptanceStatus)

//USER's API's 
router.get('/fetch-all-users',verifyAccessToken,customRole('admin','personal'),fetchAllUsers);
router.get('/get-user-data/:id',verifyAccessToken,customRole('admin','personal'),fetchUserData);
router.post('/upi-payment-request',upiPaymentRequestOfSubspaceValidation,verifyAccessToken,customRole('admin','personal'),sendUPIPaymentRequestOfSubspace)

module.exports = router;