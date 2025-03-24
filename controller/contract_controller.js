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
const { generateContractId } = require('../helpers/generate_random_id');
const { sendNotificationFromFirebase } = require("./notification_controller");
const { OpenAI } = require('openai');  // Updated import for v4.x.x
const OPEN_SEA_API_KEY = process.env.OPEN_SEA_API_KEY;

// Initialize OpenAI API
const openai = new OpenAI({
  apiKey: OPEN_SEA_API_KEY, // Replace with your OpenAI API key
});

// ----------------------------------------------------------------------------------------------------------------------

// Function to generate AI response using OpenAI
const milestone_generate_with_openai = async (role, description, currentDate) => {
  const prompt = `
    Based on the following inputs:
    1. Role: ${role.trim()}
    2. Work Description: ${description.trim()}
    3. Current Date: ${currentDate}

    Generate a detailed response in JSON format:
    {
      "trade_type": "[Selling or Buying]",
      "services": "[Service type]",
      "project_name": "[Project name]",
      "project_deadline": "[Deadline in ISO 8601 format]",
      "Description": "[Detailed description]",
      "project_budget": "[Total project budget in Paisa (between 200 and 9900000)]",
      "milestones": [
        // Milestones
      ]
    }

    Instructions:

    - **Trade Type:** Determine whether the project involves "Selling" or "Buying" based on the role and work description.
    - **Services:** Identify the type of service being offered or requested.
    - **Project Name:** Generate a suitable name for the project based on the work description.
    - **Project Deadline:** Specify the deadline for the project in ISO 8601 format.
    - **Description:** Provide a detailed description of the project.
    - **Project Budget:** Determine the "project_budget" in Paisa. If the user provides a budget, convert it to Paisa (if necessary) and **clamp it between 200 and 9900000 (inclusive).**  If the user-provided budget is outside this range, adjust it to the nearest limit (e.g., a budget of 1 would become 200, and a budget of 10000000 would become 9900000). If no budget is provided, estimate a *reasonable* budget within this range based on the project scope and complexity.  Be realistic and avoid extreme values. Express the budget in whole Paisa (no decimals).
    - **Milestone Generation:**
      - Generate between 1 and 10 milestones.
      - Each milestone must have:
        - "title": A descriptive title.
        - "milestone_start_date": Start date in ISO 8601 format.
        - "milestone_due_date": Due date in ISO 8601 format.
        - "milestone_amount": Amount in Paisa. **These amounts MUST add up exactly to the project_budget.**  Express milestone amounts in whole Paisa (no decimals).
        - "description": A detailed description.
      - **Important:** The milestone amounts should be *reasonable* and reflect the relative effort involved in each milestone. Do not simply divide the budget evenly unless the project is truly structured that way. Consider the typical phases of a project:
        - **Initiation/Planning:** Often involves requirements gathering, design, and initial setup.
        - **Execution:** The main work of the project, often divided into multiple milestones.
        - **Monitoring/Control:** Testing, quality assurance, and progress tracking.
        - **Closure:** Final delivery, deployment, and documentation.
      - The distribution of the budget across these phases will vary depending on the project type.  For example, a research project might allocate more budget to the "Initiation/Planning" phase, while a construction project might allocate more to the "Execution" phase.
      - Milestones must cover the entire project timeline.
      - Milestone due dates must not exceed the project deadline.
      - Milestone start dates should be after the previous milestone's due date.
      - The first milestone's start date should be the current date provided in the input.

    **Example (General Guidance - Adapt to the specific project):**

    While the specific amounts will vary, think in terms of *proportions* for different project phases:

    * **Smaller/Simpler Projects:** Might have a more even distribution of budget across milestones.
    * **Complex Projects:** Might have a larger proportion of the budget allocated to the "Execution" phase, which could be broken down into multiple milestones.
    * **Research-Oriented Projects:** Might have a larger proportion allocated to "Initiation/Planning" and "Monitoring/Control."

    **Provide similar general guidance in your responses, adapting the proportions to the specific project described by the user.**  Use whole Paisa (no decimals) in your examples.

    **Ensure the following to avoid errors:**
    - The "project_budget" must be a whole number between 200 and 9900000.
    - The sum of "milestone_amount" in all milestones must exactly equal the "project_budget".
    - All dates must be in ISO 8601 format.
    - Each milestone must have a unique and descriptive "title".
    - The "description" for each milestone should be detailed and relevant to the milestone's title.
    - The "milestone_start_date" and "milestone_due_date" must be logically sequenced and not overlap.
    - The "project_deadline" must be after the last milestone's "milestone_due_date".

    **Example Response:**
    {
      "trade_type": "Selling",
      "services": "Web Development",
      "project_name": "E-commerce Website Development",
      "project_deadline": "2023-12-31",
      "Description": "Development of a full-featured e-commerce website.",
      "project_budget": 600000,
      "milestones": [
        {
          "title": "Requirement Gathering",
          "milestone_start_date": "2023-10-01",
          "milestone_due_date": "2023-10-15",
          "milestone_amount": 60000,
          "description": "Gather and document all project requirements."
        }
        // Generate more milestones here
      ]
    }
`;

  try {
    const response = await openai.chat.completions.create({
      model: 'gpt-3.5-turbo',
      messages: [
        { role: 'user', content: prompt.trim() },
        { role: 'system', content: `You are a helpful assistant specializing in generating project proposals. Pay close attention to budget calculations and ensure the milestone amounts add up to the total project budget. Prioritize accuracy and completeness in your responses.` }
      ],
    });

    return response.choices[0].message.content.trim();
  } catch (error) {
    console.error('Error calling OpenAI API:', error.message);
    throw new Error('Failed to generate AI response. Please try again later.');
  }
};

