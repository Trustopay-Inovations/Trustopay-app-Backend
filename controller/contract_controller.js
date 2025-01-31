const { Connection, Disconnection } = require("../database/connect");
const URL = process.env.MONGO_CONN;
const { Users } = require("../model/user.model");
const { Contract } = require("../model/contract.model");
const { AI_Subscription } = require('../model/ai_subscription.model')
const { validationResult, body } = require("express-validator");
const crypto = require("crypto");
// Set the encryption key and initialization vector (IV)
const key = crypto.randomBytes(32); // 256-bit key
const iv = crypto.randomBytes(16); // 128-bit IV
const cipher = crypto.createCipheriv("aes-256-cbc", key, iv);
const { generateContractId } = require('../helpers/generate_random_id');
const { extractUserIdAfterToken } = require("../middleware/config");
const { sendNotificationFromFirebase } = require("./notification_controller");
const { OpenAI } = require('openai');  // Updated import for v4.x.x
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
      contract_unique_id: random_contract_id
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

//this API's is used for project creation contract

const generateContractWithOpenSeaAi = async (req, res) => {
  const { role, description } = req.body;
  // Check if req.user is available
  if (!req.user || !req.user._id) {
    return res.status(401).json({
      status: 401,
      success: false,
      message: 'User authentication required. Please log in.',
    });
  }
  const userId = req.user._id; // Assuming user ID is available in req.user
  // console.log("in contract controller-->",req.user);

  // Input validation and sanitization
  if (!role?.trim() || !description?.trim()) {
    return res.status(400).json({
      success: false,
      error: 'Both "role" and "description" fields are required and cannot be empty.'
    });
  };

  // Check description length for free tier
  if (description.length > 300) {
    return res.status(400).json({
      status: 400,
      success: false,
      error: 'For free tier, you have only 300 character limits.'
    });
  };
  Connection(URL);
  // Fetch user subscription details
  const subscription = await AI_Subscription.findOne({ user_owned_id: userId });
  if (!subscription) {
    return res.status(404).json({
      success: false,
      error: 'User subscription not found.'
    });
  };

  const { type, free_tier_usage, paid_tier_usage } = subscription;
  const is_free_tier = type === 'free';
  const is_paid_tier = type === 'paid';
  const active_status = 'active';

  // Check usage limits
  if ((is_free_tier && free_tier_usage.status === active_status && free_tier_usage.requests_made >= free_tier_usage.request_limit) ||
    (is_paid_tier && paid_tier_usage.status === active_status && paid_tier_usage.requests_made >= paid_tier_usage.request_limit)) {
    return res.status(403).json({
      status: 403,
      success: false,
      error: `${is_free_tier ? 'Free' : 'Paid'} tier limits exceeded. Please upgrade your subscription.`,
    });
  }

  // OpenAI prompt
  const prompt = `
   Based on the following inputs:
   1. Role: ${role.trim()}
   2. Work Description:  ${description.trim()}
   
   Generate a detailed response for the following questions in JSON format:
   - Contract title or name
   - Project budget (in INR as an integer, if user enters bigger and smaller value, then clamp it between 10 to 99000 and remove from description)
   - Contract deadline (in integer like how many days)
   - Ownership rights (either 'Buyer' or 'Seller')
   - Number of revisions (integer value)
   
   Please ensure the response includes:
   - A contract title or name based on the work description.
   - Description will be (10 to 15 lines is must) based on "${description.trim()}"
   - A budget estimate in INR as an integer value between 10 to 99000 (if user enters diffrent value then clamp it between 10 to 99000).
   - Ownership rights should be either 'Buyer' or 'Seller'.
   - The number of revisions should be an integer value.
   
   The response should be structured as follows:
   {
     "Response": [
       {
         "Question": "Will you be creating it as a buyer or a seller?",
         "answer": "${role.trim()}"
       },
       {
         "Question": "What will be your Contract name?",
         "answer": "[Contract Title]"
       },
       {
         "Question": "Description",
         "answer": "[Description]"
       },
       {
         "Question": "What will be your project budget?",
         "answer": "[Budget Value]"
       },
       {
         "Question": "What will be your Contract deadline?",
         "answer": "[Integer Value without any operators and symbols and special characters]"
       },
       {
         "Question": "Ownership rights",
         "answer": "[Buyer or Seller]" 
       {
         "Question": "Number of revisions",
         "answer": "[Integer Value]"
       }
     ]
   }`;


  try {
    // Call OpenAI API
    const response = await openai.chat.completions.create({
      model: 'gpt-3.5-turbo',  // or use 'gpt-4' depending on availability
      messages: [
        { role: 'user', content: prompt },
        { role: 'system', content: `You are a lawyer and if there is a lack of data like date and pricing use your calculation to add it and you are making for ${role} and giving it to another party so make description meaningfull` }
      ],
    });

    console.log(`response in genrate with ai contrat ${JSON.stringify(response)}`);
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

    } else {

      // For paid tier, we can log the usage if needed, but no limits
      // Example: Log the usage or perform any other action if required
      console.log(`Paid user ${userId} generated a contract without limits.`);
      subscription.paid_tier_usage.requests_made += 1;

    }
    await subscription.save();
    res.status(200).json({
      status: 200,
      success: true,
      generatedResponse: JSON.parse(aiResponse),
    });
  } catch (error) {
    console.error('Error calling OpenAI API:', error.message);
    res.status(500).json({
      error: 'Failed to generate contract details. Please try again later.',
    });
  }
};


