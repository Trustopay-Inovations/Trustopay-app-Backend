const express = require('express');
const router = express.Router();

const {body} = require('express-validator');

const {createContract,getAllContract,updateContract,deleteContract,projectContractCreate,getAllProjectContractWithRespectTouser} = require('../../controller/contract_controller');

//CRUD
router.post('/create-contract', createContract);
router.get('/get-contract',getAllContract);
router.patch('/update-contract',updateContract);
router.delete('/delete-contract',deleteContract);


router.post('/create-project-contract/:id',projectContractCreate);
router.get('/get-all-contract-user/:id',getAllProjectContractWithRespectTouser)

module.exports = router;