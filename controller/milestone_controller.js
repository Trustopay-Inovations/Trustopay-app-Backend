const { Connection, Disconnection } = require("../database/connect");
const URL = process.env.MONGO_CONN;
const { Users } = require("../model/user.model");
const { Contract } = require("../model/contract.model");
const { Milestone } = require("../model/milestone.model");
const { MilestoneContract } = require("../model/milestonecontract.model");
const { generateContractId } = require("../helpers/generate_random_id");
const { extractUserIdAfterToken } = require("../middleware/config");
const { validationResult } = require("express-validator");
const mongoose = require("mongoose");
const ADMIN_APPROVAL = process.env.ADMIN_APPROVAL;
const ADMIN_PAYMENT_APPROVAL = process.env.ADMIN_PAYMENT_APPROVAL;
const ADMIN_PAN_ID = process.env.ADMIN_PAN_ID;
const {
  payoutCommisionFromTrustopay,
} = require("../helpers/commission");
const { getAuthToken } = require("../controller/auth_controller");
const axios = require("axios");

const API_URL_FOR_PAYMENT_REQUEST_OF_SUBSPACE =
  process.env.API_URL_FOR_PAYMENT_REQUEST_OF_SUBSPACE;
const API_URL_FOR_BANK_PAYOUT_REQUEST_OF_SUBSPACE =
  process.env.API_URL_FOR_BANK_PAYOUT_REQUEST_OF_SUBSPACE;
const API_URL_FOR_VERIFY_PAYMENT_STATUS_OF_SUBSPACE =
  process.env.API_URL_FOR_VERIFY_PAYMENT_STATUS_OF_SUBSPACE;
const API_URL_FOR_PAYMENT_REQUEST_INTENT_OF_SUBSPACE =
  process.env.API_URL_FOR_PAYMENT_REQUEST_INTENT_OF_SUBSPACE;

