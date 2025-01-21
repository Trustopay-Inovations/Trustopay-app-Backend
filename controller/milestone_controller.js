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
const { RoleContextImpl } = require("twilio/lib/rest/conversations/v1/role");
const ADMIN_APPROVAL = process.env.ADMIN_APPROVAL;
const ADMIN_PAYMENT_APPROVAL = process.env.ADMIN_PAYMENT_APPROVAL;
const ADMIN_PAN_ID = process.env.ADMIN_PAN_ID;
const {
  payingCommisionToTrustopay,
  payoutCommisionFromTrustopay,
} = require("../helpers/commission");

const API_URL_FOR_PAYMENT_REQUEST_OF_SUBSPACE =
  process.env.API_URL_FOR_PAYMENT_REQUEST_OF_SUBSPACE;
const API_URL_FOR_BANK_PAYOUT_REQUEST_OF_SUBSPACE =
  process.env.API_URL_FOR_BANK_PAYOUT_REQUEST_OF_SUBSPACE;
const API_URL_FOR_VERIFY_PAYMENT_STATUS_OF_SUBSPACE =
  process.env.API_URL_FOR_VERIFY_PAYMENT_STATUS_OF_SUBSPACE;
const API_URL_FOR_PAYMENT_REQUEST_INTENT_OF_SUBSPACE=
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
  let project_amount;
  const {
    trade_type,
    services,
    project_name,
    project_deadline,
    project_description,
    receiver,
    map_data,
    milestones,
  } = req.body;
  const sender = req.params.sender_id;
  let buyer, seller;
  let send_notify_to_buyer = false;
  const project_deadline_in_date_format = new Date(project_deadline);
  buyer = sender;
  seller = receiver;
  if (!milestones || !Array.isArray(milestones) || milestones.length === 0) {
    return res.status(400).json({
      status: 400,
      success: false,
      message: "At least one milestone should be provided.",
    });
  }
  if (trade_type.toLowerCase() === "selling") {
    buyer = receiver;
    seller = sender;
    send_notify_to_buyer = true;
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
      const random_contract_id = generateContractId();
      // Create IST timestamp
      const istTime = new Date().toLocaleString("en-US", {
        timeZone: "Asia/Kolkata",
        hour12: false,
      });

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

      milestones.forEach((number) => {
        total += number.milestone_amount; // This works correctly
      });

      project_amount = total;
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
        seller,
        map_data,
        contract_unique_id: random_contract_id,
        contract_created: new Date(),
      };
      const receiver_data = await Users.findById({ _id: receiver });
      const sender_data = await Users.findById({ _id: sender });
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
          { $set: { "milestone.$.delivered_by_seller": true } }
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

      // Check if milestone contract data exists
      if (!fetched_milestone_data) {
        return res.status(404).json({
          status: 404,
          data: null,
          message: "No Milestone contract found.",
        });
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
            const milestone_object_id =
              mongoose.Types.ObjectId.createFromHexString(milestone_id);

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

            const milestone_object_id =
              mongoose.Types.ObjectId.createFromHexString(milestone_id);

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
            const current_milestone_index = seller_milestone_index - 1; // Assuming this is the index of the current milestone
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
                const { project_amount, payment_released } = current_milestone_data;
                if (!payment_released) {
                  
                  //here the logic of payment would come into the picture-->

                  // const update_payout_request = await Contract.findByIdAndUpdate(
                  //   {  _id:fetched_milestone_data.contract_id._id },
                  //   { $set: { payout_request: true } },
                  //   { new: true }
                  // );
                  // // console.log("here2");
                  // console.log(
                  //   "payout request is triggered on admin level",
                  //   update_payout_request
                  // );
                  // const send_to_admin_for_approval  = await AdminContractPayoutApproval.in({
                  // });
    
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
                        console.log("fetched user data-->",fetch_user_data);
                        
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
                                  payoutCommisionFromTrustopay(project_amount);
                                const pay_status = true;
    
                                // const send_to_admin_for_cc =
                                //   new AdminContractPayoutApproval({
                                //     contract_unique_id,
                                //     contract_id,
                                //     trade_type,
                                //     services,
                                //     project_name,
                                //     project_amount,
                                //     project_description,
                                //     project_deadline,
                                //     sender,
                                //     receiver,
                                //     buyer,
                                //     seller,
                                //     contract_acceptance_status,
                                //     project_completed_status,
                                //     project_milestone_timeline,
                                //     contract_created,
                                //     new_project_notify,
                                //     map_data,
                                //     payments_to_trustopay,
                                //     payout_request,
                                //     payout_id_details: update_payout_id_details,
                                //   });
                                // const { _id: admin_contract_payout_id } =
                                //   await send_to_admin_for_cc.save();
                                // console.log(
                                //   "Admin contract saved in db",
                                //   admin_contract_payout_id
                                // );
    
                                try {
                                  const {_id,contract_unique_id,project_name,receiver,sender,seller,buyer} = fetched_milestone_data.contract_id;
                                  const payload = {
                                    phone,
                                    email,
                                    bankAccountNumber:
                                      bank_data_details.bank_account_number,
                                    bankIFSC: bank_data_details.bank_ifsc_number,
                                    pan: ADMIN_PAN_ID,
                                    purpose: "Payment from trustopay",
                                    amount: -new_amount_after_trustopay_commision,
                                    metadata: {
                                      contract_id: _id,
                                      contract_unique_id: contract_unique_id,
                                      // admin_contract_id: admin_contract_payout_id,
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
    
                                  if (response?.status === 200) {
                                    let transaction_record_pay_out = {
                                      // payment_id:payment_object_update.payment_id,
                                      paid_status: pay_status,
                                      transaction_amount:
                                        new_amount_after_trustopay_commision,
                                      meta_data: {
                                        transaction_timing: new Date(Date.now()),
                                        transaction_bank_account:
                                          bank_data_details.bank_account_number,
                                        contract_id: _id,
                                        milestone_id:current_milestone_data._id,
                                        project_milestone_title: current_milestone_data?.title,
                                      },
                                    };
    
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
                                    // await AdminContractPayoutApproval.findByIdAndUpdate(
                                    //   { _id: admin_contract_payout_id },
                                    //   {
                                    //     $set: {
                                    //       "project_milestone_timeline.payment_released":
                                    //         pay_status,
                                    //       project_completed_status: pay_status,
                                    //     },
                                    //   }
                                    // );
                                  
                                    await Users.findByIdAndUpdate(
                                      user_id_from_request ,
                                      {
                                        $push: {
                                          "transactions_record.pay_out_transaction_record":
                                            transaction_record_pay_out,
                                        },
                                      },
                                      { new: true }
                                    );
                                    const receiver_data = await Users.findById({
                                      _id: receiver,
                                    });
                                    const sender_data = await Users.findById({
                                      _id: sender,
                                    });
                                    const seller_data = await Users.findById({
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
                                        const seller_message = `You have successfully received your payment for "${title}" in your bank account.`;
    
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
                                        error_message = error.response.data.message;
                                        console.error(
                                          "Bad Request: ",
                                          error.response.data.message
                                        );
    
                                        break;
                                      case 401:
                                        // Unauthorized
                                        status_code = error.response.status;
                                        error_message = error.response.data.message;
                                        console.error(
                                          "Unauthorized: ",
                                          error.response.data.message
                                        );
                                        break;
                                      case 403:
                                        // Forbidden
                                        status_code = error.response.status;
                                        error_message = error.response.data.message;
                                        console.error(
                                          "Forbidden: ",
                                          error.response.data.message
                                        );
                                        break;
                                      case 404:
                                        // Not Found
                                        status_code = error.response.status;
                                        error_message = error.response.data.message;
                                        console.error(
                                          "Not Found: ",
                                          error.response.data.message
                                        );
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
                                        console.error(
                                          "An error occurred: ",
                                          error.response.data.message
                                        );
                                        break;
                                    }
                                    res.status(error.response.status).json({
                                      status: status_code,
                                      success: false,
                                      message: error_message || "An error occurred",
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
                                  message: "No action is selected from request :(",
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
                              "no user found from the admin detail document wrt to id",
                          });
                        }
                      } else {
                        res.status(400).json({
                          status: 404,
                          success: false,
                          message:
                            "no bank-id or user-id is founded in the given Admin-contract-id-payout document",
                        });
                      }
                    }
                  } else {
                    const {
                      contract_unique_id,
                      trade_type,
                      services,
                      project_name,
                      project_amount,
                      project_description,
                      project_deadline,
                      sender,
                      receiver,
                      buyer,
                      seller,
                      contract_acceptance_status,
                      project_completed_status,
                      project_milestone_timeline,
                      contract_created,
                      new_project_notify,
                      map_data,
                      payments_to_trustopay,
                      payout_request,
                      payout_id_details,
                    } = update_payout_request;
                    let update_payout_id_details = {
                      bank_id,
                      user_id,
                    };
    
                    const existing_document =
                      await AdminContractPayoutApproval.findOne({
                        contract_unique_id: contract_unique_id,
                      });
                    if (existing_document) {
                      // Handle duplicate here, e.g., throw an error or update the existing document
                      // throw new Error("Duplicate contract_unique_id found");
                      res.status(400).json({
                        status: 400,
                        success: false,
                        message:
                          "Payout-request is already been send to admin-level with repsect to contract-id, no further action required :)",
                      });
                    } else {
                      const send_to_admin_for_approval =
                        new AdminContractPayoutApproval({
                          contract_unique_id,
                          contract_id,
                          trade_type,
                          services,
                          project_name,
                          project_amount,
                          project_description,
                          project_deadline,
                          sender,
                          receiver,
                          buyer,
                          seller,
                          contract_acceptance_status,
                          project_completed_status,
                          project_milestone_timeline,
                          contract_created,
                          new_project_notify,
                          map_data,
                          payments_to_trustopay,
                          payout_request,
                          payout_id_details: update_payout_id_details,
                        });
                      send_to_admin_for_approval.save();
    
                      const seller_data = await Users.findById({ _id: seller });
                      //firebase notification
                      console.log(
                        "from Buyer contract is successfully confirmed delivered"
                      );
                      if (seller_data) {
                        const {
                          fcm_token: seller_token,
                          username: seller_username,
                        } = seller_data;
    
                        if (seller_token) {
                          let sellerMessage;
                          let firebase_data = {
                            screenId: contract_id,
                            screen: "ContractScreen",
                          };
                          sellerMessage = `You will get your payment within 24 hours`;
                          const response_from_firebase =
                            await sendNotificationFromFirebase(
                              seller_token,
                              project_name,
                              sellerMessage,
                              firebase_data
                            );
                          console.log(
                            "in return from firebase -->",
                            response_from_firebase
                          );
                        }
                      }
    
                      res.status(200).json({
                        status: 200,
                        success: true,
                        message:
                          "payout request has been send to admin level for approval, ur payment will credited in 24 hr",
                      });
                    }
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
  // Extract contract ID from request parameters

  const contractId = mongoose.Types.ObjectId.createFromHexString(
    req.params.contract_id
  );
  try {
    // Establish database connection
    Connection(URL);

    // Fetch milestone contract data and populate milestone_id field
    const milestone_contract_data = await MilestoneContract.findById(
      contractId
    ).populate("milestone_id");

    // Check if milestone contract data exists
    if (!milestone_contract_data) {
      return res.status(200).json({
        status: 200,
        data: null,
        message: "No Milestone contract found.",
      });
    }

    // Extract user ID from token
    const userid = extractUserIdAfterToken(req);

    // Check if the user is authorized to view the contract
    if (
      !milestone_contract_data.buyer.equals(userid) &&
      !milestone_contract_data.seller.equals(userid)
    ) {
      return res.status(400).json({
        status: 400,
        message: "You are not authorized to view this contract",
      });
    }

    const buyer = await Users.findById(milestone_contract_data.buyer).select(
      "email phone username"
    );

    const seller = await Users.findById(milestone_contract_data.seller).select(
      "email phone username"
    );

    // Fetch milestone data associated with the contract
    const milestone_data = await Milestone.find({
      contract_id: milestone_contract_data._id,
    });

    // Check if milestone data exists
    if (!milestone_data) {
      return res.status(200).json({
        status: 200,
        data: milestone_contract_data, // Still return contract data even if no milestones
        message:
          "Milestone contract fetched successfully but no milestones found for this contract.",
      });
    }

    // Merge contract data with milestone data
    const mergedData = {
      Buyer: buyer,
      Seller: seller,
      ...milestone_contract_data.toObject(), // Convert to plain object
      milestone_data: milestone_data || [], // Provide empty array if no milestones
    };

    // Return merged data
    return res.status(200).json({
      status: 200,
      data: mergedData,
      message: "Milestone contract fetched successfully",
    });
  } catch (err) {
    // Handle errors
    res.status(404).json({
      status: 404,
      success: false,
      error: `${err.message}`,
    });
  }
};

const milestoneUpdateJainish = async (req, res) => {
  const contract_id = req.params.contract_id;
  const milestone_index = req.body.milestone_index;
  const Operation = req.body.operation;

  // Checking: Operation should be DELIVERED or CONFIRMED or RELEASEPAYMENT
  if (
    Operation != "DELIVERED" &&
    Operation != "CONFIRMED" &&
    Operation != "RELEASEPAYMENT"
  ) {
    return res.status(400).json({
      status: 400,
      success: false,
      contract_id: contract_id,
      milestone_index: milestone_index,
      error: `Operation should be DELIVERED or CONFIRMED or RELEASEPAYMENT`,
    });
  }

  try {
    // Establish database connection
    Connection(URL);

    const contractId = mongoose.Types.ObjectId.createFromHexString(
      req.params.contract_id
    );

    // Fetch milestone contract data and populate milestone_id field
    const fetched_contract = await MilestoneContract.findById(contractId);

    // Check if milestone contract data exists
    const fetched_milestone_data = await Milestone.findById(
      fetched_contract.milestone_id
    );

    let role = "NONE";

    const user_id_from_token = extractUserIdAfterToken(req, res);

    // Check if user is authorized to update the milestone & Role decide
    if (
      !fetched_contract.buyer.equals(user_id_from_token) &&
      !fetched_contract.seller.equals(user_id_from_token)
    ) {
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
      return res.status(404).json({
        status: 404,
        data: null,
        message: "No Milestone contract found.",
      });
    }

    // Now i have both contract and milestone data

    // Check if milestone data exists
    if (fetched_milestone_data.milestone.length <= milestone_index) {
      return res.status(404).json({
        status: 404,
        data: null,
        message: "Milestone index not found.",
      });
    }

    switch (role) {
      case "BUYER":
        // Buyer can only update delivery_confirmed_by_buyer

        break;
      case "SELLER":
        // seller can update deleverd_by_seller && relese Payment
        if (Operation == "DELIVERED") {
          //check 1st milestone then direct delivered for the seller, 2nd milestone-->first milestone delivery is or not
        } else if (Operation == "RELEASEPAYMENT") {
          //milestone according payment , also check trustopay got the paymnet or not, check also buyer confirm delivery
        }
        break;
    }

    // Operation Done Successfully
    res.status(200).json({
      status: 200,
      success: true,
      Role: role,
      contract_id: contract_id,
      milestone_index: milestone_index,
      updated_milestone: fetched_contract,
      milestone_data: fetched_milestone_data,
    });
  } catch (err) {
    // Handle errors
    res.status(400).json({
      status: 400,
      success: false,
      contract_id: contract_id,
      milestone_index: milestone_index,
      error: `${err.message}`,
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
};
