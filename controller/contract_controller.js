const { Connection, Disconnection } = require("../database/connect");
const URL = process.env.MONGO_CONN;
const otpless_client_Id = process.env.OTPLESS_CLIENT_ID;
const otpless_client_Secret = process.env.OTPLESS_CLIENT_SECRET;
const { Users } = require("../model/UserSchema");
const { Contract } = require("../model/ContractSchema");
const { validationResult, body } = require("express-validator");
const { formFields } = require("../helpers/FormFields");
const passwordValidator = require("password-validator");
const crypto = require("crypto");
const bcrypt = require("bcrypt");
const uuid = require("uuid");
const jwt = require("jsonwebtoken");
// Set the encryption key and initialization vector (IV)
const key = crypto.randomBytes(32); // 256-bit key
const iv = crypto.randomBytes(16); // 128-bit IV
const cipher = crypto.createCipheriv("aes-256-cbc", key, iv);

const createContract = async (req, res) => {
  const {
    trade_type,
    services,
    project_name,
    project_amount,
    project_deadline,
    sender,
    receiver,
  } = req.body;
  try {
    Connection(URL);
    const contract = new Contract({
      trade_type,
      services,
      project_name,
      project_amount,
      project_deadline,
      sender,
      receiver,
    });
    await contract.save();
    res
      .status(201)
      .json({
        status: 201,
        success: true,
        message: "Contract created successfully",
      });
  } catch (err) {
    console.log(err);
    res.status(400).json({
      status: 400,
      success: false,
      error: `${err.message}`,
    });
  }
};

const getAllContract = async (req, res) => {
  try {
    Connection(URL);
    const contracts = await Contract.find();
    res.status(200).json({
      success: true,
      status: 200,
      contracts,
    });
  } catch (err) {
    console.log(err);
    res.status(400).json({
      status: 400,
      success: false,
      error: `${err.message}`,
    });
  }
};
const updateContract = async (req, res) => {
  try {
    Connection(URL);
  } catch (err) {
    console.log(err);
    res.status(400).json({
      status: 400,
      success: false,
      error: `${err.message}`,
    });
  }
};
const deleteContract = async (req, res) => {
  try {
    Connection(URL);
  } catch (err) {
    console.log(err);
    res.status(400).json({
      status: 400,
      success: false,
      error: `${err.message}`,
    });
  }
};

const getContractForm = async (req, res) => {
  // console.log(formFields);
  try {
    res.status(200).json({
      status: 200,
      success: true,
      message: "form field fetched successfully",
      fields: formFields.fields,
    });
  } catch (err) {
    console.log(err);
    res.status(200).json({
      status: 200,
      success: false,
      error: `${err.message}`,
    });
  }
};

const projectContractCreate = async (req, res) => {
  const errors = validationResult(req);
  const {
    trade_type,
    services,
    project_name,
    project_amount,
    project_deadline,
    receiver,
  } = req.body;
  const sender = req.params.id;
  const project_deadline_in_date_format = new Date(project_deadline);

  if (!errors.isEmpty()) {
    res.status(400).json({
      status:400,  
      message: "Something went wrong!",
      error: errors,
    });
  } else {
    try {
      Connection(URL);
      const contract_create = new Contract({
        trade_type,
        services,
        project_name,
        project_amount,
        project_deadline: project_deadline_in_date_format,
        sender,
        receiver,
      });
      const user_contract_create = await contract_create.save();
      if (user_contract_create) {
        const { _id } = user_contract_create;

        //on sender side
        let user_contract_obj = { contract_id: _id, mutual_person: receiver, trade_type};
        const sender_update =  Users.findByIdAndUpdate(
          { _id: sender },
          { $push: { user_contracts: user_contract_obj } },
          { new: true }
        );
        //on receiver side
        let receiver_contract_obj = { contract_id: _id, mutual_person: sender, trade_type };
        const receiver_update = Users.findByIdAndUpdate(
          {_id:receiver},
          {$push: {user_contracts:receiver_contract_obj}}
        );

        // Execute both updates in parallel
        const [insert_contract_id, insert_on_receiver] = await Promise.all([sender_update, receiver_update]);
        res
          .status(201)
          .json({
            status: 201,
            success: true,
            message: "Contract created successfully",
            data: insert_contract_id,
          });
      } else {
        console.log("contract is not created");
        res
          .status(401)
          .json({
            status: 401,
            success: false,
            message: "Contract not created :(",
          });
      }
    } catch (err) {
      console.log(err);
      res.status(400).json({
        status: 400,
        success: false,
        error: `${err.message}`,
      });
    }
  }
};