const milestoneContractWithAi = async (req, res) => {
  const { role, description } = req.body;
  // Check if req.user is available
  if (!req.user || !req.user._id) {
    return res.status(401).json({
      status: 401,
      success: false,
      message: 'User authentication required. Please log in.',
    });
  }
  const userId = req.user._id; // Assuming user ID is available in req.user
  // console.log("in contract controller-->",req.user);

  // Input validation and sanitization
  if (!role?.trim() || !description?.trim()) {
    return res.status(400).json({
      success: false,
      error: 'Both "role" and "description" fields are required and cannot be empty.'
    });
  };

  // Check description length for free tier
  if (description.length > 300) {
    return res.status(400).json({
      status: 400,
      success: false,
      error: 'For free tier, you have only 300 character limits.'
    });
  };
  Connection(URL);
  // Fetch user subscription details
  const subscription = await AI_Subscription.findOne({ user_owned_id: userId });
  if (!subscription) {
    return res.status(404).json({
      success: false,
      error: 'User subscription not found.'
    });
  };

  const { type, free_tier_usage, paid_tier_usage } = subscription;
  const is_free_tier = type === 'free';
  const is_paid_tier = type === 'paid';
  const active_status = 'active';

  // Check usage limits
  if ((is_free_tier && free_tier_usage.status === active_status && free_tier_usage.requests_made >= free_tier_usage.request_limit) ||
    (is_paid_tier && paid_tier_usage.status === active_status && paid_tier_usage.requests_made >= paid_tier_usage.request_limit)) {
    return res.status(403).json({
      status: 403,
      success: false,
      error: `${is_free_tier ? 'Free' : 'Paid'} tier limits exceeded. Please upgrade your subscription.`,
    });
  }

  // OpenAI prompt
  const prompt = `
  Based on the following inputs:
  1. Role: ${role.trim()}
  2. Work Description: ${description.trim()}

  Generate a detailed response in JSON format with the following structure:
  {
    "trade_type": "[Selling or Buying based on the role]",
    "services": "[Service type based on the description]",
    "project_name": "[Exact project name from the description]",
    "project_deadline": "[Deadline in ISO 8601 format]",
    "Description": "[Detailed description based on the input description]",
    "milestones": [
      // Automatically generate milestones based on the project description
    ]
  }

  Instructions:
  - Determine "trade_type" based on the role (either 'Selling' or 'Buying').
  - Identify "services" based on the work description.
  - Use the exact project name mentioned in the work description for "project_name".
  - Set "project_deadline" in ISO 8601 format. Use a reasonable estimate if not provided.
  - Provide a detailed "Description" based on the input description.
  - Automatically generate milestones with the following details:
    - Descriptive title
    - Start and due dates in ISO 8601 format
    - Amount in Indian paisa
    - Detailed description
    - Include between 1 to 10 milestones
    - Distribute the total project budget across milestones
    - Ensure milestones cover the entire project timeline
    - Use reasonable estimates for dates and amounts

  Milestone Generation Guidelines:
  - Break down the project into logical phases or tasks.
  - Each phase or task should become a milestone.
  - Assign a title, start date, due date, amount, and description for each milestone.
  - Ensure milestones logically follow each other and cover the entire project timeline.
  - Use reasonable estimates for start and due dates based on the project deadline.
  - Distribute the total project budget across the milestones.
  - Provide clear and concise descriptions for each milestone.
  - The total amount of all milestones should match the project budget.
  - Milestone due dates should not exceed the project deadline.
  - Milestone start dates should be after the previous milestone's due date.
  - Milestone amounts should be reasonable and reflect the work involved.
  - Milestone descriptions should be meaningful and relevant to the project.
  - Milestone titles should be descriptive and reflect the task or phase.
  - Milestone start and due dates should be realistic and achievable.

  Budget Constraints:
  - If the project budget is specified in the description, clamp it between 200 paisa and 99,000 INR (9,90,000 paisa) and use that amount for the total project budget.
  - Recognize local keywords for the project budget such as "lakhs," "thousands," "INR,", "Rupees" and convert them to a numerical value in Indian paisa.
  - If the project budget is not specified, generate a reasonable budget between 200 paisa and 99,000 INR (9,90,000 paisa) based on the project scope and complexity.
  - Ensure the sum of all milestone amounts falls within the specified or calculated project budget.

  Example Response Structure:
  {
    "trade_type": "Buying",
    "services": "Mobile Design",
    "project_name": "Art and Craft Mobile Design",
    "project_deadline": "2023-08-31T23:59:59.000Z",
    "Description": "As a buyer, I am seeking a mobile design for an art and craft project. The objective is to create a visually captivating and user-friendly mobile application that complements the aesthetic aspects of art and craft. The budget allocated for this project is 500 paisa, with a focus on maintaining the artistic integrity and appeal of the design.",
    "milestones": [
      {
        "title": "Initial Design Concepts",
        "milestone_start_date": "2023-07-01T00:00:00.000Z",
        "milestone_due_date": "2023-07-15T23:59:59.000Z",
        "milestone_amount": 100,
        "description": "Generate initial design concepts based on the art and craft theme, including color schemes, typography, and overall layout."
      }
      // Additional milestones will be generated by the AI
    ]
  }
`;



  try {
    // Call OpenAI API
    const response = await openai.chat.completions.create({
      model: 'gpt-3.5-turbo',  // or use 'gpt-3.5-turbo' depending on availability
      messages: [
        { role: 'user', content: prompt.trim() },
        { role: 'system', content: `You are a lawyer. If there is a lack of data like date and pricing, use your calculations to add it. You are making this for ${role} and giving it to another party, so make the description meaningful.` }
      ],
    });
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

    } else {

      // For paid tier, we can log the usage if needed, but no limits
      // Example: Log the usage or perform any other action if required
      console.log(`Paid user ${userId} generated a contract without limits.`);
      subscription.paid_tier_usage.requests_made += 1;

    }
    await subscription.save();
    res.status(200).json({
      status: 200,
      success: true,
      generatedResponse: JSON.parse(aiResponse),
    });
  } catch (error) {
    console.error('Error calling OpenAI API:', error.message);
    res.status(500).json({
      error: 'Failed to generate contract details. Please try again later.',
    });
  }
}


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
  let buyer, seller;
  let send_notify_to_buyer = false;
  const project_deadline_in_date_format = new Date(project_deadline);
  buyer = sender;
  seller = receiver;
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
  } else {
    try {
      Connection(URL);
      const random_contract_id = generateContractId();
      // Create IST timestamp
      const istTime = new Date().toLocaleString('en-US', {
        timeZone: 'Asia/Kolkata',
        hour12: false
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
        contract_unique_id: random_contract_id,
        contract_created: new Date(istTime)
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
          const { fcm_token: receiver_token, username: reciever_username } = receiver_data
          const { fcm_token: sender_token, username: sender_username } = sender_data

          if (sender_token || receiver_token) {
            // console.log("pres pres");
            let firebase_data = {
              screenId: _id.toString(),
              screen: "ContractScreen"
            };
            // Notification messages
            // const senderMessage = `Contract created successfully and sent to ${reciever_username}`;
            const receiverMessage = `${sender_username} wants to create a contract with you for the project ${project_name}. Please review and respond.`;

            // Send notifications
            //     const response_from_firebase = await Promise.all([
            // sendNotificationFromFirebase(sender_token, project_name,senderMessage,firebase_data),
            //     ]);
            const response_from_firebase = await sendNotificationFromFirebase(receiver_token, project_name, receiverMessage, firebase_data);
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
      };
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

      console.log("update-contract", updatedContract);
      const { sender, receiver, seller, buyer, project_name, _id } = updatedContract;

      const sender_data = await Users.findById({ _id: sender });
      const receiver_data = await Users.findById({ _id: receiver });
      //  const seller_data  = await Users.findById({_id:seller});
      //  const buyer_data  = await Users.findById({_id:buyer});

      if (sender_data || receiver_data) {
        const { fcm_token: sender_token, username: sender_username } = sender_data
        const { fcm_token: receiver_token, username: receiver_username } = receiver_data
        // const {fcm_token: seller_token,username:seller_username} = seller_data
        // const {fcm_token: buyer_token,username:buyer_username} = buyer_data
        if (sender_token || receiver_token) {
          // let buyerMessage 
          // let sellerMessage;
          // let receiverMessage;
          let senderMessage;
          let firebase_data = {
            screenId: _id.toString(),
            screen: "ContractScreen"
          };
          if (action_type === "ACCEPTED") {

            // Notification messages
            // buyerMessage= `Contract verified and accepted, proceed to make payment`;
            // sellerMessage= `Contract verified and accepted`;
            // const response_from_firebase = await Promise.all([
            //   sendNotificationFromFirebase(buyer_token, project_name,buyerMessage,firebase_data),
            //   sendNotificationFromFirebase(seller_token, project_name,sellerMessage,firebase_data),
            // ]);

            senderMessage = `${receiver_username} has accepted the contract "${project_name}". You can proceed with the next steps.`
            const response_from_firebase = await sendNotificationFromFirebase(sender_token, project_name, senderMessage, firebase_data);
            console.log("in return from firebase -->", response_from_firebase);

          }
          if (action_type === "DECLINED") {
            senderMessage = `${receiver_username} has declined the contract for the project "${project_name}". Please review the details and revise if necessary.`;
            const response_from_firebase = await sendNotificationFromFirebase(sender_token, project_name, senderMessage, firebase_data);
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
        Connection(URL);
        const updated_contract = await Contract.findByIdAndUpdate(
          { _id: contract_id },
          { $set: { "project_milestone_timeline.seller_delivered_project": true } },
          { new: true }
        );
        if (updated_contract) {
          const { buyer, seller, project_name } = updated_contract;
          const seller_data = await Users.findById({ _id: seller });
          const buyer_data = await Users.findById({ _id: buyer });


          if (seller_data || buyer_data) {

            const { fcm_token: seller_token, username: seller_username } = seller_data;
            const { fcm_token: buyer_token, username: buyer_username } = buyer_data;
            if (buyer_token) {
              //firebase notification
              let buyerMessage;
              let firebase_data = {
                screenId: contract_id,
                screen: "ContractScreen"

              };
              // sellerMessage = `Congratulations! Your project has been successfully submitted to the ${buyer_username} .`
              buyerMessage = `${seller_username} has submitted the work for the project "${project_name}". Please review it and confirm if everything is good.`;
              const response_from_firebase = await sendNotificationFromFirebase(buyer_token, project_name, buyerMessage, firebase_data);
              console.log("in return from firebase -->", response_from_firebase);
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
const testingContractWithOpenSeaAi = async (req, res) => {
  const { role, description } = req.body;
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
      model: 'gpt-3.5-turbo',  // or use 'gpt-4' depending on availability
      messages: [
        { role: 'user', content: prompt },
        { role: 'system', content: `You are a lawyer and if there is a lack of data like date and pricing use your calculation to add it and you are making for ${role} and giving it to another party so make description meaningfull` }
      ],
    });

    console.log(`response in genrate with ai contrat ${JSON.stringify(response)}`);
    const aiResponse = response.choices[0].message.content.trim();
    console.log(`AI RESPONSE--> ${JSON.parse(aiResponse)}`);
    res.status(200).json({
      status: 200,
      success: true,
      generatedResponse: JSON.parse(aiResponse),
    });
  } catch (error) {
    console.log(`Error : ${error}`);

  }
}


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
  testingContractWithOpenSeaAi,
  milestoneContractWithAi
};
