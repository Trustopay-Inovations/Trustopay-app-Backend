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
const {generateContractId} = require('../helpers/generate_random_id')
const { extractUserIdAfterToken } = require("../middleware/config");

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
    const random_contract_id = generateContractId();
    const contract = new Contract({
      trade_type,
      services,
      project_name,
      project_amount,
      project_deadline,
      sender,
      receiver,
      contract_unique_id:random_contract_id
    });
    await contract.save();
    res.status(201).json({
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
const projectContractCreate = async (req, res) => {
  const errors = validationResult(req);
  const {
    trade_type,
    services,
    project_name,
    project_amount,
    project_deadline,
    project_description,
    receiver,
    map_data,
  } = req.body;
  const sender = req.params.id;
  let buyer;
  const project_deadline_in_date_format = new Date(project_deadline);
  buyer = sender;
  if (trade_type.toLowerCase() === "selling") {
    buyer = receiver;
  }

  if (!errors.isEmpty()) {
    res.status(400).json({
      status: 400,
      message: "Something went wrong!",
      error: errors,
    });
  } else {
    try {
      Connection(URL);
      const random_contract_id = generateContractId();
      const contract_create_query = {
        trade_type,
        services,
        project_name,
        project_amount,
        project_deadline: project_deadline_in_date_format,
        project_description,
        sender,
        receiver,
        buyer,
        map_data,
        contract_unique_id:random_contract_id
      };
      const contract_create = new Contract(contract_create_query);
      const user_contract_create = await contract_create.save();
      if (user_contract_create) {
        const { _id } = user_contract_create;

        //on sender side
        let user_contract_obj = {
          contract_id: _id,
          mutual_person: receiver,
          trade_type,
        };
        const sender_update = Users.findByIdAndUpdate(
          { _id: sender },
          { $push: { user_contracts: user_contract_obj } },
          { new: true }
        );
        //on receiver side
        let receiver_contract_obj = {
          contract_id: _id,
          mutual_person: sender,
          trade_type,
        };
        const receiver_update = Users.findByIdAndUpdate(
          { _id: receiver },
          { $push: { user_contracts: receiver_contract_obj } }
        );

        // Execute both updates in parallel
        const [insert_contract_id, insert_on_receiver] = await Promise.all([
          sender_update,
          receiver_update,
        ]);
        res.status(201).json({
          status: 201,
          success: true,
          message: "Contract created successfully",
          data: insert_contract_id,
        });
      } else {
        console.log("contract is not created");
        res.status(401).json({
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

const getProjectContractFromParams = async (req, res) => {
  const contract_id = req.params.id;
  try {
    Connection(URL);
    const contract_details = await Contract.findById({ _id: contract_id });
    res.status(200).json({
      status: 200,
      message: "contract fetched successfully",
      data: contract_details,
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
  };
  if (!errors.isEmpty()) {
    res.status(400).json({
      status: 400,
      message: "Something went wrong!",
      error: errors,
    });
  } else {
    try {
      Connection(URL);
      const exist_contract = await Contract.findById({ _id: contract_id });
      console.log("exist contract", exist_contract);
      if (!exist_contract) {
        console.log("contract not found or not exist");
        res.status(401).json({
          status: 401,
          success: false,
          message: `contract not exist or not founded`,
        });
      } else {
        const updated_contract = await Contract.findByIdAndUpdate(
          { _id: contract_id },
          update_query,
          { new: true }
        );
        if (updated_contract) {
          console.log("contract is successfully updated");
          res.status(201).json({
            status: 201,
            success: true,
            message: `contract is successfully updated:)`,
          });
        } else {
          console.log("contract not updated");
          res.status(409).json({
            status: 409,
            success: false,
            message: `contract not updated:(`,
          });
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
const updateContractAcceptanceStatus = async (req, res) => {
  const errors = validationResult(req);
  const contractId = req.params.id;
  const action_type = req.body.action_type;

  if (!errors.isEmpty()) {
    res.status(400).json({
      status: 400,
      message: "Something went wrong!",
      error: errors,
    });
  } else {
    try {
      // Perform update

      let contract_acceptance_status = [];
      let contract_invitation
      if (action_type === "ACCEPTED") {
        // updateFields = {
        //     $set: {
        //         "contract_acceptance_status.$[elem].status": true,
        //         "project_milestone_timeline.invitation_accept_by_user": true
        //     }
        // };
        // updateFields.arrayFilters = [{ "elem.contract_enum_name": "ACCEPTED" }];
        contract_acceptance_status.push(
          {
            contract_enum_name: "PENDING",
            status: false,
          },
          {
            contract_enum_name: "ACCEPTED",
            status: true,
          },
          {
            contract_enum_name: "DECLINED",
            status: false,
          }
        );
      }

      if (action_type === "DECLINED") {
        // updateFields = {
        //     $set: {
        //         "contract_acceptance_status.$[elem].status": true,
        //         "project_milestone_timeline.invitation_accept_by_user": false
        //     }
        // };
        // updateFields.arrayFilters = [{ "elem.contract_enum_name": "DECLINED" }];
        contract_acceptance_status.push(
          {
            contract_enum_name: "PENDING",
            status: false,
          },
          {
            contract_enum_name: "ACCEPTED",
            status: false,
          },
          {
            contract_enum_name: "DECLINED",
            status: true,
          }
        );
      }

      // console.log(contract_acceptance_status);

      // const updatedContract = await Contract.updateOne(
      //   {
      //     _id: contract_id,
      //     contract_acceptance_status: {
      //       $elemMatch: { contract_enum_name: action_type },
      //     },
      //   },
      //   {
      //     $set: {
      //       "contract_acceptance_status.$.status": true,
      //       "project_milestone_timeline.invitation_accept_by_user": true,
      //     },
      //   },
      //   { new: true }

      Connection(URL);
      const updatedContract = await Contract.findByIdAndUpdate(
        contractId,
        {
          $set: {
            contract_acceptance_status,
            "project_milestone_timeline.invitation_accept_by_user": true,
          },
        },
        { new: true }
      );
      console.log(updatedContract);

      if (!updatedContract) {
        return res.status(404).json({ message: "Contract not found" });
      }

      res.status(201).json({
        status: 201,
        message: "Contract updated successfully",
        contract: updatedContract,
      });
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
const updateSellerDeliveredProject = async (req, res) => {
  const errors = validationResult(req);
  const contract_id = req.params.contract_id;
  const action_type = req.body.action_type;
   
  if (!errors.isEmpty()) {
    res.status(400).json({
      status: 400,
      message: "Something went wrong!",
      error: errors,
    });
  } else {
    if(action_type === "SUCCESS"){
      try {
        Connection(URL);
        const updated_contract = await Contract.findByIdAndUpdate(
          { _id: contract_id },
          {$set:{"project_milestone_timeline.seller_delivered_project":true}},
          { new: true }
        );
        if (updated_contract) {
          console.log("Seller delivered is successfully updated");
          res.status(200).json({
            status: 200,
            success: true,
            message: `from Seller; contract is delivered and updated:)`,
          });
        } else {
          console.log("contract not updated");
          res.status(409).json({
            status: 409,
            success: false,
            message: `contract not updated:(`,
          });
        }
    } catch (err) {
      console.log("error in catch -->", err.message);
      res.status(400).json({
        status: 400,
        success: false,
        error: `${err}`,
      });
    }
    }else{
      console.log("contract delivered fail from seller");
      res.status(400).json({
        status: 400,
        success: false,
        message: `contract delivered fail from seller`,
      });
    }
  
  }
};
const updateBuyerConfirmDeliveredProject = async (req, res) => {
  const errors = validationResult(req);
  const contract_id = req.params.contract_id;
  const action_type = req.body.action_type;

  if (!errors.isEmpty()) {
    res.status(400).json({
      status: 400,
      message: "Something went wrong!",
      error: errors,
    });
  } else {
    if(action_type === "SUCCESS"){
    try {
      Connection(URL);
      const updated_contract = await Contract.findByIdAndUpdate(
        { _id: contract_id },
        {$set:{"project_milestone_timeline.buyer_confirms_delivery":true}},
        { new: true }
      );
      if (updated_contract) {
        console.log("from Buyer contract is successfully confirmed delivered");
        res.status(200).json({
          status: 200,
          success: true,
          message: `from Buyer contract is successfully confirmed delivered:)`,
        });
      } else {
        console.log("contract not updated");
        res.status(409).json({
          status: 409,
          success: false,
          message: `contract not updated:(`,
        });
      }
  } catch (err) {
    console.log("error in catch -->", err.message);
    res.status(400).json({
      status: 400,
      success: false,
      error: `${err}`,
    });
  }
}else{
  console.log("contract delivered confirmed fail from buyer");
  res.status(400).json({
    status: 400,
    success: false,
    message: `contract delivered confirms fail from buyer`,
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
  updateProjectContractWithRespectToUser,
  updateContractAcceptanceStatus,
  updateSellerDeliveredProject,
  updateBuyerConfirmDeliveredProject
};
