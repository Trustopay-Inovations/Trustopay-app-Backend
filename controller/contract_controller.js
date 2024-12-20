const { Disconnection } = require("../database/connect");
const URL = process.env.MONGO_CONN;
const otpless_client_Id = process.env.OTPLESS_CLIENT_ID;
const otpless_client_Secret = process.env.OTPLESS_CLIENT_SECRET;
const { Users } = require("../model/user.model");
const { Contract } = require("../model/contract.model");
const { AI_Subscription } = require("../model/ai_subscription.model");
const { validationResult, body } = require("express-validator");
const { formFields } = require("../helpers/formfields");
const passwordValidator = require("password-validator");
const crypto = require("crypto");
const bcrypt = require("bcrypt");
const uuid = require("uuid");
const jwt = require("jsonwebtoken");
// Set the encryption key and initialization vector (IV)
const key = crypto.randomBytes(32); // 256-bit key
const iv = crypto.randomBytes(16); // 128-bit IV
const cipher = crypto.createCipheriv("aes-256-cbc", key, iv);
const { generateContractId } = require("../helpers/generate_random_id");
const { extractUserIdAfterToken } = require("../middleware/config");
const { sendNotificationFromFirebase } = require("./notification_controller");
const { OpenAI } = require("openai"); // Updated import for v4.x.x
const OPEN_SEA_API_KEY = process.env.OPEN_SEA_API_KEY;

// Initialize OpenAI API
const openai = new OpenAI({
  apiKey: OPEN_SEA_API_KEY, // Replace with your OpenAI API key
});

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
    const random_contract_id = generateContractId();
    const contract = new Contract({
      trade_type,
      services,
      project_name,
      project_amount,
      project_deadline,
      sender,
      receiver,
      contract_unique_id: random_contract_id,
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
  } catch (err) {
    console.log(err);
    res.status(400).json({
      status: 400,
      success: false,
      error: `${err.message}`,
    });
  }
};

//this API's is used for project creation contract

