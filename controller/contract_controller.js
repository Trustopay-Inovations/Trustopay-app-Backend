const { Connection } = require("../database/connect");
const URL = process.env.MONGO_CONN;
const { Users } = require("../model/user.model");
const { Contract } = require("../model/contract.model");
const { AI_Subscription } = require("../model/ai_subscription.model");
const { Notification } = require("../model/notification.model");
const { validationResult } = require("express-validator");
const { sendNotificationFromFirebase } = require("./notification_controller");
const { OpenAI } = require("openai"); // Updated import for v4.x.x
const OPEN_SEA_API_KEY = process.env.OPEN_SEA_API_KEY;

// Initialize OpenAI API
const openai = new OpenAI({
  apiKey: OPEN_SEA_API_KEY, // Replace with your OpenAI API key
});

// ----------------------------------------------------------------------------------------------------------------------
// Function to generate AI response using OpenAI

const milestone_generate_with_openai = async (
  role,
  description,
  currentDate
) => {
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
    - **Project Deadline:** First check if there's a specific deadline mentioned in the work description. If found, use that exact date. Otherwise, specify a reasonable deadline in ISO 8601 format.
    - **Description:** Provide a detailed description of the project.
    - **Project Budget:** Determine the "project_budget" in Paisa. IMPORTANT: If the user provides a budget in rupees, you MUST multiply it by 100 to convert to Paisa (e.g., 1000 rupees = 100000 Paisa). After conversion, clamp between 200 and 9900000 Paisa. If no budget is provided, estimate a reasonable budget within this range. Express the budget in whole Paisa (no decimals).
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
      model: "gpt-3.5-turbo",
      messages: [
        { role: "user", content: prompt.trim() },
        {
          role: "system",
          content: `You are a helpful assistant specializing in generating project proposals. Pay close attention to budget calculations and ensure the milestone amounts add up to the total project budget. When user provides budget in rupees, always multiply by 100 to convert to Paisa. Prioritize accuracy and completeness in your responses.`,
        },
      ],
    });

    return response.choices[0].message.content.trim();
  } catch (error) {
    console.error("Error calling OpenAI API:", error.message);
    throw new Error("Failed to generate AI response. Please try again later.");
  }
};

// ----------------------------------------------------------------------------------------------------------------------
// Function to process and validate AI response

const processAiResponse = (aiResponse) => {
  let parsedResponse;
  try {
    parsedResponse = JSON.parse(aiResponse);
  } catch (parseError) {
    console.error("Error parsing AI response:", parseError.message);
    throw new Error("Failed to parse AI response. Please try again later.");
  }

  // Validate the parsed response
  if (
    !parsedResponse ||
    !parsedResponse.project_budget ||
    !Array.isArray(parsedResponse.milestones) ||
    parsedResponse.milestones.length === 0
  ) {
    console.error("Invalid AI response structure:", parsedResponse);
    throw new Error("Invalid AI response structure. Please try again later.");
  }

  // Validate and adjust dates if needed
  const currentDate = new Date();

  // Validate milestone dates
  parsedResponse.milestones = parsedResponse.milestones.map((milestone) => {
    const dueDate = new Date(milestone.milestone_due_date);
    if (dueDate < currentDate) {
      const diffDays = Math.ceil(
        (currentDate - dueDate) / (1000 * 60 * 60 * 24)
      );
      dueDate.setDate(currentDate.getDate() + diffDays);
      milestone.milestone_due_date = dueDate.toISOString().split("T")[0];
    }
    return milestone;
  });

  // Set project deadline to the last milestone's due date
  const lastMilestone =
    parsedResponse.milestones[parsedResponse.milestones.length - 1];
  parsedResponse.project_deadline = lastMilestone.milestone_due_date;

  // Check if milestone amounts add up to the project budget
  const totalMilestoneAmount = parsedResponse.milestones.reduce(
    (sum, milestone) => sum + milestone.milestone_amount,
    0
  );
  if (totalMilestoneAmount !== parsedResponse.project_budget) {
    if (totalMilestoneAmount <= 9900000 && totalMilestoneAmount >= 200) {
      parsedResponse.project_budget = totalMilestoneAmount;
      console.log(
        "milestone amount is not matching up but it is in range of 200 to 9900000------>",
        totalMilestoneAmount
      );
      return parsedResponse;
    }

    console.error("Milestone amounts do not add up to the project budget:", {
      totalMilestoneAmount,
      projectBudget: parsedResponse.project_budget,
    });
    throw new Error(
      "Milestone amounts do not add up to the project budget. Please try again later."
    );
  }

  return parsedResponse;
};

// ----------------------------------------------------------------------------------------------------------------------

