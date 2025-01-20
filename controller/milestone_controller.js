const { Connection, Disconnection } = require("../database/connect");
const URL = process.env.MONGO_CONN;
const { Users } = require("../model/user.model");
const { Contract } = require("../model/contract.model");
const { Milestone } = require('../model/milestone.model');
const { MilestoneContract } = require('../model/milestonecontract.model');
const { generateContractId } = require('../helpers/generate_random_id');
const { extractUserIdAfterToken } = require("../middleware/config");
const { validationResult } = require("express-validator");
const mongoose = require('mongoose');
const { RoleContextImpl } = require("twilio/lib/rest/conversations/v1/role");
const { isFunctionMessage } = require("openai/lib/chatCompletionUtils.mjs");


const createMilestone = async (req, res) => {
  const {
    trade_type,
    services,
    project_name,
    project_amount,
    project_deadline,
    sender,
    receiver,
    milestones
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
      contract_unique_id: random_contract_id
    });
    const milestone_create = new Milestone({
      contract_id: contract._id,
      milestone: milestones
    });
    // Store the milestone ID in the contract
    // contract.milestone_id = contract.milestone_id || ''; // Ensure milestones is an array
    contract.milestone_id = (milestone_create._id) || ''; // Add the milestone ID

    console.log(`Contract : ${contract}`);
    console.log(`Milestone : ${milestone_create}`);

    await contract.save();
    await milestone_create.save()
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
        message: "No Milestone found. Please refine your search or use the /all-milestone-fetch endpoint to get all cars.",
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
    const updated_milestone = await Milestone.findByIdAndUpdate(milestone_id, req.body, { new: true });
    console.log("Milestone updated successfully-->", updated_milestone);
    // await Disconnection(URL);
    res.status(201).json({
      status: 201,
      data: updated_milestone,
      message: "Milestone updated successfully :)"
    })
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
        message: "Milestone deleted successfully :)"
      })
    } else {
      console.log("Milestone not exist-->", deleted_milestone);
      res.status(204).json({
        status: 204,
        deleted_data: deleted_milestone,
        message: "Milestone not exist"
      })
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
    milestones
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
  };
  if (trade_type.toLowerCase() === "selling") {
    buyer = receiver;
    seller = sender;
    send_notify_to_buyer = true;
  };

  if (!errors.isEmpty()) {
    console.log(`missing field `, errors);
    res.status(400).json({
      status: 400,
      message: "Something went wrong!",
      error: errors,
    });
  } 
  else {

    try {
      Connection(URL);
      const random_contract_id = generateContractId();
      // Create IST timestamp
      const istTime = new Date().toLocaleString('en-US', {
        timeZone: 'Asia/Kolkata',
        hour12: false
      });


      let total = 0;

      const invalidMilestones = milestones.filter(number => number.milestone_amount && typeof number.milestone_amount !== 'number');

      if (invalidMilestones.length > 0) {
        return res.status(400).json({
          status: 400,
          success: false,
          message: "Milestone amount should be a valid number",
        });
      }
      
      const validationErrors = [];

      if(project_amount <= 200 || project_amount >= 9900000){
        validationErrors.push("Project amount should be between 200 and 9900000");
      }

      // Iterate through each milestone to validate and initialize fields
      milestones.forEach((milestone) => {
        // Validate milestone title
        if (!milestone.hasOwnProperty('title') || milestone.title === null || milestone.title === "") {
          validationErrors.push("Milestone title is required");
        }

        // Validate milestone start date
        if (!milestone.hasOwnProperty('milestone_start_date') || milestone.milestone_start_date === null || milestone.milestone_start_date === "") {
          validationErrors.push("Milestone start date is required");
        }

        // Validate milestone due date
        if (!milestone.hasOwnProperty('milestone_due_date') || milestone.milestone_due_date === null || milestone.milestone_due_date === "") {
          validationErrors.push("Milestone due date is required");
        }

        // Validate milestone amount
        if (!milestone.hasOwnProperty('milestone_amount') || milestone.milestone_amount === null || milestone.milestone_amount === "" || milestone.milestone_amount >= 100) {
          validationErrors.push("Milestone amount is required and should be at least 100");
        }

        // Check if milestone amount is a valid number and add to total
        if (typeof milestone.milestone_amount === 'number') {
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
      if (validationErrors.length > 0) {
        return res.status(400).json({
          status: 400,
          success: false,
          message: validationErrors.join(", "),
        });
      }
      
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
        contract_created: new Date()
      };
      const receiver_data = await Users.findById({ _id: receiver });
      const sender_data = await Users.findById({ _id: sender });
      // console.log("fcm-token-->",sender_data);
      // console.log(contract_create_query);

      const contract_create = new Contract(contract_create_query);
      const milestone_create = new Milestone({
        contract_id: contract_create._id,
        milestone: milestones
      });
      // Store the milestone ID in the contract
      // contract.milestone_id = contract.milestone_id || ''; // Ensure milestones is an array
      // contract_create.milestone_id=(milestone_create._id) || ''; // Add the milestone ID

      console.log(`Contract : ${contract_create}`);
      console.log(`Milestone : ${milestone_create}`);

      const milestone_contract_create = await milestone_create.save();
      contract_create.milestone_id = milestone_contract_create._id; // Set the milestone ID
      const user_contract_create = await (await contract_create.save()).populate({ path: "milestone_id" });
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
        const { user_contracts } = insert_contract_id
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
    const milestone_contract_details = await Milestone.findById({ _id: milestone_id });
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
    const user_contract_data = await Contract.find(query).populate({ path: 'milestone_id' });
    // const {milestone_id} = user_contract_data;
    // const milestone_contract_data = await Milestone.findById(milestone_id);
    const milestones = user_contract_data.map(contract => contract.milestone_id);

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
    milestones

  } = req.body;
  const project_deadline_in_date_format = new Date(project_deadline);
  const update_query = {
    trade_type,
    services,
    project_name,
    project_amount,
    project_deadline: project_deadline_in_date_format,
    receiver,
    milestones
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
      const exist_contract = await Contract.findById(contract_id).populate({ path: "milestone_id" });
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

  console.log(milestone_index)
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
        const updated_milestone = await Milestone.updateOne(
          { _id: milestone_id, milestone: { $elemMatch: { milestone_index } } },
          {
            $set: { "milestone.$.delivered_by_seller": true } // Set delivered_by_seller to true
          },
          { new: true } // Return the updated document
        );
        console.log(updated_milestone);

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
  const contract_id = req.params.contract_id;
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
        const updated_contract = await Contract.findByIdAndUpdate(
          { _id: contract_id },
          { $set: { "project_milestone_timeline.buyer_confirms_delivery": true } },
          { new: true }
        );
        if (updated_contract) {
          const { buyer, seller, project_name } = updated_contract;
          const seller_data = await Users.findById({ _id: seller });
          const buyer_data = await Users.findById({ _id: buyer });

          if (seller_data || buyer_data) {

            const { fcm_token: seller_token, username: seller_username } = seller_data
            const { fcm_token: buyer_token, username: buyer_username } = buyer_data
            if (seller_token) {
              //firebase notification
              console.log("from Buyer contract is successfully confirmed delivered");
              let sellerMessage;
              let firebase_data = {
                screenId: contract_id,
                screen: "ContractScreen"

              };
              sellerMessage = `${buyer_username} has confirmed the delivery of "${project_name}". You can withdraw your payment.`;
              const response_from_firebase = await sendNotificationFromFirebase(seller_token, project_name, sellerMessage, firebase_data);
              console.log("in return from firebase -->", response_from_firebase);

            }
          }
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

const getContractWithMilestones = async (req, res) => {
  // Extract contract ID from request parameters

  const contractId = mongoose.Types.ObjectId.createFromHexString(req.params.contract_id);
  try {
    // Establish database connection
    Connection(URL);

    // Fetch milestone contract data and populate milestone_id field
    const milestone_contract_data = await MilestoneContract.findById(contractId).populate('milestone_id');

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
    if (!milestone_contract_data.buyer.equals(userid) && !milestone_contract_data.seller.equals(userid)) {
      return res.status(400).json({
        status: 400,
        message: "You are not authorized to view this contract",
      });
    }

    const buyer = await Users.findById(milestone_contract_data.buyer).select('email phone username');

    const seller = await Users.findById(milestone_contract_data.seller).select('email phone username');




    // Fetch milestone data associated with the contract
    const milestone_data = await Milestone.find({ contract_id: milestone_contract_data._id });

    // Check if milestone data exists
    if (!milestone_data) {
      return res.status(200).json({
        status: 200,
        data: milestone_contract_data, // Still return contract data even if no milestones
        message: "Milestone contract fetched successfully but no milestones found for this contract.",
      });
    }

    // Merge contract data with milestone data
    const mergedData = {
      Buyer: buyer,
      Seller: seller,
      ...milestone_contract_data.toObject(), // Convert to plain object
      milestone_data: milestone_data || [] // Provide empty array if no milestones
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
  if (Operation != "DELIVERED" && Operation != "CONFIRMED" && Operation != "RELEASEPAYMENT") {
    return res.status(400).json({
      status: 400,
      success: false,
      contract_id: contract_id,
      milestone_index: milestone_index,
      error: `Operation should be DELIVERED or CONFIRMED or RELEASEPAYMENT`
    });
  }

  try {

    // Establish database connection
    Connection(URL);

    const contractId = mongoose.Types.ObjectId.createFromHexString(req.params.contract_id);

    // Fetch milestone contract data and populate milestone_id field
    const fetched_contract = await MilestoneContract.findById(contractId)

    // Check if milestone contract data exists
    const fetched_milestonedata = await Milestone.findById(fetched_contract.milestone_id)

    let role = "NONE";

    const user_id_from_token = extractUserIdAfterToken(req, res);

    // Check if user is authorized to update the milestone & Role decide
    if (!fetched_contract.buyer.equals(user_id_from_token) && !fetched_contract.seller.equals(user_id_from_token)) {
      return res.status(404).json({
        status: 404,
        data: null,
        message: "You are not authorized to update this milestone.",
      });
    }
    else {
      if (user_id_from_token == fetched_contract.buyer) {
        role = "BUYER";
      }
      else {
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
    if (fetched_milestonedata.milestone.length <= milestone_index) {
      return res.status(404).json({
        status: 404,
        data: null,
        message: "Milestone index not found.",
      });
    }

    switch (role) {

      case "SELLER":
        // seller can update deleverd_by_seller && relese Payment
        if (Operation == "DELIVERED") {


          if(milestone_index > 1){

            if(fetched_milestonedata.milestone[milestone_index - 1].delivered_by_seller == true){
              const updated_milestone = await Milestone.updateOne(
                { _id: fetched_contract.milestone_id, milestone: { $elemMatch: { milestone_index } } },
                {
                  $set: { "milestone.$.delivered_by_seller": true } // Set delivered_by_seller to true
                },
                { new: true } // Return the updated document
              );
            }
            else{
              return res.status(404).json({
                status: 404,
                success: false,
                contract_id: contract_id,
                milestone_index: milestone_index,
                error: `Previous milestone not delivered by seller`
              });
            }

          }
          else if(milestone_index == 1){
            const updated_milestone = await Milestone.updateOne(
              { _id: fetched_contract.milestone_id, milestone: { $elemMatch: 1 } },
              {
                $set: { "milestone.$.delivered_by_seller": true } // Set delivered_by_seller to true
              },
              { new: true } // Return the updated document
            );

          }
        }
        else if (Operation == "RELEASEPAYMENT") {
        }
        break;
      case "BUYER":
        // Buyer can only update delivery_confirmed_by_buyer
        if (Operation == "CONFIRMED") {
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
      milestone_data: fetched_milestonedata
    });
  }

  // Handle errors
  catch (err) {
    res.status(400).json({
      status: 400,
      success: false,
      contract_id: contract_id,
      milestone_index: milestone_index,
      error: `${err.message}`
    });
  }


}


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
  getContractWithMilestones,
  milestoneUpdateJainish
}