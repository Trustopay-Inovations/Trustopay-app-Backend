const { Connection, Disconnection } = require("../database/connect");
const URL = process.env.MONGO_CONN;
const otpless_client_Id = process.env.OTPLESS_CLIENT_ID;
const otpless_client_Secret = process.env.OTPLESS_CLIENT_SECRET;
const { Users } = require("../model/UserSchema");
const { Contract } = require("../model/ContractSchema");
const { validationResult, body } = require("express-validator");
const {otpVerification} = require('../helpers/otpValidate');
const {formFields} = require('../helpers/FormFields');
const passwordValidator = require("password-validator");
const crypto = require("crypto");
const bcrypt = require("bcrypt");
const uuid = require("uuid");
const jwt = require("jsonwebtoken");
// Set the encryption key and initialization vector (IV)
const key = crypto.randomBytes(32); // 256-bit key
const iv = crypto.randomBytes(16); // 128-bit IV
const cipher = crypto.createCipheriv("aes-256-cbc", key, iv);



const createContract =async (req,res) =>{
    const { trade_type, services, project_name, project_amount, project_deadline, sender, receiver } = req.body;
    try{
        Connection(URL);
    const contract = new Contract({ trade_type, services, project_name, project_amount, project_deadline, sender, receiver });
    await contract.save();
    res.status(201).json({ status:201,success:true, message: 'Contract created successfully' });
    }catch(err){
        console.log(err);
        res.status(400).json({
            status:400,
            success:false,
            error:`${err.message}`
        })
    }
};

const getAllContract =async (req,res) =>{
    try{
        Connection(URL);
        const contracts = await Contract.find();
        res.status(200).json({
            success:true,
            status:200,
            contracts});
    }catch(err){
        console.log(err);
        res.status(400).json({
            status:400,
            success:false,
            error:`${err.message}`
        })
    }
};
const updateContract =async (req,res) =>{
    try{
        Connection(URL);

    }catch(err){
        console.log(err);
        res.status(400).json({
            status:400,
            success:false,
            error:`${err.message}`
        })
    }
};
const deleteContract =async (req,res) =>{
    try{
        Connection(URL);

    }catch(err){
        console.log(err);
        res.status(400).json({
            status:400,
            success:false,
            error:`${err.message}`
        })
    }
};

const getContractForm = async(req,res) =>{
    console.log(formFields);
    try{    
        res.status(200).json({
            status:200,
            success:true,
            message:"form field fetched successfully",
            fields:formFields.fields
        })

    }catch(err){
        console.log(err);
        res.status(200).json({
            status:200,
            success:false,
            error:`${err.message}`
        })
    }
}

const projectContractCreate = async(req,res) =>{

    const { trade_type, services, project_name, project_amount, project_deadline, receiver } = req.body;
    const sender = req.params.id;

    try{
        Connection(URL);
        const contract_create = new Contract({ trade_type, services, project_name, project_amount, project_deadline, sender, receiver });
        const user_contract_create = await contract_create.save();
        if(user_contract_create){
            const{_id} = user_contract_create
            const insert_contract_id = await Users.findByIdAndUpdate({_id:sender},{$push:{user_contract_id:_id.toString()}},{new:true});
            res.status(201).json({ status:201,success:true, message: 'Contract created successfully',data:insert_contract_id });
        }else{
            console.log("contract is not created");
            res.status(401).json({ status:401,success:false, message: 'Contract not created :('});
        }
    }catch(err){
        console.log(err);
        res.status(400).json({
            status:400,
            success:false,
            error:`${err.message}`
        })
    }
};

const getAllProjectContractWithRespectToUser = async(req,res)=>{
    const sender = req.params.id;
    const receiver = req.query.receiver;
    let query = {}; // Initialize an empty query object

    if (sender) {
      // Prioritize car ID if provided (specific document retrieval)
      query.sender = sender;
    }
    if (sender && receiver) {
      // Filter by car_class if car ID is not provided
      query.sender = sender ;
      query.receiver = receiver;
     }
    
    try{
        Connection(URL);
        const user_data = await Contract.find(query);

        res.status(200).json({
            status:200,
            success:true,
            data:user_data
        });
    }catch(err){
        console.log(err.message);
        res.status(400).json({
            status:400,
            success:false,
            error:`${err.message}`
        });
    }
}


module.exports = {
createContract,
getAllContract,
updateContract,
deleteContract,
projectContractCreate,
getAllProjectContractWithRespectToUser,
getContractForm
}