const milestoneContractWithAi = async (req, res) => {
  const { role, description, currentDate } = req.body;
  // Check if req.user is available
  if (!req.user || !req.user._id) {
    return res.status(401).json({
      status: 401,
      success: false,
      message: "User authentication required. Please log in.",
    });
  }
  const userId = req.user._id; // Assuming user ID is available in req.user
  console.log("Generating contract with AI for user ID:", userId);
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
  Connection(URL);
  // Fetch user subscription details
  const subscription = await AI_Subscription.findOne({ user_owned_id: userId });
  if (!subscription) {
    return res.status(404).json({
      success: false,
      error: "User subscription not found.",
    });
  }
  const { type, free_tier_usage, paid_tier_usage } = subscription;
  const is_free_tier = type === "free";
  const is_paid_tier = type === "paid";
  const active_status = "active";
  // Check usage limits
  if (
    (is_free_tier &&
      free_tier_usage.status === active_status &&
      free_tier_usage.requests_made >= free_tier_usage.request_limit) ||
    (is_paid_tier &&
      paid_tier_usage.status === active_status &&
      paid_tier_usage.requests_made >= paid_tier_usage.request_limit)
  ) {
    return res.status(403).json({
      status: 403,
      success: false,
      error: `${is_free_tier ? "Free" : "Paid"
        } tier limits exceeded. Please upgrade your subscription.`,
    });
  }
  let parsedResponse;
  let attempts = 0;
  const maxAttempts = 3;
  // Loop to handle retries if processing fails
  while (attempts < maxAttempts) {
    try {
      console.log(
        `Attempt ${attempts + 1} to generate contract details with OpenAI.`
      );
      const aiResponse = await milestone_generate_with_openai(
        role,
        description,
        currentDate
      );
      parsedResponse = processAiResponse(aiResponse);
      // If processing is successful, break the loop
      break;
    } catch (error) {
      attempts++;
      if (attempts >= maxAttempts) {
        return res.status(500).json({
          error:
            "Failed to generate contract details after multiple attempts. Please try again later.",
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

// ----------------------------------------------------------------------------------------------------------------------
// Helper Functions for Contract Management

/**
 * Creates contract acceptance status array based on action type
 */
const createContractAcceptanceStatus = (action_type) => {
  const statusMap = {
    ACCEPTED: [
      { contract_enum_name: "PENDING", status: false },
      { contract_enum_name: "ACCEPTED", status: true },
      { contract_enum_name: "DECLINED", status: false }
    ],
    DECLINED: [
      { contract_enum_name: "PENDING", status: false },
      { contract_enum_name: "ACCEPTED", status: false },
      { contract_enum_name: "DECLINED", status: true }
    ]
  };
  return statusMap[action_type] || [];
};

/**
 * Updates contract status in database
 */
const updateContractStatus = async (contractId, action_type) => {
  const contract_acceptance_status = createContractAcceptanceStatus(action_type);
  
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
  
  console.log("Contract updated:", updatedContract?._id);
  return updatedContract;
};

/**
 * Updates notification in database
 */
const updateContractNotification = async (updatedContract, action_type) => {
  if (!updatedContract?.notification_id) {
    console.warn("Contract or notification_id missing, skipping database notification update");
    return;
  }

  const notificationConfig = {
    ACCEPTED: {
      message: "Your contract offer has been accepted. Please proceed with the payment.",
      recipientId: updatedContract.buyer
    },
    DECLINED: {
      message: "Contract has been declined by the receiver.",
      recipientId: updatedContract.sender
    }
  };

  const config = notificationConfig[action_type];
  if (!config?.message || !config?.recipientId) {
    console.warn("Invalid notification configuration");
    return;
  }

  try {
    const notification_update = await Notification.findByIdAndUpdate(
      updatedContract.notification_id,
      {
        $set: {
          user_id: config.recipientId,
          message: config.message,
          time: Date.now(),
        },
      },
      { new: true }
    );

    if (!notification_update) {
      console.warn(`Notification with ID ${updatedContract.notification_id} not found or failed to update`);
    }
  } catch (error) {
    console.error("Error updating notification:", error);
  }
};

/**
 * Validates essential contract data
 */
const validateContractData = (project_name, project_amount) => {
  if (!project_name || !project_amount) {
    console.warn("Contract missing essential data:", { project_name, project_amount });
  }
};

/**
 * Fetches user data for sender and receiver
 */
const getUsersData = async (sender, receiver) => {
  try {
    const [sender_data, receiver_data] = await Promise.all([
      Users.findById({ _id: sender }),
      Users.findById({ _id: receiver })
    ]);
    
    return { sender_data, receiver_data };
  } catch (error) {
    console.error("Error fetching users data:", error);
    return { sender_data: null, receiver_data: null };
  }
};

/**
 * Updates financial data for buyer and seller
 */
const updateFinancialData = async (buyer, seller, project_amount) => {
  if (!buyer || !seller) {
    throw new Error("Buyer or seller information missing in contract");
  }

  const [buyerUpdateResult, sellerUpdateResult] = await Promise.all([
    Users.findByIdAndUpdate(buyer, {
      $inc: { "financial_data.payable": project_amount },
    }),
    Users.findByIdAndUpdate(seller, {
      $inc: { "financial_data.receivable": project_amount },
    })
  ]);

  if (!buyerUpdateResult) {
    throw new Error("Failed to update buyer financial data");
  }

  if (!sellerUpdateResult) {
    throw new Error("Failed to update seller financial data");
  }

  console.log("Financial data updated successfully");
  return { buyerUpdateResult, sellerUpdateResult };
};

/**
 * Sends Firebase notification
 */
const sendFirebaseNotification = async (sender_token, project_name, message, firebase_data) => {
  try {
    const response = await sendNotificationFromFirebase(
      sender_token,
      project_name,
      message,
      firebase_data
    );
    console.log("Firebase notification sent -->", response);
    return response;
  } catch (error) {
    console.error("Error sending Firebase notification:", error);
    throw error;
  }
};

/**
 * Handles contract acceptance flow
 */
const handleContractAcceptance = async (buyer, seller, project_amount, sender_data, receiver_data, project_name, contractId) => {
  try {
    // Update financial data first
    await updateFinancialData(buyer, seller, project_amount);

    // Send notification after successful database updates
    const { username: receiver_username } = receiver_data || {};
    const { fcm_token: sender_token } = sender_data || {};

    if (receiver_username && project_name) {
      const message = `${receiver_username} accepted the contract "${project_name}". Payment is expected from ${receiver_username}.`;
      const firebase_data = {
        screenId: contractId,
        screen: "milestone",
      };

      await sendFirebaseNotification(sender_token, project_name, message, firebase_data);
    }
  } catch (error) {
    console.error("Error in contract acceptance:", error);
    throw error;
  }
};

/**
 * Handles contract decline flow
 */
const handleContractDecline = async (sender_data, receiver_data, project_name, contractId) => {
  try {
    const { username: receiver_username } = receiver_data || {};
    const { fcm_token: sender_token } = sender_data || {};

    if (receiver_username && project_name) {
      const message = `${receiver_username} declined the contract "${project_name}". Please revise and resubmit.`;
      const firebase_data = {
        screenId: contractId,
        screen: "milestone",
      };

      await sendFirebaseNotification(sender_token, project_name, message, firebase_data);
    }
  } catch (error) {
    console.error("Error in contract decline notification:", error);
    // Don't re-throw for notification errors in declined case
  }
};

// ----------------------------------------------------------------------------------------------------------------------

const updateContractAcceptanceStatus = async (req, res) => {
  console.log("updating contract acceptance status");
  const errors = validationResult(req);
  const contractId = req.params.id;
  const action_type = req.body.action_type;

  // Input validation
  if (!errors.isEmpty()) {
    return res.status(400).json({
      status: 400,
      success: false,
      message: "Validation failed",
      error: errors,
    });
  }

  if (!["ACCEPTED", "DECLINED"].includes(action_type)) {
    return res.status(400).json({
      status: 400,
      success: false,
      message: "Invalid action_type. Must be 'ACCEPTED' or 'DECLINED'",
    });
  }

  try {
    Connection(URL);

    // Update contract acceptance status
    const updatedContract = await updateContractStatus(contractId, action_type);
    if (!updatedContract) {
      return res.status(404).json({ 
        status: 404,
        success: false,
        message: "Contract not found" 
      });
    }

    // Update notification in database
    await updateContractNotification(updatedContract, action_type);

    // Extract contract data
    const {
      sender,
      receiver,
      seller,
      buyer,
      project_name,
      project_amount,
    } = updatedContract;

    // Validate essential contract data
    validateContractData(project_name, project_amount);

    // Get user data for notifications
    const { sender_data, receiver_data } = await getUsersData(sender, receiver);

    if (sender_data && receiver_data) {
      // Process based on action type
      if (action_type === "ACCEPTED") {
        await handleContractAcceptance(
          buyer, 
          seller, 
          project_amount, 
          sender_data, 
          receiver_data, 
          project_name, 
          updatedContract._id
        );
      } else if (action_type === "DECLINED") {
        await handleContractDecline(
          sender_data, 
          receiver_data, 
          project_name, 
          updatedContract._id
        );
      }
    } else {
      console.warn("Sender or receiver data not found, skipping notifications");
    }

    // Send success response
    res.status(201).json({
      status: 201,
      success: true,
      message: "Contract updated successfully",
      contract: updatedContract,
    });

  } catch (err) {
    console.error("Error in updateContractAcceptanceStatus:", err);
    res.status(400).json({
      status: 400,
      success: false,
      error: err.message || "An error occurred while updating contract",
    });
  }
};

// ----------------------------------------------------------------------------------------------------------------------

module.exports = {
  updateContractAcceptanceStatus,
  milestoneContractWithAi,
};