const generateContractWithOpenSeaAi = async (req, res) => {
  const { role, description } = req.body;
  const userId = req.user._id; // Assuming user ID is available in req.user
  // console.log("in contract controller-->",req.user);

  // Input validation and sanitization
  if (!role?.trim() || !description?.trim()) {
    return res.status(400).json({
      success: false,
      error:
        'Both "role" and "description" fields are required and cannot be empty.',
    });
  }

  // Check description length for free tier
  if (description.length > 300) {
    return res.status(400).json({
      status: 400,
      success: false,
      error: "For free tier, you have only 300 character limits.",
    });
  }
  // Fetch user subscription details
  const subscription = await AI_Subscription.findOne({ user_owned_id: userId });
  if (!subscription) {
    return res.status(404).json({
      success: false,
      error: "User subscription not found.",
    });
  }

  // Check subscription type and usage limits
  const is_free_tier = subscription.type === "free";
  const is_paid_tier = subscription.type === "paid"; // Check if the user has a paid subscription
  const free_usage = subscription.free_tier_usage;
  const paid_usage = subscription.paid_tier_usage;
  const active_status = "active";

  // Check if free tier usage is active
  const is_free_usage_active =
    subscription.free_tier_usage.status === active_status; // Assuming there's an 'active' field in free_usage
  const is_paid_usage_active =
    subscription.paid_tier_usage.status === active_status; // Assuming there's an 'active' field in paid_usage

  console.log(
    `${is_free_usage_active} " " ${is_paid_usage_active} " " ${is_paid_tier} " " ${is_paid_usage_active}`
  );

  // Ensure only one usage type is active at a time
  if (is_free_usage_active && is_paid_usage_active) {
    return res.status(400).json({
      status: 400,
      success: false,
      error:
        "Both free tier and paid tier usage cannot be active at the same time. Please resolve this issue.",
    });
  }

  // Handle free tier usage
  if (is_free_tier && is_free_usage_active) {
    // Check if the user has exhausted their free tier limits
    //  console.log(`${free_usage.requests_made}`);

    if (free_usage.requests_made >= free_usage.request_limit) {
      return res.status(403).json({
        status: 403,
        success: false,
        error: "Free tier limits exceeded. Please upgrade your subscription.",
      });
    }
  }

  // Handle paid tier usage
  if (is_paid_tier && is_paid_usage_active) {
    // Check if the user has exhausted their paid tier limits
    console.log(`Paid usage: ${paid_usage.requests_made}`);

    if (paid_usage.requests_made >= paid_usage.request_limit) {
      return res.status(403).json({
        status: 403,
        success: false,
        error:
          "Paid tier limits exceeded. Please contact support for assistance.",
      });
    }
  }

  // OpenAI prompt
  const prompt = `
  Based on the following inputs:
  1. Role: ${role.trim()}
  2. Work Description:  ${description.trim()}
  
  Generate a detailed response for the following questions in JSON format:
  - Contract title or name
  - Project budget (in INR as an integer)
  - Contract deadline (in integer like how many days)
  - Ownership rights (either 'Buyer' or 'Seller')
  - Number of revisions (integer value)
  
  Please ensure the response includes:
  - A contract title or name based on the work description.
  - Description will be 5 to 10 lines based on "${description}"
  - A budget estimate in INR as an integer value.
  - Ownership rights should be either 'Buyer' or 'Seller'.
  - The number of revisions should be an integer value (e.g., 1, 3, etc.).
  
  The response should be structured as follows:
  {
    "Response": [
      {
        "Question": "Will you be creating it as a buyer or a seller?",
        "answer": "${role}"
      },
      {
        "Question": "What will be your Contract name?",
        "answer": "[Contract Title]"  // GPT will generate this
      },
      {
        "Question": "Description",
        "answer": "[Description]" // GPT will generate this
      },
      {
        "Question": "What will be your project budget?",
        "answer": "[Budget Value]"  // GPT will generate this in INR
      },
      {
        "Question": "What will be your Contract deadline?",
        "answer": "[Integer Value]"  // GPT will generate this
      },
      {
        "Question": "Ownership rights",
        "answer": "[Buyer or Seller]"  // GPT will generate this as either 'Buyer' or 'Seller'
      },
      {
        "Question": "Number of revisions",
        "answer": "[Integer Value]"  // GPT will generate this as an integer
      }
    ]
  }`;

  try {
    // Call OpenAI API
    const response = await openai.chat.completions.create({
      model: "gpt-3.5-turbo", // or use 'gpt-4' depending on availability
      messages: [
        { role: "user", content: prompt },
        {
          role: "system",
          content: `You are a lawyer and if there is a lack of data like date and pricing use your calculation to add it and you are making for ${role} and giving it to another party so make description meaningfull`,
        },
      ],
    });

    console.log(
      `response in genrate with ai contrat ${JSON.stringify(response)}`
    );
    const aiResponse = response.choices[0].message.content.trim();

    // Validate AI response structure
    //  if (!aiResponse?.Response?.length) {
    //   throw new Error('Invalid AI response structure');
    // }

    // Send the response back to the client
    // Update usage statistics
    if (is_free_tier) {
      subscription.free_tier_usage.requests_made += 1;
      // subscription.free_tier_usage.character_used += description.length; // commented for now; waiting for instruction
      await subscription.save();
    } else {
      // For paid tier, we can log the usage if needed, but no limits
      // Example: Log the usage or perform any other action if required
      console.log(`Paid user ${userId} generated a contract without limits.`);
      subscription.paid_tier_usage.requests_made += 1;
      await subscription.save();
    }
    res.status(200).json({
      status: 200,
      success: true,
      generatedResponse: JSON.parse(aiResponse),
    });
  } catch (error) {
    console.error("Error calling OpenAI API:", error.message);
    res.status(500).json({
      error: "Failed to generate contract details. Please try again later.",
    });
  }
};

const getContractById = async (req, res) => {
  try {
    const contract_id = req.params.contract_id;
    const contract = await Contract.findOne({ _id: contract_id })
      .populate("seller", "username")
      .populate("buyer", "username");
    res.status(200).json({
      status: 200,
      success: true,
      contract,
    });
  } catch (error) {
    console.error("Error fetching contract by ID:", error.message);
    res.status(500).json({
      error: "Failed to fetch contract. Please try again later.",
    });
  }
};