// Function to process and validate AI response
const processAiResponse = (aiResponse) => {
  let parsedResponse;
  try {
    parsedResponse = JSON.parse(aiResponse);
  } catch (parseError) {
    console.error('Error parsing AI response:', parseError.message);
    throw new Error('Failed to parse AI response. Please try again later.');
  }

  // Validate the parsed response
  if (!parsedResponse || !parsedResponse.project_budget || !Array.isArray(parsedResponse.milestones)) {
    console.error('Invalid AI response structure:', parsedResponse);
    throw new Error('Invalid AI response structure. Please try again later.');
  }

  // Check if milestone amounts add up to the project budget
  const totalMilestoneAmount = parsedResponse.milestones.reduce((sum, milestone) => sum + milestone.milestone_amount, 0);
  if (totalMilestoneAmount !== parsedResponse.project_budget) {

    if (totalMilestoneAmount <= 9900000 && totalMilestoneAmount >= 200) {

      parsedResponse.project_budget = totalMilestoneAmount;
      console.log("milestone ammount is not matching up but it is in range of 200 to 9900000------>", totalMilestoneAmount);
      return parsedResponse;
    }

    console.error('Milestone amounts do not add up to the project budget:', {
      totalMilestoneAmount,
      projectBudget: parsedResponse.project_budget,
    });
    throw new Error('Milestone amounts do not add up to the project budget. Please try again later.');
  }

  return parsedResponse;
};

// Main function to handle the milestone contract generation with AI
const milestoneContractWithAi = async (req, res) => {
  const { role, description, currentDate } = req.body;

  // Check if req.user is available
  if (!req.user || !req.user._id) {
    return res.status(401).json({
      status: 401,
      success: false,
      message: 'User authentication required. Please log in.',
    });
  }

  const userId = req.user._id; // Assuming user ID is available in req.user

  // Input validation and sanitization
  if (!role?.trim() || !description?.trim()) {
    return res.status(400).json({
      success: false,
      error: 'Both "role" and "description" fields are required and cannot be empty.'
    });
  }

  // Check description length for free tier
  if (description.length > 300) {
    return res.status(400).json({
      status: 400,
      success: false,
      error: 'For free tier, you have only 300 character limits.'
    });
  }

  Connection(URL);

  // Fetch user subscription details
  const subscription = await AI_Subscription.findOne({ user_owned_id: userId });
  if (!subscription) {
    return res.status(404).json({
      success: false,
      error: 'User subscription not found.'
    });
  }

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

  let parsedResponse;
  let attempts = 0;
  const maxAttempts = 3;

  // Loop to handle retries if processing fails
  while (attempts < maxAttempts) {
    try {
      console.log(`Attempt ${attempts + 1} to generate contract details with OpenAI.`);
      const aiResponse = await milestone_generate_with_openai(role, description, currentDate);
      parsedResponse = processAiResponse(aiResponse);
      // If processing is successful, break the loop
      break;
    } catch (error) {
      attempts++;
      if (attempts >= maxAttempts) {
        return res.status(500).json({
          error: 'Failed to generate contract details after multiple attempts. Please try again later.',
        });
      }
    }
  }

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
    generatedResponse: parsedResponse,
  });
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
      const { sender, receiver, seller, buyer, project_name, project_amount, _id } = updatedContract;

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

            //update payable
            await Users.findByIdAndUpdate(
              buyer._id,
              { $inc: { "financial_data.payable": project_amount } }
            );

            //update receivable
            await Users.findByIdAndUpdate(
              seller._id,
              { $inc: { "financial_data.receivable": project_amount } }
            );

            senderMessage = `${receiver_username} has accepted the contract "${project_name}". You can proceed with the next steps.`;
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


module.exports = {
  getProjectContractFromParams,
  getAllProjectContractWithRespectToUser,
  getAllProjectContractWithRespectToReceiver,
  updateContractAcceptanceStatus,
  milestoneContractWithAi
};