const createMilestone = async (req, res) => {
  const {
    trade_type,
    services,
    project_name,
    project_amount,
    project_deadline,
    sender,
    receiver,
    milestones,
  } = req.body;
  if (!milestones || !Array.isArray(milestones) || milestones.length === 0) {
    return res.status(400).json({
      status: 400,
      success: false,
      message: "At least one milestone should be provided.",
    });
  }
  try {
    if (mongoose.connection.readyState === 0) {
      Connection(URL);
    }
    const random_contract_id = generateContractId();
    const project_deadline_in_date_format = new Date(project_deadline);
    // Validate that at least one milestone is provided

    const contract = new Contract({
      trade_type,
      services,
      project_name,
      project_amount,
      project_deadline: project_deadline_in_date_format,
      sender,
      receiver,
      contract_unique_id: random_contract_id,
    });
    const milestone_create = new Milestone({
      contract_id: contract._id,
      milestone: milestones,
    });
    // Store the milestone ID in the contract
    // contract.milestone_id = contract.milestone_id || ''; // Ensure milestones is an array
    contract.milestone_id = milestone_create._id || ""; // Add the milestone ID

    console.log(`Contract : ${contract}`);
    console.log(`Milestone : ${milestone_create}`);

    await contract.save();
    await milestone_create.save();
    res.status(201).json({
      status: 201,
      success: true,
      message: "Milestone created successfully",
    });
  } catch (error) {
    console.log(`Error in catch :${error}`);
    res.status(400).json({
      status: 400,
      success: false,
      error: `${error.message}`,
    });
  }
};
const getAllMilestone = async (req, res) => {
  const milestone_id = req.params.milestone_id;
  let query = {}; // Initialize an empty query object

  if (milestone_id) {
    // Prioritize Milestone ID if provided (specific document retrieval)
    query._id = new mongoose.Types.ObjectId(milestone_id);
  }
  //  else if (contract_id) {
  //   // Filter by contract_id if contract ID is not provided
  //   query.contract_id = contract_id;
  // }
  try {
    Connection(URL);
    const milestone_data = await Milestone.find(query);
    console.log("milestone_data-->", milestone_data);
    if (!milestone_data.length && !milestone_id) {
      // Handle case where no milestone are found and no ID was provided (return all milestone)
      return res.status(200).json({
        status: 200,
        milestone: [],
        message:
          "No Milestone found. Please refine your search or use the /all-milestone-fetch endpoint to get all cars.",
      });
    }
    // res.status(200).send({ status: 200, milestone_data, message: "Car Fetched Successfully :)" });
    res.status(200).json({
      status: 200,
      milestone_data,
      message: milestone_id
        ? `milestone with respect to ID ${milestone_id} fetched successfully :)`
        : "All milestone fetched successfully :)",
    });
  } catch (error) {
    console.log("Error in catch block-->", error);
    res.status(400).json({
      status: 400,
      success: false,
      error: `${error.message}`,
    });
  }
};
const updateMilestone = async (req, res) => {
  const milestone_id = req.query.milestone_id;
  try {
    Connection(URL);
    const updated_milestone = await Milestone.findByIdAndUpdate(
      milestone_id,
      req.body,
      { new: true }
    );
    console.log("Milestone updated successfully-->", updated_milestone);
    // await Disconnection(URL);
    res.status(201).json({
      status: 201,
      data: updated_milestone,
      message: "Milestone updated successfully :)",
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
const deleteMilestone = async (req, res) => {
  const milestone_id = req.query.milestone_id;
  try {
    Connection(URL);
    const deleted_milestone = await Milestone.findByIdAndDelete(milestone_id);
    // await Disconnection(URL);
    if (deleted_milestone !== null) {
      console.log("Milestone deleted successfully-->", deleted_milestone);
      res.status(200).json({
        status: 200,
        deleted_data: deleted_milestone,
        message: "Milestone deleted successfully :)",
      });
    } else {
      console.log("Milestone not exist-->", deleted_milestone);
      res.status(204).json({
        status: 204,
        deleted_data: deleted_milestone,
        message: "Milestone not exist",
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
};

const milestoneContractCreate = async (req, res) => {
  const errors = validationResult(req);
  const {
    trade_type,
    services,
    project_name,
    project_description,
    map_data,
    receiver,
    milestones,
  } = req.body;

  if (!trade_type) {
    return res
      .status(400)
      .json({ status: 400, success: false, message: "Trade type is required" });
  }

  if (!services) {
    return res
      .status(400)
      .json({ status: 400, success: false, message: "Services are required" });
  }

  if (!project_name) {
    return res
      .status(400)
      .json({
        status: 400,
        success: false,
        message: "Project name is required",
      });
  }

  if (!project_description) {
    return res
      .status(400)
      .json({
        status: 400,
        success: false,
        message: "Project description is required",
      });
  }

  if (!receiver) {
    return res
      .status(400)
      .json({ status: 400, success: false, message: "Receiver is required" });
    }

  const sender = req.user._id;
  const receiver_exist = await Users.findById(receiver);
  const sender_exist = await Users.findById(sender);

  if (!receiver_exist) {
    return res.status(404).json({
      status: 404,
      success: false,
      message: "Receiver not found",
    });
  }
  if (!sender_exist) {
    return res.status(404).json({
      status: 404,
      success: false,
      message: "Sender not found",
    });
  }

  let buyer, seller;
  let send_notify_to_buyer = false;

  if (!milestones || !Array.isArray(milestones) || milestones.length === 0) {
    return res.status(400).json({
      status: 400, 
      success: false,
      message: "At least one milestone should be provided.",
    });
  }

  switch (trade_type.toLowerCase()) {
    case "selling":
      buyer = new mongoose.Types.ObjectId(receiver);
      seller = new mongoose.Types.ObjectId(sender); 
      send_notify_to_buyer = true;
      break;
    case "buying":
      buyer = new mongoose.Types.ObjectId(sender);
      seller = new mongoose.Types.ObjectId(receiver);
      send_notify_to_buyer = false;
      break;
    default:
      return res.status(400).json({
        status: 400,
        success: false, 
        message: "Invalid trade type",
      });
  }

  if (!errors.isEmpty()) {
    console.log(`missing field `, errors);
    res.status(400).json({
      status: 400,
      message: "Something went wrong!",
      error: errors,
    });
  } else {
    try {
      Connection(URL);
      

      let total = 0;

      const invalidMilestones = milestones.filter(
        (number) =>
          number.milestone_amount && typeof number.milestone_amount !== "number"
      );

      if (invalidMilestones.length > 0) {
        return res.status(400).json({
          status: 400,
          success: false,
          message: "Milestone amount should be a valid number",
        });
      }

      const validationErrors = [];

      // Iterate through each milestone to validate and initialize fields
      milestones.forEach((milestone) => {
        // Validate milestone title
        if (
          !milestone.hasOwnProperty("title") ||
          milestone.title === null ||
          milestone.title === ""
        ) {
          validationErrors.push("Milestone title is required");
        }

        // Validate milestone start date
        if (
          !milestone.hasOwnProperty("milestone_start_date") ||
          milestone.milestone_start_date === null ||
          milestone.milestone_start_date === ""
        ) {
          validationErrors.push("Milestone start date is required");
        }

        // Validate milestone due date
        if (
          !milestone.hasOwnProperty("milestone_due_date") ||
          milestone.milestone_due_date === null ||
          milestone.milestone_due_date === ""
        ) {
          validationErrors.push("Milestone due date is required");
        }

        // Validate milestone amount
        if (
          !milestone.hasOwnProperty("milestone_amount") ||
          milestone.milestone_amount === null ||
          milestone.milestone_amount === "" ||
          milestone.milestone_amount < 100
        ) {
          validationErrors.push(
            "Milestone amount is required and should be at least 100"
          );
        }

        // Check if milestone amount is a valid number and add to total
        if (typeof milestone.milestone_amount === "number") {
          total += milestone.milestone_amount;
        } else {
          validationErrors.push("Milestone amount should be a valid number");
        }

        // Initialize milestone status fields
        milestone.delivered_by_seller = false; // Indicates if the seller has delivered the milestone
        milestone.delivery_confirmed_by_buyer = false; // Indicates if the buyer has confirmed the delivery
        milestone.payment_released = false; // Indicates if the payment has been released
        milestone.payment_released_date = null; // Date when the payment was released
      });

      const project_amount = total;

      if (project_amount < 200 || project_amount > 9900000) {
        validationErrors.push(
          "Project amount should be between 200 and 9900000"
        );
      }

      if (validationErrors.length > 0) {
        return res.status(400).json({
          status: 400,
          success: false,
          message: validationErrors.join(", "),
        });
      }

      // Find the farthest milestone_due_date
      let project_deadline_in_date_format = new Date(
        Math.max(
          ...milestones.map(
            (milestone) => new Date(milestone.milestone_due_date)
          )
        )
      );

      const istTime = new Date().toLocaleString("en-US", {
        timeZone: "Asia/Kolkata",
        hour12: false,
        iso: "extended",
      });

      const random_contract_id = generateContractId();
      const istTimeFormatted = new Date(istTime).toISOString();
      const contract_create_query = {
        trade_type,
        services,
        project_name,
        project_amount,
        project_deadline: project_deadline_in_date_format,
        project_description,
        map_data,
        sender: new mongoose.Types.ObjectId(sender),
        receiver: new mongoose.Types.ObjectId(receiver),
        buyer,
        seller, 
        contract_unique_id: random_contract_id,
        contract_created: istTimeFormatted,
      };

      // const receiver_data = await Users.findById({ _id: receiver });
      // const sender_data = await Users.findById({ _id: sender });
      // console.log("fcm-token-->",sender_data);
      // console.log(contract_create_query);

      const contract_create = new Contract(contract_create_query);
      const milestone_create = new Milestone({
        contract_id: contract_create._id,
        milestone: milestones,
      });
      // Store the milestone ID in the contract
      // contract.milestone_id = contract.milestone_id || ''; // Ensure milestones is an array
      // contract_create.milestone_id=(milestone_create._id) || ''; // Add the milestone ID

      console.log(`Contract : ${contract_create}`);
      console.log(`Milestone : ${milestone_create}`);

      const milestone_contract_create = await milestone_create.save();
      contract_create.milestone_id = milestone_contract_create._id; // Set the milestone ID
      const user_contract_create = await (
        await contract_create.save()
      ).populate({ path: "milestone_id" });
      console.log(user_contract_create);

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
        // console.log(sender_update);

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

        // console.log(receiver_update);

        // Execute both updates in parallel
        const [insert_contract_id, insert_on_receiver] = await Promise.all([
          sender_update,
          receiver_update,
        ]);

        // if( receiver_data || sender_data){
        //     const {fcm_token: receiver_token,username:reciever_username} = receiver_data
        //     const {fcm_token: sender_token,username:sender_username} = sender_data

        //      if(sender_token || receiver_token){
        //     // console.log("pres pres");
        //        let firebase_data = {
        //           screenId:_id.toString(),
        //           screen:"ContractScreen"
        //        };
        //        // Notification messages
        //       // const senderMessage = `Contract created successfully and sent to ${reciever_username}`;
        //       const receiverMessage = `${sender_username} wants to create a contract with you for the project ${project_name}. Please review and respond.`;

        //        // Send notifications
        //        //     const response_from_firebase = await Promise.all([
        //         // sendNotificationFromFirebase(sender_token, project_name,senderMessage,firebase_data),
        //         //     ]);
        //         const response_from_firebase = await sendNotificationFromFirebase(receiver_token, project_name,receiverMessage,firebase_data);
        //      console.log("in return from firebase -->",response_from_firebase);
        //        }
        //     }
        const { user_contracts } = insert_contract_id;
        res.status(201).json({
          status: 201,
          success: true,
          message: "Milestone Contract created successfully",
          data: user_contract_create,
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
const getMilestoneContractFromParams = async (req, res) => {
  const milestone_id = req.params.milestone_id;
  try {
    Connection(URL);
    const milestone_contract_details = await Milestone.findById({
      _id: milestone_id,
    });
    res.status(200).json({
      status: 200,
      message: "Milestone contract fetched successfully",
      data: milestone_contract_details,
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
const getAllMilestoneContractWithRespectToReceiver = async (req, res) => {
  const receiver = req.params.receiver_id;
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
    const user_contract_data = await Contract.find(query).populate({
      path: "milestone_id",
    });
    // const {milestone_id} = user_contract_data;
    // const milestone_contract_data = await Milestone.findById(milestone_id);
    const milestones = user_contract_data.map(
      (contract) => contract.milestone_id
    );

    res.status(200).json({
      status: 200,
      success: true,
      data: milestones,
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
const updateMilestoneContractWithRespectToUser = async (req, res) => {
  const errors = validationResult(req);
  const contract_id = req.params.contract_id;
  const {
    trade_type,
    services,
    project_name,
    project_amount,
    project_deadline,
    receiver,
    milestones,
  } = req.body;
  const project_deadline_in_date_format = new Date(project_deadline);
  const update_query = {
    trade_type,
    services,
    project_name,
    project_amount,
    project_deadline: project_deadline_in_date_format,
    receiver,
    milestones,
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
      const exist_contract = await Contract.findById(contract_id).populate({
        path: "milestone_id",
      });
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
          contract_id,
          update_query,
          { new: true }
        );
        // Update the milestone document
        const updated_milestone = await Milestone.findByIdAndUpdate(
          exist_contract.milestone_id._id, // Use the populated milestone ID
          { milestone: milestones }, // Update the milestones field
          { new: true }
        );

        console.log("updated-milestone--->", updated_milestone);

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

const updateSellerDeliveredOfMilestone = async (req, res) => {
  const errors = validationResult(req);
  const milestone_id = req.params.milestone_id;
  const milestone_index = req.params.milestone_index;
  const action_type = req.body.action_type;

  // console.log(milestone_index)
  if (!errors.isEmpty()) {
    res.status(400).json({
      status: 400,
      message: "Something went wrong!",
      error: errors,
    });
  } else {
    if (action_type === "SUCCESS") {
      try {
        Connection(URL);
        // const updated_contract = await Contract.findByIdAndUpdate(
        //   { _id: contract_id },
        //   {$set:{"project_milestone_timeline.seller_delivered_project":true}},
        //   { new: true }
        // );

        // console.log(milestone_object_id);

        //coverting the milestone ID into ObjectId for the mongodb operation
        const milestone_object_id =
          mongoose.Types.ObjectId.createFromHexString(milestone_id);

        const updated_milestone = await Milestone.updateOne(
          {
            _id: milestone_object_id,
            milestone: {
              $elemMatch: { milestone_index: Number(milestone_index) },
            },
          },
          { $set: { "milestone.$.delivered_by_seller": true } },
          { arrayFilters: [{ "milestone.milestone_index": request_index }] }
        );
        // console.log(updated_milestone);

        if (updated_milestone) {
          // const {buyer,seller,project_name} = updated_contract;
          // const seller_data  = await Users.findById({_id:seller});
          // const buyer_data  = await Users.findById({_id:buyer});

          //     if(seller_data || buyer_data){

          //       const {fcm_token: seller_token,username:seller_username} = seller_data;
          //       const {fcm_token: buyer_token,username:buyer_username} = buyer_data;
          //   if( buyer_token){
          //     //firebase notification
          //     let buyerMessage;
          //     let firebase_data = {
          //       screenId:contract_id,
          //       screen:"ContractScreen"

          //     };
          //     // sellerMessage = `Congratulations! Your project has been successfully submitted to the ${buyer_username} .`
          //     buyerMessage= `${seller_username} has submitted the work for the project "${project_name}". Please review it and confirm if everything is good.`;
          //     const response_from_firebase = await sendNotificationFromFirebase(buyer_token, project_name,buyerMessage,firebase_data);
          //     console.log("in return from firebase -->",response_from_firebase);
          // // Send notifications
          // // const response_from_firebase = await Promise.all([
          // //   sendNotificationFromFirebase(seller_token, project_name,sellerMessage,firebase_data),
          // // ]);
          //   }
          //       }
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
    } else {
      console.log("contract delivered fail from seller");
      res.status(400).json({
        status: 400,
        success: false,
        message: `contract delivered fail from seller`,
      });
    }
  }
};
const updateBuyerConfirmDeliveredMilestone = async (req, res) => {
  const errors = validationResult(req);
  const milestone_id = req.params.milestone_id;
  const milestone_index = req.params.milestone_index;
  const action_type = req.body.action_type;

  if (!errors.isEmpty()) {
    res.status(400).json({
      status: 400,
      message: "Something went wrong!",
      error: errors,
    });
  } else {
    if (action_type === "SUCCESS") {
      try {
        Connection(URL);
        // const updated_contract = await Contract.findByIdAndUpdate(
        //   { _id: contract_id },
        //   {$set:{"project_milestone_timeline.buyer_confirms_delivery":true}},
        //   { new: true }
        // );

        //coverting the milestone ID into ObjectId for the mongodb operation
        const milestone_object_id =
          mongoose.Types.ObjectId.createFromHexString(milestone_id);

        const updated_milestone = await Milestone.updateOne(
          {
            _id: milestone_object_id,
            milestone: {
              $elemMatch: { milestone_index: Number(milestone_index) },
            },
          },
          { $set: { "milestone.$.delivery_confirmed_by_buyer": true } }
        );
        console.log(updated_milestone);

        if (updated_milestone) {
          // const {buyer,seller,project_name} = updated_contract;
          // const seller_data  = await Users.findById({_id:seller});
          // const buyer_data  = await Users.findById({_id:buyer});

          // if(seller_data || buyer_data){

          //   const {fcm_token: seller_token,username:seller_username} = seller_data
          //   const {fcm_token: buyer_token,username:buyer_username} = buyer_data
          //   if(seller_token){
          //     //firebase notification
          //   console.log("from Buyer contract is successfully confirmed delivered");
          //   let sellerMessage;
          //   let firebase_data = {
          //     screenId:contract_id,
          //     screen:"ContractScreen"

          //   };
          //   sellerMessage= `${buyer_username} has confirmed the delivery of "${project_name}". You can withdraw your payment.`;
          //   const response_from_firebase = await sendNotificationFromFirebase(seller_token, project_name,sellerMessage,firebase_data);
          //   console.log("in return from firebase -->",response_from_firebase);

          //   }
          // }
          res.status(200).json({
            status: 200,
            success: true,
            message: `from Buyer milestone contract is successfully confirmed delivered:)`,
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
    } else {
      console.log("contract delivered confirmed fail from buyer");
      res.status(400).json({
        status: 400,
        success: false,
        message: `contract delivered confirms fail from buyer`,
      });
    }
  }
};
const updateMilestoneAchievement = async (req, res) => {
  const errors = validationResult(req);
  const milestone_id = req.params.milestone_id;
  const operation = req.body.operation;
  const bank_id = req.body.bank_id;
  //task
  //params -> milestone-id
  //body->user request that it is confirmed or not
  //milestone data fetch with the help of milestone-id
  //decide the role and according to the role condition
  //run the loop for checking the variables of array milestone;
  //check the delivered by seller and delivered_confirmed_by_buyer is true or false into the array of milestone[]
  //run the loop step-by-step for the buyer and seller;
  //for buyer - check the delivered_confirmed_by_buyer is false into first to last object; if the condition becomes true then we notice or store the milestone_index to some variable and then break the loop and thus we can update the variable through query
  //similarly for seller also

  if (!errors.isEmpty()) {
    res.status(400).json({
      status: 400,
      message: "Something went wrong!",
      error: errors.errors,
    });
  } else {
    try {
      // Establish database connection
      Connection(URL);
      // Check if milestone contract data exists
      const fetched_milestone_data = await Milestone.findById(
        milestone_id
      ).populate({ path: "contract_id" });

      //  console.log(`fetched milestone data-->${fetched_milestone_data}`);
      if (!fetched_milestone_data || !fetched_milestone_data.contract_id) {
        return res.status(404).json({
          status: 404,
          success: false,
          message: "No contract found for the given milestone.",
        });
      }

      let role = "NONE";
      let buyer_milestone_index = 1;
      let seller_milestone_index = 1;
      let operation_success = false;
      const user_id_from_request = req.user._id;
      console.log(`user-id from request.user -->${user_id_from_request}`);

      //  console.log(fetched_milestone_data.contract_id.buyer.equals(user_id_from_request),fetched_milestone_data.contract_id.seller.equals(user_id_from_request));

      // Check if user is authorized to update the milestone & Role decide
      if (
        !fetched_milestone_data.contract_id.buyer.equals(
          user_id_from_request
        ) &&
        !fetched_milestone_data.contract_id.seller.equals(user_id_from_request)
      ) {
        return res.status(404).json({
          status: 402,
          success: false,
          data: null,
          message: "You are not authorized to update this milestone.",
        });
      } else {
        const identified_buyer_id =
          fetched_milestone_data.contract_id.buyer.toString();
        // console.log(identified_buyer_id);

        if (user_id_from_request == identified_buyer_id) {
          role = "BUYER";
        } else {
          role = "SELLER";
        }
      }

      //loop for confirmation of seller
      for (let i = 0; i < fetched_milestone_data.milestone.length; i++) {
        const milestone = fetched_milestone_data.milestone[i];
        // console.log(`milestone in loop --> ${JSON.stringify(milestone)}`);

        const milestone_index_for_seller = i + 1;
        if (milestone.delivered_by_seller === false) {
          // If the seller has not delivered, store the milestone index
          seller_milestone_index = milestone_index_for_seller;
          console.log("seller milestone index-->", seller_milestone_index);
          break;
          // Update the variable through query as needed for seller
          // ... your update logic here ...
        }
        seller_milestone_index = i + 1;
      }

      //loop for confirmation of buyer
      for (let i = 0; i < fetched_milestone_data.milestone.length; i++) {
        const milestone = fetched_milestone_data.milestone[i];
        // Check for buyer's confirmation and seller's delivery in a single loop
        // console.log(milestone.delivery_confirmed_by_buyer === false, i);

        const milestone_index_for_buyer = i + 1;
        if (milestone.delivery_confirmed_by_buyer === false) {
          // If the buyer has not confirmed delivery, store the milestone index
          console.log(`buyer milestone index`, buyer_milestone_index);
          buyer_milestone_index = milestone_index_for_buyer;
          break;
        }
        buyer_milestone_index = i + 1;
      }

      console.log(
        `buyer milestone index--> ${buyer_milestone_index} , seller milestone index-${seller_milestone_index}, role-${role}`
      );
      const milestone_object_id =
        mongoose.Types.ObjectId.createFromHexString(milestone_id);

      // Now i have both contract and milestone data

      //  // Check if milestone data exists
      //  if (fetched_milestone_data.milestone.length ) {
      //    return res.status(404).json({
      //      status: 404,
      //      data: null,
      //      message: "Milestone index not found.",
      //    });
      //  }

      switch (role) {
        case "BUYER":
          // Buyer can only update delivery_confirmed_by_buyer
          //coverting the milestone ID into ObjectId for the mongodb operation
          {
            //first checking the delivered_by_seller is true or not
            if (
              !fetched_milestone_data ||
              !fetched_milestone_data.milestone[buyer_milestone_index - 1]
                .delivered_by_seller
            ) {
              return res.status(409).json({
                status: 409,
                success: false,
                message:
                  "The milestone has not been delivered by the seller yet.",
              });
            }

            const updated_milestone = await Milestone.updateOne(
              {
                _id: milestone_object_id,
                milestone: {
                  $elemMatch: {
                    milestone_index: Number(buyer_milestone_index),
                  },
                },
              },
              { $set: { "milestone.$.delivery_confirmed_by_buyer": true } }
            );
            if (updated_milestone) {
              operation_success = true;
            } else {
              operation_success = false;
            }
          }
          break;

        case "SELLER":
          // seller can update deleverd_by_seller && relese Payment
          if (operation == "DELIVERED") {
            //check 1st milestone then do direct delivered for the seller becomes true, and for 2nd,3rd,and so on milestone-->first milestone delivery cnfirm by buyer is or not

            // Check if the current milestone is the first one
            const current_milestone_index = seller_milestone_index; // Assuming this is the index of the current milestone
            if (current_milestone_index === 1) {
              // For the first milestone, directly mark it as delivered
              const updated_milestone = await Milestone.updateOne(
                {
                  _id: milestone_object_id,
                  milestone: {
                    $elemMatch: { milestone_index: current_milestone_index },
                  },
                },
                { $set: { "milestone.$.delivered_by_seller": true } }
              );

              if (updated_milestone) {
                operation_success = true;
              } else {
                operation_success = false;
              }
            } else {
              // For subsequent milestones, check if the previous milestone is confirmed by the buyer
              const previous_milestone =
                fetched_milestone_data.milestone[current_milestone_index - 2];
              // console.log(previous_milestone);

              if (!previous_milestone.delivery_confirmed_by_buyer) {
                return res.status(400).json({
                  status: 400,
                  success: false,
                  message:
                    "The previous milestone must be confirmed by the buyer before proceeding.",
                });
              }

              // Proceed to mark the current milestone as delivered
              const updated_milestone = await Milestone.updateOne(
                {
                  _id: milestone_object_id,
                  milestone: {
                    $elemMatch: { milestone_index: current_milestone_index },
                  },
                },
                { $set: { "milestone.$.delivered_by_seller": true } }
              );

              if (updated_milestone) {
                operation_success = true;
              } else {
                operation_success = false;
              }
            }
          } else if (operation == "RELEASE_PAYMENT") {
            //milestone according payment , also check trustopay got the payment or not, check also buyer confirm delivery for the current milestone
            const current_milestone_index = seller_milestone_index - 2; // Assuming this is the index of the current milestone
            const current_milestone_data =
              fetched_milestone_data.milestone[current_milestone_index];
            const checking_buyer_confirm_delivery_of_current_milestone =
              fetched_milestone_data.milestone[current_milestone_index]
                .delivery_confirmed_by_buyer;
            const checking_payment_made_to_trustopay =
              fetched_milestone_data.contract_id.project_milestone_timeline
                .payment_made_to_trustopay;
            console.log(
              "cheking buyer confirmation true or not",
              checking_buyer_confirm_delivery_of_current_milestone
            );

            if (!checking_buyer_confirm_delivery_of_current_milestone) {
              return res.status(404).json({
                status: 404,
                success: false,
                message:
                  "Buyer delivery is not confirmed yet, no payment is processing for now :(",
              });
            } else {
              if (checking_payment_made_to_trustopay === true) {
                console.log("releasing payment");
                const { payment_released, milestone_amount } =
                  current_milestone_data;
                if (!payment_released) {
                  //here the logic of payment would come into the picture-->

                  if (ADMIN_APPROVAL) {
                    if (payment_released) {
                      res.status(400).json({
                        status: 400,
                        success: false,
                        message:
                          "Already Payment is released, wait for while to credit into the account or contact customer care :(",
                      });
                    } else {
                      if (bank_id && req.user) {
                        // const fetch_user_data = await Users.findById(re);
                        const fetch_user_data = req.user;
                        console.log("fetched user data-->", fetch_user_data);

                        if (fetch_user_data) {
                          // console.log(user_data);
                          const {
                            email,
                            phone,
                            user_confidential_data: { bank_data },
                          } = fetch_user_data;
                          // console.log(bank_data);
                          const bank_data_details = bank_data.find(
                            (bank) => bank.bank_unique_id === bank_id
                          );
                          // console.log(return_bank_data);
                          if (bank_data_details) {
                            switch (ADMIN_PAYMENT_APPROVAL) {
                              case "ACCEPTED": {
                                const new_amount_after_trustopay_commision =
                                  payoutCommisionFromTrustopay(
                                    milestone_amount
                                  );
                                const pay_status = true;

                                try {
                                  const {
                                    _id,
                                    contract_unique_id,
                                    project_name,
                                    receiver,
                                    sender,
                                    seller,
                                  } = fetched_milestone_data.contract_id;
                                  const payload = {
                                    phone,
                                    email,
                                    bankAccountNumber:
                                      bank_data_details.bank_account_number,
                                    bankIFSC:
                                      bank_data_details.bank_ifsc_number,
                                    pan: ADMIN_PAN_ID,
                                    purpose: "Payment from trustopay",
                                    amount:
                                      -new_amount_after_trustopay_commision,
                                    metadata: {
                                      contract_id: _id,
                                      contract_unique_id: contract_unique_id,
                                    },
                                  };
                                  const get_auth_token_of_subspace =
                                    await getAuthToken();
                                  console.log(
                                    "payload for doing axios request->",
                                    payload
                                  );
                                  const headers = {
                                    Authorization: `Bearer ${get_auth_token_of_subspace}`,
                                    "Content-Type": "application/json",
                                  };
                                  // console.log("headers-->", headers);
                                  const response = await axios.post(
                                    API_URL_FOR_BANK_PAYOUT_REQUEST_OF_SUBSPACE,
                                    payload,
                                    { headers }
                                  );

                                  console.log(
                                    "Payment request sent successfully:",
                                    response?.data
                                  );

                                  const istTime = new Date().toLocaleString(
                                    "en-US",
                                    {
                                      timeZone: "Asia/Kolkata",
                                      hour12: false,
                                    }
                                  );
                                  if (response && response.status === 200) {
                                    let transaction_record_pay_out = {
                                      // payment_id:payment_object_update.payment_id,
                                      paid_status: pay_status,
                                      transaction_amount:
                                        new_amount_after_trustopay_commision,
                                      meta_data: {
                                        transaction_timing: istTime,
                                        transaction_bank_account:
                                          bank_data_details.bank_account_number,
                                        contract_id: _id,
                                        milestone_id: milestone_id,
                                        project_milestone_title:
                                          fetched_milestone_data.milestone[
                                            request_index
                                          ].title,
                                      },
                                    };

                                    const updated_milestone =
                                      await Milestone.updateOne(
                                        {
                                          _id: milestone_object_id,
                                          milestone: {
                                            $elemMatch: {
                                              milestone_index: Number(
                                                current_milestone_index
                                              ),
                                            },
                                          },
                                        },
                                        {
                                          $set: {
                                            "milestone.$.payment_released": true,
                                            "milestone.$.payment_release_date":
                                              istTime,
                                          },
                                        }
                                      );
                                    if (updated_milestone) {
                                      operation_success = true;
                                    } else {
                                      operation_success = false;
                                    }
                                    // await Contract.findByIdAndUpdate(
                                    //   _id,
                                    //   {
                                    //     $set: {
                                    //       "project_milestone_timeline.payment_released":
                                    //         pay_status,
                                    //       project_completed_status: pay_status,
                                    //     },
                                    //   }
                                    // );

                                    await Users.findByIdAndUpdate(
                                      user_id_from_request,
                                      {
                                        $push: {
                                          "transactions_record.pay_out_transaction_record":
                                            transaction_record_pay_out,
                                        },
                                      },
                                      { new: true }
                                    );
                                    await Users.findById({
                                      _id: receiver,
                                    });
                                    await Users.findById({
                                      _id: sender,
                                    });
                                    await Users.findById({
                                      _id: seller,
                                    });

                                    //firebase-notification
                                    if (
                                      sender_data ||
                                      receiver_data ||
                                      seller_data
                                    ) {
                                      const {
                                        fcm_token: sender_token,
                                        username: sender_username,
                                      } = sender_data;
                                      const {
                                        fcm_token: receiver_token,
                                        username: receiver_username,
                                      } = receiver_data;
                                      const {
                                        fcm_token: seller_token,
                                        username: seller_username,
                                      } = seller_data;

                                      if (
                                        sender_token ||
                                        receiver_token ||
                                        seller_token
                                      ) {
                                        // console.log("pres pres");
                                        let firebase_data = {
                                          screenId: _id,
                                          screen: "ContractScreen",
                                        };
                                        // Notification messages
                                        const project_complete_congrats_message = `Congratulations! on completing Project on trustopay`;
                                        const seller_message = `You have successfully received your payment for Milestone of title "${current_milestone_data?.title}" in your bank account.`;

                                        // Send notifications
                                        const response_from_firebase =
                                          await Promise.all([
                                            sendNotificationFromFirebase(
                                              sender_token,
                                              project_name,
                                              project_complete_congrats_message,
                                              firebase_data
                                            ),
                                            sendNotificationFromFirebase(
                                              receiver_token,
                                              project_name,
                                              project_complete_congrats_message,
                                              firebase_data
                                            ),
                                          ]);
                                        const response_from_firebase_for_seller =
                                          await sendNotificationFromFirebase(
                                            seller_token,
                                            project_name,
                                            seller_message,
                                            firebase_data
                                          );
                                      }
                                    }
                                    return res.status(200).json({
                                      status: 200,
                                      success: true,
                                      message: `Payment released successfully :)`,
                                      data: response.data,
                                    });
                                  }
                                } catch (error) {
                                  if (error.response) {
                                    // The request was made and the server responded with a status code
                                    // that falls out of the range of 2xx
                                    console.error(
                                      "Error response data:",
                                      error.response.data
                                    );
                                    console.error(
                                      "Error response status:",
                                      error.response.status
                                    );
                                    console.error(
                                      "Error response headers:",
                                      error.response.headers
                                    );
                                    let status_code, error_message;
                                    // Handle specific status codes
                                    switch (error.response.status) {
                                      case 400:
                                        // Bad Request
                                        status_code = error.response.status;
                                        error_message =
                                          error.response.data.message;
                                        console.error(
                                          "Bad Request: ",
                                          error.response.data.message
                                        );

                                        break;
                                      case 401:
                                        // Unauthorized
                                        status_code = error.response.status;
                                        error_message =
                                          error.response.data.message;
                                        console.error(
                                          "Unauthorized: ",
                                          error.response.data.message
                                        );
                                        break;
                                      case 403:
                                        // Forbidden
                                        status_code = error.response.status;
                                        error_message =
                                          error.response.data.message;
                                        console.error(
                                          "Forbidden: ",
                                          error.response.data.message
                                        );
                                        break;
                                      case 404:
                                        // Not Found
                                        status_code = error.response.status;
                                        error_message =
                                          error.response.data.message;
                                        console.error(
                                          "Not Found: ",
                                          error.response.data.message
                                        );
                                        break;
                                      case 500:
                                        // Internal Server Error
                                        status_code = error.response.status;
                                        error_message =
                                          error.response.data.message;
                                        console.error(
                                          "Internal Server Error: ",
                                          error.response.data.message
                                        );
                                        break;
                                      default:
                                        status_code = error.response.status;
                                        error_message =
                                          error.response.data.message;
                                        console.error(
                                          "An error occurred: ",
                                          error.response.data.message
                                        );
                                        break;
                                    }
                                    res.status(error.response.status).json({
                                      status: status_code,
                                      success: false,
                                      message:
                                        error_message || "An error occurred",
                                    });
                                  } else if (error.request) {
                                    // The request was made but no response was received
                                    console.error(
                                      "No response received:",
                                      error.request
                                    );
                                    res.status(400).json({
                                      status: 400,
                                      success: false,
                                      message: error.request,
                                    });
                                  } else {
                                    // Something happened in setting up the request that triggered an Error
                                    console.error("Error:", error.message);
                                    res.status(400).json({
                                      status: 400,
                                      success: false,
                                      message: error.message,
                                    });
                                  }
                                }
                                break;
                              }
                              case "DECLINED": {
                                res.status(400).json({
                                  status: 400,
                                  success: false,
                                  message:
                                    "Payment is being declined from admin level :(",
                                });
                                break;
                              }
                              default:
                                return res.status(400).json({
                                  status: 400,
                                  success: false,
                                  message:
                                    "No action is selected from request :(",
                                });
                            }
                          } else {
                            return res.status(400).json({
                              status: 400,
                              success: false,
                              message:
                                "no-bank-account is found or exist with this given contract or user id",
                            });
                          }
                        } else {
                          res.status(404).json({
                            status: 404,
                            success: false,
                            message:
                              "No user found from the database document wrt to id",
                          });
                        }
                      } else {
                        res.status(400).json({
                          status: 404,
                          success: false,
                          message:
                            "no bank-id or user-id is founded from the request or token-id",
                        });
                      }
                    }
                  } else {
                    return res.status(409).json({
                      status: 409,
                      success: false,
                      message:
                        "payout request has been disabled from admin level",
                    });
                  }
                } else {
                  return res.status(409).json({
                    status: 409,
                    success: false,
                    message:
                      "It looks like the payment has already been processed. No further action is needed. Thank you! :)",
                  });
                }
              } else {
                return res.status(404).json({
                  status: 404,
                  success: false,
                  message: "Payment has not been made to Trustopay yet.",
                });
              }
            }
          }
          break;
      }

      // Operation Done Successfully
      res.status(200).json({
        status: 200,
        success: true,
        message: operation_success
          ? "Milestone Contract Updated Successfully "
          : "Milestone Contract is not Updated",
      });
    } catch (error) {
      console.log(`Error in catch : ${error}`);
      if (error.response) {
        // The request was made and the server responded with a status code
        // that falls out of the range of 2xx
        console.error("Error response data:", error.response.data);
        console.error("Error response status:", error.response.status);
        console.error("Error response headers:", error.response.headers);
        let status_code, error_message;
        // Handle specific status codes
        switch (error.response.status) {
          case 400:
            // Bad Request
            status_code = error.response.status;
            error_message = error.response.data.message;
            console.error("Bad Request: ", error.response.data.message);

            break;
          case 401:
            // Unauthorized
            status_code = error.response.status;
            error_message = error.response.data.message;
            console.error("Unauthorized: ", error.response.data.message);
            break;
          case 403:
            // Forbidden
            status_code = error.response.status;
            error_message = error.response.data.message;
            console.error("Forbidden: ", error.response.data.message);
            break;
          case 404:
            // Not Found
            status_code = error.response.status;
            error_message = error.response.data.message;
            console.error("Not Found: ", error.response.data.message);
            break;
          case 500:
            // Internal Server Error
            status_code = error.response.status;
            error_message = error.response.data.message;
            console.error(
              "Internal Server Error: ",
              error.response.data.message
            );
            break;
          default:
            status_code = error.response.status;
            error_message = error.response.data.message;
            console.error("An error occurred: ", error.response.data.message);
            break;
        }
        res.status(error.response.status).json({
          status: status_code,
          success: false,
          message: error_message || "An error occurred",
        });
      } else if (error.request) {
        // The request was made but no response was received
        console.error("No response received:", error.request);
        res.status(400).json({
          status: 400,
          success: false,
          message: error.request,
        });
      } else {
        // Something happened in setting up the request that triggered an Error
        console.error("Error:", error.message);
        res.status(400).json({
          status: 400,
          success: false,
          message: error.message,
        });
      }
    }
  }
};

const getContractWithMilestones = async (req, res) => {
  try {
    // Convert string ID to ObjectId (using a try/catch to validate ID format)
    let contractId;
    try {
      contractId = mongoose.Types.ObjectId.createFromHexString(
        req.params.contract_id
      );
    } catch (error) {
      return res.status(400).json({
        status: 400,
        success: false,
        message: "Invalid contract ID format",
      });
    }

    // Extract user ID from token
    const userid = req.user._id;

    // Fetch milestone contract data with a single populate operation
    let milestone_contract_data = await MilestoneContract.findById(contractId)
      .populate([
        { path: 'sender', model: Users, select: 'email phone username' },
        { path: 'receiver', model: Users, select: 'email phone username' },
        { path: 'buyer', model: Users, select: 'email phone username' },
        { path: 'seller', model: Users, select: 'email phone username' },
        { path: 'milestone_id' }
      ]);

    // Check if milestone contract data exists
    if (!milestone_contract_data) {
      return res.status(200).json({
        status: 200,
        data: null,
        message: "No Milestone contract found.",
      });
    }

    // Check if the user is authorized to view the contract
    if (
      !milestone_contract_data.buyer.equals(userid) &&
      !milestone_contract_data.seller.equals(userid)
    ) {
      return res.status(403).json({
        status: 403,
        message: "You are not authorized to view this contract",
      });
    }

    const buyer = milestone_contract_data.buyer;
    const seller = milestone_contract_data.seller;

    // Verify payment status if needed
    
    if (milestone_contract_data.project_milestone_timeline.payment_made_to_trustopay === false) {
      if (milestone_contract_data.payments_to_trustopay.length > 0) {
        const authToken = await getAuthToken(); // Get auth token once for all payment requests
        const headers = {
          Authorization: `Bearer ${authToken}`,
          "Content-Type": "application/json",
        };
        // Filter only payments that need verification
        const paymentsToVerify = milestone_contract_data.payments_to_trustopay.filter(
          payment => !payment.payment_done_status && payment.payment_id
        );
        // Process payments in parallel
        if (paymentsToVerify.length > 0) {
          const paymentVerifications = paymentsToVerify.map(async (paymentReq) => {
            try {
              const payload = { paymentId: paymentReq.payment_id };

              const checkingPayment = await axios.post(
                API_URL_FOR_VERIFY_PAYMENT_STATUS_OF_SUBSPACE,
                payload,
                { headers }
              );

              if (
                checkingPayment.status === 200 &&
                checkingPayment.data.status === "SUCCESS"
              ) {
                return {
                  paymentId: paymentReq.payment_id,
                  verified: true
                };
              }
              return { paymentId: paymentReq.payment_id, verified: false };
            } catch (error) {
              console.error(`Payment verification error for ${paymentReq.payment_id}:`, error.message);
              return { paymentId: paymentReq.payment_id, verified: false };
            }
          });

          const verificationResults = await Promise.all(paymentVerifications);
          const verifiedPayments = verificationResults.filter(result => result.verified);

          // If any payments were verified, update the database in one operation
          if (verifiedPayments.length > 0) {
            const updateOperations = verifiedPayments.map(payment => ({
              updateOne: {
                filter: {
                  _id: contractId,
                  "payments_to_trustopay.payment_id": payment.paymentId,
                },
                update: {
                  $set: {
                    "payments_to_trustopay.$.payment_done_status": true,
                    "project_milestone_timeline.payment_made_to_trustopay": true,
                  },
                },
              }
            }));

            await MilestoneContract.bulkWrite(updateOperations);

            // Re-fetch the contract data if we updated payments
            milestone_contract_data = await MilestoneContract.findById(contractId)
              .populate([
                { path: 'sender', model: Users, select: 'email phone username' },
                { path: 'receiver', model: Users, select: 'email phone username' },
                { path: 'buyer', model: Users, select: 'email phone username' },
                { path: 'seller', model: Users, select: 'email phone username' },
                { path: 'milestone_id' }
              ]);
          }
        }
      }
    }

    // Extract milestone data
    const milestone_data = milestone_contract_data.milestone_id?.milestone;

    // Convert to plain object and add buyer/seller for response
    const mergedData = {
      Buyer: buyer,
      Seller: seller,
      ...milestone_contract_data.toObject(),
    };

    // Return success response
    return res.status(200).json({
      status: 200,
      data: mergedData,
      message: milestone_data
        ? "Milestone contract fetched successfully"
        : "Milestone contract fetched successfully but no milestones found for this contract",
    });
  } catch (err) {
    console.error("Error in getContractWithMilestones:", err);

    // Return appropriate error based on type
    if (err.name === 'CastError') {
      return res.status(400).json({
        status: 400,
        success: false,
        message: "Invalid contract ID format",
      });
    }
    return res.status(500).json({
      status: 500,
      success: false,
      message: "Server error while retrieving contract",
      error: process.env.NODE_ENV === 'development' ? err.message : undefined
    });
  }
};

const milestoneUpdateJainish = async (req, res) => {
  console.log("Milestone Index Hitted by", req.user._id);
  const reqContractId = req.params.contract_id;
  const request_index = req.body.milestone_index;
  const Operation = req.body.operation;
  const bank_id = req.body.bank_id;
  // Checking: Operation should be DELIVERED or CONFIRMED or RELEASEPAYMENT
  if (
    Operation != "DELIVERED" &&
    Operation != "CONFIRMED" &&
    Operation != "RELEASEPAYMENT"
  ) {
    console.log(`Operation should be DELIVERED or CONFIRMED or RELEASEPAYMENT`);
    return res.status(400).json({
      status: 400,
      success: false,
      contract_id: reqContractId,
      milestone_index: request_index,
      error: `Operation should be DELIVERED or CONFIRMED or RELEASEPAYMENT`,
    });
  }

  try {
    // Establish database connection
    Connection(URL);

    console.log(
      "Milestone update request received.",
      reqContractId,
      request_index,
      Operation,
      bank_id
    );

    // Extract contract ID from request parameters
    const contractId =
      mongoose.Types.ObjectId.createFromHexString(reqContractId);

    // Fetch milestone contract data and populate milestone_id field
    const fetched_contract = await MilestoneContract.findById(contractId);

    // Check if milestone contract data exists
    const fetched_milestone_data = await Milestone.findById(
      fetched_contract.milestone_id
    );

    const milestone_id = fetched_contract.milestone_id;

    let role = "NONE";

    const user_id_from_token = extractUserIdAfterToken(req, res);

    // Check if user is authorized to update the milestone & Role decide
    if (
      !fetched_contract.buyer.equals(user_id_from_token) &&
      !fetched_contract.seller.equals(user_id_from_token)
    ) {
      console.log("You are not authorized to update this milestone.");
      return res.status(404).json({
        status: 404,
        data: null,
        message: "You are not authorized to update this milestone.",
      });
    } else {
      if (user_id_from_token == fetched_contract.buyer) {
        role = "BUYER";
      } else {
        role = "SELLER";
      }
    }

    // Check if milestone contract data exists
    if (!fetched_contract) {
      console.log("No Milestone contract found.");
      return res.status(404).json({
        status: 404,
        data: null,
        message: "No Milestone contract found.",
      });
    }

    // Now i have both contract and milestone data

    // Check if milestone data exists
    if (fetched_milestone_data.milestone.length <= request_index) {
      console.log("Milestone index not found.");
      return res.status(404).json({
        status: 404,
        data: null,
        message: "Milestone index not found.",
      });
    }

    // Check if invitation has been accepted by user
    if (
      fetched_contract.project_milestone_timeline.invitation_accept_by_user ===
      false
    ) {
      console.log("Invitation has not been accepted by user yet.");
      return res.status(404).json({
        status: 404,
        data: null,
        message: "Invitation has not been accepted by user yet.",
      });
    }

    // Check if payment has been made to Trustopay
    if (
      fetched_contract.project_milestone_timeline.payment_made_to_trustopay ===
      false
    ) {
      console.log("Payment has not been made to Trustopay yet.");
      return res.status(404).json({
        status: 404,
        data: null,
        message: "Payment has not been made to Trustopay yet.",
      });
    }

    switch (role) {
      case "BUYER":
        // Buyer can only update delivery_confirmed_by_buyer
        if (Operation == "CONFIRMED") {
          if (
            fetched_milestone_data.milestone[request_index]
              .delivered_by_seller == false
          ) {
            console.log("Milestone is not delivered by the seller yet.");
            return res.status(404).json({
              status: 404,
              data: null,
              message: "Milestone is not delivered by the seller yet.",
            });
          } else {
            const updated_milestone = await Milestone.findOneAndUpdate(
              { _id: milestone_id },
              {
                $set: {
                  [`milestone.${request_index}.delivery_confirmed_by_buyer`]: true,
                },
              }, // Update the element at request_index
              { new: true } // Return the updated document
            );

            if (updated_milestone) {
              console.log("Milestone updated:", updated_milestone);
              return res
                .status(200)
                .json({
                  status: 200,
                  success: true,
                  Role: role,
                  contract_id: reqContractId,
                  milestone_index: request_index,
                });
            } else {
              console.log("Milestone not found");
              return res
                .status(404)
                .json({
                  status: 404,
                  success: false,
                  Role: role,
                  contract_id: reqContractId,
                  milestone_index: request_index,
                });
            }
          }
        } else {
          console.log("Operation not found.");
          return res.status(404).json({
            status: 404,
            data: null,
            message: "Operation not found.",
          });
        }
      case "SELLER":
        // seller can update deleverd_by_seller && relese Payment
        if (Operation == "DELIVERED") {
          //check 1st milestone then direct delivered for the seller
          if (request_index === 0) {
            const updated_milestone = await Milestone.findOneAndUpdate(
              { _id: milestone_id },
              { $set: { "milestone.0.delivered_by_seller": true } }, // Update the first element
              { new: true } // Return the updated document
            );

            if (updated_milestone) {
              console.log("Milestone updated:", updated_milestone);
              return res.status(200).json({
                status: 200,
                success: true,
                Role: role,
                contract_id: reqContractId,
                milestone_index: request_index,
              });
            } else {
              console.log("Milestone not found");
              return res
                .status(404)
                .json({
                  status: 404,
                  success: false,
                  Role: role,
                  contract_id: reqContractId,
                  milestone_index: request_index,
                });
            }
          }
          // For subsequent milestones, check if the previous milestone is confirmed by the buyer
          else if (request_index >= 1) {
            for (let i = 0; i < request_index; i++) {
              if (
                fetched_milestone_data.milestone[i].delivered_by_seller == false
              ) {
                console.log(
                  "Previous milestone is not delivered by the seller yet."
                );
                return res.status(404).json({
                  status: 404,
                  data: null,
                  message:
                    "Previous milestone is not delivered by the seller yet.",
                });
              }
            }
            const updated_milestone = await Milestone.findOneAndUpdate(
              { _id: milestone_id },
              {
                $set: {
                  [`milestone.${request_index}.delivered_by_seller`]: true,
                },
              }, // Update the element at request_index
              { new: true } // Return the updated document
            );

            if (updated_milestone) {
              console.log("Milestone updated:", updated_milestone);
              return res.status(200).json({
                status: 200,
                success: true,
                Role: role,
                contract_id: reqContractId,
                milestone_index: request_index,
              });
            } else {
              console.log("Milestone not found");
              return res.status(404).json({
                status: 404,
                success: false,
                Role: role,
                contract_id: reqContractId,
                milestone_index: request_index,
              });
            }
          }
        } else if (Operation == "RELEASEPAYMENT") {
          //milestone according payment , also check trustopay got the paymnet or not, check also buyer confirm delivery
          console.log("User For Relesing payment-->", req.user.id);

          if (bank_id === undefined) {
            console.log("Bank id is required for payment release.");
            return res.status(404).json({
              status: 404,
              data: null,
              message: "Bank id is required for payment release.",
            });
          }

          if (
            fetched_milestone_data.milestone[request_index]
              .delivery_confirmed_by_buyer === false
          ) {
            console.log("Buyer has not confirmed the delivery yet.");
            return res.status(404).json({
              status: 404,
              data: null,
              message: "Buyer has not confirmed the delivery yet.",
            });
          }

          if (
            fetched_contract.project_milestone_timeline
              .payment_made_to_trustopay === false
          ) {
            console.log("Payment has not been made to Trustopay yet.");
            return res.status(404).json({
              status: 404,
              data: null,
              message: "Payment has not been made to Trustopay yet.",
            });
          }

          console.log(
            "--------------------------------------------------->",
            fetched_milestone_data.milestone[request_index].payment_released
          );
          console.log(
            "--------------------------------------------------->",
            fetched_milestone_data.milestone
          );

          if (
            fetched_milestone_data.milestone[request_index].payment_released ===
            true
          ) {
            console.log("Payment is already released for this milestone.");
            return res.status(404).json({
              status: 404,
              data: null,
              message: "Payment is already released for this milestone.",
            });
          }

          // Imtiaz code Start

          // we have bank_id

          const milestone_object_id = new mongoose.Types.ObjectId(milestone_id);

          const milestone_amount =
            fetched_milestone_data.milestone[request_index].milestone_amount;

          const fetch_user_data = req.user;
          console.log("fetched user data-->", fetch_user_data);

          if (fetch_user_data == null) {
            console.log("User not found.");
            return res.status(404).json({
              status: 404,
              data: null,
              message: "User not found.",
            });
          }

          const {
            email,
            phone,
            user_confidential_data: { bank_data },
          } = fetch_user_data;

          const bank_data_details = bank_data.find(
            (bank) => bank.bank_unique_id === bank_id
          );

          if (bank_data_details == null) {
            console.log("Bank data not found.");
            return res.status(404).json({
              status: 404,
              data: null,
              message: "Bank data not found.",
            });
          }

          switch (ADMIN_PAYMENT_APPROVAL) {
            case "ACCEPTED": {
              const new_amount_after_trustopay_commision =
                payoutCommisionFromTrustopay(milestone_amount);
              const pay_status = true;

              try {
                const { _id, contract_unique_id, project_name } =
                  fetched_contract;
                const payload = {
                  phone,
                  email,
                  bankAccountNumber: bank_data_details.bank_account_number,
                  bankIFSC: bank_data_details.bank_ifsc_number,
                  pan: ADMIN_PAN_ID,
                  purpose: `Payment from trustopay for milestone ${request_index + 1
                    }`,
                  amount: -new_amount_after_trustopay_commision,
                  metadata: {
                    contract_id: _id,
                    contract_unique_id: contract_unique_id,
                  },
                };

                const get_auth_token_of_subspace = await getAuthToken();
                if (get_auth_token_of_subspace === null) {
                  console.log("Token not found.");
                  return res.status(404).json({
                    status: 404,
                    data: null,
                    message: "Token not found.",
                  });
                }

                console.log("payload for doing axios request->", payload);

                const headers = {
                  Authorization: `Bearer ${get_auth_token_of_subspace}`,
                  "Content-Type": "application/json",
                };

                console.log("headers-->", headers);

                const response = await axios.post(
                  API_URL_FOR_BANK_PAYOUT_REQUEST_OF_SUBSPACE,
                  payload,
                  { headers }
                );

                if (response === null) {
                  console.log("Response not found.");
                  return res.status(404).json({
                    status: 404,
                    data: null,
                    message: "Response not found.",
                  });
                }

                console.log(
                  "Payment request sent successfully:",
                  response?.data
                );

                const istTime = new Date().toLocaleString("en-US", {
                  timeZone: "Asia/Kolkata",
                  hour12: false,
                  iso: "extended",
                });
                const istTimeFormatted = new Date(istTime).toISOString();

                if (response?.status === 200) {
                  const transaction_record_pay_out = {
                    // payment_id:payment_object_update.payment_id,
                    paid_status: pay_status,
                    transaction_amount: new_amount_after_trustopay_commision,
                    meta_data: {
                      transaction_timing: istTimeFormatted,
                      transaction_bank_account:
                        bank_data_details?.bank_account_number || "",
                      contract_id: _id,
                      milestone_id: milestone_id,
                      project_milestone_title:
                        fetched_milestone_data?.milestone[request_index]
                          ?.title || "",
                      project_name: fetched_contract?.project_name || "",
                    },
                  };

                  const updated_milestone = await Milestone.updateOne(
                    { _id: milestone_object_id },
                    {
                      $set: {
                        [`milestone.${request_index}.payment_released`]: true,
                        [`milestone.${request_index}.payment_released_date`]:
                          istTimeFormatted,
                      },
                    }
                  );

                  if (!updated_milestone) {
                    console.log("Failed to update milestone payment status.");
                    return res.status(500).json({
                      status: 500,
                      success: false,
                      message: "Failed to update milestone payment status.",
                    });
                  }

                  if (updated_milestone) {
                    operation_success = true;
                  } else {
                    operation_success = false;
                  }

                  await Users.findByIdAndUpdate(
                    user_id_from_token,
                    {
                      $push: {
                        "transactions_record.pay_out_transaction_record":
                          transaction_record_pay_out,
                      },
                    },
                    { new: true }
                  );

                  // Check if this is the last milestone
                  if (
                    request_index ===
                    fetched_milestone_data.milestone.length - 1
                  ) {
                    // If it is, update the contract to mark it as completed
                    await MilestoneContract.findByIdAndUpdate(_id, {
                      $set: {
                        "project_milestone_timeline.payment_released":
                          pay_status,
                        project_completed_status: pay_status,
                      },
                    });
                  }

                  console.log("Payment released successfully :)");
                  res
                    .status(200)
                    .json({
                      status: 200,
                      success: true,
                      message: `Payment released successfully :)`,
                      data: response.data,
                    });
                  // Imtiaz code End Nortification Code Needed
                } else {
                  console.log("Operation not found.");
                  return res.status(404).json({
                    status: 404,
                    data: null,
                    message: "Operation not found.",
                  });
                }
              } catch (err) {
                // Handle errors
                console.log(err);
                res.status(400).json({
                  status: 400,
                  success: false,
                  contract_id: reqContractId,
                  milestone_index: request_index,
                  error: `${err.message}`,
                });
              }
            }
            case "DECLINED": {
              {
                // Create a record in admin_payout_approvals collection
                const istTime = new Date().toLocaleString('en-US', {
                  timeZone: 'Asia/Kolkata',
                  hour12: false,
                });
                const istTimeFormatted = new Date(istTime).toISOString();

                const adminPayoutRequest = {
                  milestone_id: milestone_id,
                  milestone_index: request_index,
                  created_at: istTimeFormatted,
                  contract_id: reqContractId,
                  seller_id: req.user._id,
                  bank_id: bank_id,
                  amount: milestone_amount,
                  status: 'PENDING',
                };

                // Create new collection if it doesn't exist and insert the document
                const db = mongoose.connection.db;
                const collection = db.collection('admin_payout_approvals');
                await collection.insertOne(adminPayoutRequest);

                return res.status(200).json({
                  status: 200,
                  success: true,
                  message: "You will recive payment within 24 hrs",
                  data: adminPayoutRequest
                });
              }
            }
          }
        } else {
          console.log("Operation not found.");
          return res.status(404).json({
            status: 404,
            data: null,
            message: "Operation not found.",
          });
        }
    }
  } catch (err) {
    // Handle errors
    console.log(err);
    res.status(400).json({
      status: 400,
      success: false,
      contract_id: reqContractId,
      milestone_index: request_index,
      error: `${err.message}`,
    });
  }
};


/**
 * Retrieves paginated milestone contracts for a authenticated user.
 * 
 * @async
 * @param {Object} req - Express request object
 * @param {Object} req.user - Authenticated user object
 * @param {string} req.user._id - User ID from authentication token
 * @param {Object} req.query - Query parameters
 * @param {number} [req.query.page=1] - Page number for pagination (minimum: 1)
 * @param {number} [req.query.limit=5] - Number of records per page (minimum: 1, maximum: 5)
 * @param {Object} res - Express response object
 * 
 * @returns {Promise<Object>} Response object containing:
 *   - status: HTTP status code
 *   - success: Boolean indicating operation success
 *   - data: Array of milestone contracts
 *   - pagination: Object containing pagination metadata
 *     - total: Total number of records
 *     - page: Current page number
 *     - pages: Total number of pages
 *     - has_more: Boolean indicating if more pages exist
 *   - message: Status message
 * 
 * @throws {401} If user is not authenticated
 * @throws {400} If page number is invalid or out of bounds
 * @throws {500} If server encounters an error
 * 
 * @description
 * This endpoint retrieves milestone contracts where the authenticated user is either
 * the buyer or seller. Results are paginated and include populated user details
 * for buyers, sellers, senders, and receivers. Contracts are sorted by creation
 * date in descending order.
 */
const get_milestone_contracts = async (req, res) => {
  try {
    // Input validation
    
    const page = Math.max(1, parseInt(req.query.page) || 1);
    const limit = Math.min(5, Math.max(1, parseInt(req.query.limit) || 5)); // Min 1, max 5
    const skip = (page - 1) * limit;

    // Validate user exists
    if (!req.user?._id) {
      return res.status(401).json({
        status: 401,
        success: false,
        message: "User authentication required"
      });
    }

    
    // Extract user ID from token
    const user_id = req.user._id;
    console.log("Getting contracts for User ID:", user_id.toString());
  
    // Establish database connection
    Connection(URL);
    
    // Get total count for pagination
    const total_count = await MilestoneContract.countDocuments({
      $or: [{ buyer: user_id }, { seller: user_id }]
    });

    // If no records exist, return early
    if (total_count === 0) {
      return res.status(200).json({
        status: 200,
        success: true,
        data: [],
        pagination: {
          total: 0,
          page,
          pages: 0,
          has_more: false
        },
        message: "No milestone contracts found"
      });
    }

    // Fetch milestone contracts with pagination
    const milestone_contracts = await MilestoneContract.find({
      $or: [{ buyer: user_id}, { seller: user_id }]
    })
      .populate([
      { path: 'buyer', model: Users, select: 'username email phone' }, 
      { path: 'seller', model: Users, select: 'username email phone' },
      { path: 'sender', model: Users, select: 'username email phone' },
      { path: 'receiver', model: Users, select: 'username email phone' },
      { path: 'milestone_id' }
      ])
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(); // Convert to plain JavaScript objects

    

    // Calculate pagination metadata
    const total_pages = Math.ceil(total_count / limit);
    const has_more = page < total_pages;

    // Handle case where page number is out of bounds
    if (page > total_pages) {
      return res.status(400).json({
        status: 400,
        success: false,
        message: `Page ${page} does not exist. Total pages available: ${total_pages}`
      });
    }

    // Success response
    return res.status(200).json({
      status: 200,
      success: true,
      data: milestone_contracts,
      pagination: {
        total: total_count,
        page: page,
        pages: total_pages,
        has_more
      },
      message: "Milestone contracts retrieved successfully"
    });

  } catch (err) {
    console.error("Error in get_milestone_contracts:", err);

    // Handle specific database errors
    if (err.name === 'CastError') {
      return res.status(400).json({
        status: 400,
        success: false,
        message: "Invalid ID format in query"
      });
    }

    if (err.name === 'ValidationError') {
      return res.status(400).json({
        status: 400,
        success: false,
        message: "Validation error",
        errors: Object.values(err.errors).map(e => e.message)
      });
    }

    // Generic error response
    return res.status(500).json({
      status: 500,
      success: false,
      message: "Server error while retrieving milestone contracts",
      error: process.env.NODE_ENV === 'DEVELOPMENT' ? err.message : 'Internal server error'
    });
  }
};

module.exports = {
  createMilestone,
  getAllMilestone,
  getMilestoneContractFromParams,
  getAllMilestoneContractWithRespectToReceiver,
  updateMilestone,
  deleteMilestone,
  milestoneContractCreate,
  updateMilestoneContractWithRespectToUser,
  updateBuyerConfirmDeliveredMilestone,
  updateSellerDeliveredOfMilestone,
  updateMilestoneAchievement,
  getContractWithMilestones,
  milestoneUpdateJainish,
  get_milestone_contracts,
};