const updateSellerDeliveredMilestone = async (req, res) => {
  try {
    const { contract_id, milestone_id } = req.params;

    const contract = await Contract.findById(contract_id);

    if (!contract) {
      return res.status(404).json({
        status: 404,
        success: false,
        message: "Contract not found",
      });
    }

    const milestone = contract.milestones.id(milestone_id);

    if (!milestone) {
      return res.status(404).json({
        status: 404,
        success: false,
        message: "Milestone not found",
      });
    }
    milestone.delevery_confirmed_by_seller = true;

    await contract.save();

    res.status(200).json({
      status: 200,
      success: true,
      contract,
    });
  } catch (error) {
    console.error("Error updating contract:", error.message);
    res.status(500).json({
      status: 500,
      success: false,
      error: "Failed to update contract. Please try again later.",
    });
  }
};

const createContractWitMilestones = async (req, res) => {
  let contract_sender = req.loggedInUser;
  console.log(req.loggedInUser);
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({
      status: 400,
      message: "Something went wrong!",
      error: errors,
    });
  }

  try {
    const {
      trade_type,
      services,
      project_name,
      project_deadline,
      project_description,
      contract_receiver,
      map_data,
      milestones,
    } = req.body;

    const sender = req.loggedInUser;
    const buyer =
      trade_type.toLowerCase() === "selling"
        ? contract_receiver
        : contract_sender;
    const seller =
      trade_type.toLowerCase() === "selling"
        ? contract_sender
        : contract_receiver;
    const send_notify_to_buyer = trade_type.toLowerCase() === "selling";

    // console.log(seller, buyer, contract_receiver, contract_sender);

    const contract = new Contract({
      trade_type,
      services,
      project_name,
      project_deadline: new Date(project_deadline),
      project_description,
      contract_sender: contract_sender,
      contract_receiver,
      buyer,
      seller: seller,
      map_data,
      milestones,
      contract_unique_id: generateContractId(),
      contract_created: new Date(),
      contract_history: [
        {
          event_type: "created",
          updated_by: sender,
          event_summery: `created new contract with ${milestones.length} milestones`,
          date: new Date(),
        },
      ],
      project_amount: milestones.reduce(
        (total, { milestone_amount }) => total + milestone_amount,
        0
      ),
    });

    const user_contract_create = await contract.save();

    if (user_contract_create) {
      const { _id } = user_contract_create;

      const sender_update = Users.findByIdAndUpdate(
        { _id: sender },
        {
          $push: {
            user_contracts: {
              contract_id: _id,
              mutual_person: contract_receiver,
              trade_type,
            },
          },
        },
        { new: true }
      );

      const receiver_update = Users.findByIdAndUpdate(
        { _id: contract_receiver },
        {
          $push: {
            user_contracts: {
              contract_id: _id,
              mutual_person: contract_sender,
              trade_type,
            },
          },
        }
      );

      const [insert_contract_id, insert_on_receiver] = await Promise.all([
        sender_update,
        receiver_update,
      ]);

      const receiver_data = await Users.findById({ _id: contract_receiver });
      const sender_data = await Users.findById({ _id: contract_sender });

      // console.log(receiver_data, sender_data);
      let response_from_firebase;
      if (receiver_data || sender_data) {
        const { fcm_token: receiver_token, username: reciever_username } =
          receiver_data;
        const { fcm_token: sender_token, username: sender_username } =
          sender_data;

        if (sender_token || receiver_token) {
          const firebase_data = {
            screenId: _id.toString(),
            screen: "ContractScreen",
          };

          const receiverMessage = `${sender_username} wants to create a contract with you for the project ${project_name}. Please review and respond.`;

          response_from_firebase = await sendNotificationFromFirebase(
            receiver_data.fcm_token,
            project_name,
            receiverMessage,
            firebase_data
          );

          // console.log("in return from firebase -->", response_from_firebase);
        }
      }

      return res.status(201).json({
        status: 201,
        success: true,
        message: "Contract created successfully",
        data: user_contract_create,
      });
    } else {
      return res.status(401).json({
        status: 401,
        success: false,
        message: "Contract not created :(",
      });
    }
  } catch (err) {
    // console.log(err);
    return res.status(400).json({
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
    milestones,
  } = req.body;

  if (!errors.isEmpty()) {
    console.log(`missing field `, errors);

    res.status(400).json({
      status: 400,
      message: "Something went wrong!",
      error: errors,
    });
  } else {
    try {
      const sender = req.params.id;
      let buyer, seller;
      let send_notify_to_buyer = false;
      const project_deadline_in_date_format = new Date(project_deadline);
      buyer = sender;
      seller = receiver;
      if (trade_type.toLowerCase() === "selling") {
        buyer = receiver;
        seller = sender;
        send_notify_to_buyer = true;
      }

      const random_contract_id = generateContractId();
      // Create IST timestamp
      const istTime = new Date().toLocaleString("en-US", {
        timeZone: "Asia/Kolkata",
        hour12: false,
      });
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
        milestones,
        contract_unique_id: random_contract_id,
        contract_created: new Date(istTime),
      };
      const receiver_data = await Users.findById({ _id: receiver });
      const sender_data = await Users.findById({ _id: sender });
      // console.log("fcm-token-->",sender_data);
      // console.log(contract_create_query);

      const contract_create = new Contract(contract_create_query);
      const user_contract_create = await contract_create.save();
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

        if (receiver_data || sender_data) {
          const { fcm_token: receiver_token, username: reciever_username } =
            receiver_data;
          const { fcm_token: sender_token, username: sender_username } =
            sender_data;

          if (sender_token || receiver_token) {
            // console.log("pres pres");
            let firebase_data = {
              screenId: _id.toString(),
              screen: "ContractScreen",
            };
            // Notification messages
            // const senderMessage = `Contract created successfully and sent to ${reciever_username}`;
            const receiverMessage = `${sender_username} wants to create a contract with you for the project ${project_name}. Please review and respond.`;

            // Send notifications
            //     const response_from_firebase = await Promise.all([
            // sendNotificationFromFirebase(sender_token, project_name,senderMessage,firebase_data),
            //     ]);
            const response_from_firebase = await sendNotificationFromFirebase(
              receiver_token,
              project_name,
              receiverMessage,
              firebase_data
            );
            console.log("in return from firebase -->", response_from_firebase);
          }
        }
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

const getContractBwtweebUsers = async (req, res) => {
  try {
    const otherUserId = req.params.id;
    const loggedInUserId = req.loggedInUser;

    if (otherUserId === loggedInUserId) {
      return res.error(400, "youcannot send contract to yourself");
    }
    if (!loggedInUserId) {
      return res.error(401, "user not logged in", "authentication error");
    }

    const user_data = await Contract.find(
      { sender: otherUserId, reciver: loggedInUserId } || {
        sender: otherUserId,
        reciver: loggedInUserId,
      }
    );

    console.log(otherUserId, req.loggedInUser);
    console.log("this is protected route");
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
    console.log(query);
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

      if (action_type === "ACCEPTED") {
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

      console.log("update-contract", updatedContract);
      const { sender, receiver, seller, buyer, project_name, _id } =
        updatedContract;

      const sender_data = await Users.findById({ _id: sender });
      const receiver_data = await Users.findById({ _id: receiver });
      //  const seller_data  = await Users.findById({_id:seller});
      //  const buyer_data  = await Users.findById({_id:buyer});

      if (sender_data || receiver_data) {
        const { fcm_token: sender_token, username: sender_username } =
          sender_data;
        const { fcm_token: receiver_token, username: receiver_username } =
          receiver_data;
        // const {fcm_token: seller_token,username:seller_username} = seller_data
        // const {fcm_token: buyer_token,username:buyer_username} = buyer_data
        if (sender_token || receiver_token) {
          // let buyerMessage
          // let sellerMessage;
          // let receiverMessage;
          let senderMessage;
          let firebase_data = {
            screenId: _id.toString(),
            screen: "ContractScreen",
          };
          if (action_type === "ACCEPTED") {
            // Notification messages
            // buyerMessage= `Contract verified and accepted, proceed to make payment`;
            // sellerMessage= `Contract verified and accepted`;
            // const response_from_firebase = await Promise.all([
            //   sendNotificationFromFirebase(buyer_token, project_name,buyerMessage,firebase_data),
            //   sendNotificationFromFirebase(seller_token, project_name,sellerMessage,firebase_data),
            // ]);

            senderMessage = `${receiver_username} has accepted the contract "${project_name}". You can proceed with the next steps.`;
            const response_from_firebase = await sendNotificationFromFirebase(
              sender_token,
              project_name,
              senderMessage,
              firebase_data
            );
            console.log("in return from firebase -->", response_from_firebase);
          }
          if (action_type === "DECLINED") {
            senderMessage = `${receiver_username} has declined the contract for the project "${project_name}". Please review the details and revise if necessary.`;
            const response_from_firebase = await sendNotificationFromFirebase(
              sender_token,
              project_name,
              senderMessage,
              firebase_data
            );
            console.log("in return from firebase -->", response_from_firebase);
          }
        }
      }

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
    if (action_type === "SUCCESS") {
      try {
        const updated_contract = await Contract.findByIdAndUpdate(
          { _id: contract_id },
          {
            $set: {
              "project_milestone_timeline.seller_delivered_project": true,
            },
          },
          { new: true }
        );
        if (updated_contract) {
          const { buyer, seller, project_name } = updated_contract;
          const seller_data = await Users.findById({ _id: seller });
          const buyer_data = await Users.findById({ _id: buyer });

          if (seller_data || buyer_data) {
            const { fcm_token: seller_token, username: seller_username } =
              seller_data;
            const { fcm_token: buyer_token, username: buyer_username } =
              buyer_data;
            if (buyer_token) {
              //firebase notification
              let buyerMessage;
              let firebase_data = {
                screenId: contract_id,
                screen: "ContractScreen",
              };
              // sellerMessage = `Congratulations! Your project has been successfully submitted to the ${buyer_username} .`
              buyerMessage = `${seller_username} has submitted the work for the project "${project_name}". Please review it and confirm if everything is good.`;
              const response_from_firebase = await sendNotificationFromFirebase(
                buyer_token,
                project_name,
                buyerMessage,
                firebase_data
              );
              console.log(
                "in return from firebase -->",
                response_from_firebase
              );
              // Send notifications
              // const response_from_firebase = await Promise.all([
              //   sendNotificationFromFirebase(seller_token, project_name,sellerMessage,firebase_data),
              // ]);
            }
          }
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
    if (action_type === "SUCCESS") {
      try {
        const updated_contract = await Contract.findByIdAndUpdate(
          { _id: contract_id },
          {
            $set: {
              "project_milestone_timeline.buyer_confirms_delivery": true,
            },
          },
          { new: true }
        );
        if (updated_contract) {
          const { buyer, seller, project_name } = updated_contract;
          const seller_data = await Users.findById({ _id: seller });
          const buyer_data = await Users.findById({ _id: buyer });

          if (seller_data || buyer_data) {
            const { fcm_token: seller_token, username: seller_username } =
              seller_data;
            const { fcm_token: buyer_token, username: buyer_username } =
              buyer_data;
            if (seller_token) {
              //firebase notification
              console.log(
                "from Buyer contract is successfully confirmed delivered"
              );
              let sellerMessage;
              let firebase_data = {
                screenId: contract_id,
                screen: "ContractScreen",
              };
              sellerMessage = `${buyer_username} has confirmed the delivery of "${project_name}". You can withdraw your payment.`;
              const response_from_firebase = await sendNotificationFromFirebase(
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

module.exports = {
  createContract,
  getAllContract,
  updateContract,
  deleteContract,
  generateContractWithOpenSeaAi,
  projectContractCreate,
  getProjectContractFromParams,
  getAllProjectContractWithRespectToUser,
  getAllProjectContractWithRespectToReceiver,
  updateProjectContractWithRespectToUser,
  updateContractAcceptanceStatus,
  updateSellerDeliveredProject,
  updateBuyerConfirmDeliveredProject,
  getContractBwtweebUsers,
  createContractWitMilestones,
  getContractById,
  updateSellerDeliveredMilestone,
};