const getProjectContractFromParams = async(req,res) =>{
  const contract_id = req.params.id;
  try{
    Connection(URL);
    const contract_details = await Contract.findById({_id:contract_id});
    res.status(200).json({
      status:200,
      message:"contract fetched successfully",
      data:contract_details
    })
  }catch(err){
    console.log(err);
      res.status(400).json({
        status: 400,
        success: false,
        error: `${err.message}`,
      });
  }
};
const getAllProjectContractWithRespectToUser = async (req, res) => {
  const sender = req.params.id;
  const receiver = req.query.receiver;
  let query = {}; // Initialize an empty query object

  if (sender) {
    query.sender = sender;
  }
  if (sender && receiver) {
    query.sender = sender;
    query.receiver = receiver;
  }

  try {
    Connection(URL);
    const user_data = await Contract.find(query);

    res.status(200).json({
      status: 200,
      success: true,
      data: user_data,
    });
  } catch (err) {
    console.log(err.message);
    res.status(400).json({
      status: 400,
      success: false,
      error: `${err.message}`,
    });
  }
};
const getAllProjectContractWithRespectToReceiver = async (req, res) => {
  const receiver = req.params.id;
  const sender = req.query.sender;
  let query = {}; // Initialize an empty query object

  if (receiver) {
    query.receiver = receiver;
  }
  if (receiver && sender) {
    query.receiver = receiver;
    query.sender = sender;
  }

  try {
    Connection(URL);
    const user_data = await Contract.find(query);

    res.status(200).json({
      status: 200,
      success: true,
      data: user_data,
    });
  } catch (err) {
    console.log(err.message);
    res.status(400).json({
      status: 400,
      success: false,
      error: `${err.message}`,
    });
  }
};
const getAllProjectContractWithRespectToUserFriend = async(req,res) =>{
    const user_id = req.params.id;

  try{
    Connection(URL);
    const user_data = await Users.findById({_id:user_id});
    console.log(user_data);
    const {user_contracts} = user_data;
    if(user_contracts.length>0){
      let contract_obj_id = [];
      for(let i = 0; i<user_contracts.length;i++){
         contract_obj_id[i].contract_id = user_contracts[0].contract_id;
      };

    }else{
      console.log("no contract is there")
    }
    
  } catch (err) {
    console.log(err.message);
    res.status(400).json({
      status: 400,
      success: false,
      error: `${err.message}`,
    });
  }
}
const updateProjectContractWithRespectToUser = async (req, res) => {
  const errors = validationResult(req);
  const contract_id = req.params.id;
  const {
    trade_type,
    services,
    project_name,
    project_amount,
    project_deadline,
    receiver,
  } = req.body;
  const update_query = {
    trade_type,
    services,
    project_name,
    project_amount,
    project_deadline,
    receiver,
  }
  if (!errors.isEmpty()) {
    res.status(400).json({
      status:400,  
      message: "Something went wrong!",
      error: errors,
    });
  } else {
    try {

        Connection(URL);
        const exist_contract = await Contract.findById({_id:contract_id});
        console.log("exist contract", exist_contract);
        if(!exist_contract){
            console.log("contract not found or not exist");
            res.status(401).json({
                status:401,
                success:false,
                message:`contract not exist or not founded`
            })
        }else{
            const updated_contract = await Contract.findByIdAndUpdate({_id:contract_id},update_query,{new:true});
            if(updated_contract){
                console.log("contract is successfully updated");
                res.status(201).json({
                    status:201,
                    success:true,
                    message:`contract is successfully updated:)`
                });
            }else{
                console.log("contract not updated");
            res.status(409).json({
                status:409,
                success:false,
                message:`contract not updated:(`
            })
            }
        }

    } catch (err) {
      console.log("error in catch -->", err.message);
      res.status(400).json({
        status: 400,
        success: false,
        error: `${err}`,
      });
    }
  }
};

module.exports = {
  createContract,
  getAllContract,
  updateContract,
  deleteContract,
  projectContractCreate,
  getProjectContractFromParams,
  getAllProjectContractWithRespectToUser,
  getAllProjectContractWithRespectToReceiver,
  getAllProjectContractWithRespectToUserFriend,
  getContractForm,
  updateProjectContractWithRespectToUser,
};
