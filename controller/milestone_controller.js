const { Connection } = require("../database/connect");
const URL = process.env.MONGO_CONN;
const { Users } = require("../model/user.model");
const { Contract } = require("../model/contract.model");
const { Milestone } = require("../model/milestone.model");
const { Notification } = require("../model/notification.model");
const { MilestoneContract } = require("../model/milestonecontract.model");
const { generateContractId } = require("../helpers/generate_random_id");
const { extractUserIdAfterToken } = require("../middleware/config");
const { validationResult } = require("express-validator");
const { sendNotificationFromFirebase } = require("./notification_controller");
const mongoose = require("mongoose");
const ADMIN_PAYMENT_APPROVAL = process.env.ADMIN_PAYMENT_APPROVAL;
const ADMIN_PAN_ID = process.env.ADMIN_PAN_ID;
const { payoutCommisionFromTrustopay } = require("../helpers/commission");
const { getAuthToken } = require("../controller/auth_controller");
const axios = require("axios");

const API_URL_FOR_BANK_PAYOUT_REQUEST_OF_SUBSPACE =
  process.env.API_URL_FOR_BANK_PAYOUT_REQUEST_OF_SUBSPACE;
const API_URL_FOR_VERIFY_PAYMENT_STATUS_OF_SUBSPACE =
  process.env.API_URL_FOR_VERIFY_PAYMENT_STATUS_OF_SUBSPACE;

/**
 * Creates a new milestone contract between two users (buyer and seller).
 *
 * @async
 * @param {Object} req - Express request object
 * @param {Object} req.user - Authenticated user object
 * @param {string} req.user._id - User ID from authentication token (sender)
 * @param {Object} req.body - Request body containing contract details
 * @param {string} req.body.trade_type - Type of trade ("selling" or "buying")
 * @param {string} req.body.services - Services provided in the contract
 * @param {string} req.body.project_name - Name of the project
 * @param {string} req.body.project_description - Description of the project
 * @param {Object} req.body.map_data - Mapping data for the project (optional)
 * @param {string} req.body.receiver - User ID of the receiver (buyer or seller)
 * @param {Array<Object>} req.body.milestones - Array of milestone objects, each containing:
 *   - {string} title - Title of the milestone
 *   - {string} milestone_start_date - Start date of the milestone
 *   - {string} milestone_due_date - Due date of the milestone
 *   - {number} milestone_amount - Amount for the milestone (minimum: 100)
 * @param {string} [req.body.documentKey] - Key of the uploaded document (optional)
 * @param {number} [req.body.document_size] - Size of the uploaded document (optional)
 * @param {Object} res - Express response object
 *
 * @returns {Promise<Object>} Response object containing:
 *   - status: HTTP status code
 *   - success: Boolean indicating operation success
 *   - message: Status message
 *   - data: Created contract object (if successful)
 *
 * @throws {400} If required fields are missing or invalid
 * @throws {404} If sender or receiver is not found
 * @throws {500} If server encounters an error during contract creation
 *
 * @description
 * This endpoint allows an authenticated user to create a new milestone contract with another user. The contract
 * includes project details, a list of milestones (each with title, dates, and amount), and optional document upload.
 * The function validates all required fields, ensures milestone and project amounts are within allowed limits, and
 * initializes contract and milestone records in the database. Notifications are sent to the receiver upon creation.
 *
 * Milestone status fields are initialized for tracking delivery and payment. If any validation fails, an appropriate
 * error response is returned. On success, the created contract is returned in the response.
 */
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
    documentKey,
    document_size,
  } = req.body;

  if (!trade_type) {
    console.log("Trade type is required");
    return res
      .status(400)
      .json({ status: 400, success: false, message: "Trade type is required" });
  }

  if (!services) {
    console.log("Services are required");
    return res
      .status(400)
      .json({ status: 400, success: false, message: "Services are required" });
  }

  if (!project_name) {
    console.log("Project name is required");
    return res.status(400).json({
      status: 400,
      success: false,
      message: "Project name is required",
    });
  }

  if (!project_description) {
    console.log("Project description is required");
    return res.status(400).json({
      status: 400,
      success: false,
      message: "Project description is required",
    });
  }

  if (!receiver) {
    console.log("Receiver is required");
    return res
      .status(400)
      .json({ status: 400, success: false, message: "Receiver is required" });
  }

  const sender = req.user._id;
  const receiver_exist = await Users.findById(receiver);
  const sender_exist = await Users.findById(sender);

  if (!receiver_exist) {
    console.log("Receiver not found");
    return res.status(404).json({
      status: 404,
      success: false,
      message: "Receiver not found",
    });
  }

  if (!sender_exist) {
    console.log("Sender not found");
    return res.status(404).json({
      status: 404,
      success: false,
      message: "Sender not found",
    });
  }
  const { username: sender_name } = sender_exist;
  const { fcm_token: receiver_token } = receiver_exist;

  console.log("user " + sender + " creating contract with" + receiver);

  let buyer, seller;

  if (!milestones || !Array.isArray(milestones) || milestones.length === 0) {
    console.log("At least one milestone should be provided");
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
      break;
    case "buying":
      buyer = new mongoose.Types.ObjectId(sender);
      seller = new mongoose.Types.ObjectId(receiver);
      break;
    default:
      console.log("Invalid trade type");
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
      let total = 0;

      const invalidMilestones = milestones.filter(
        (number) =>
          number.milestone_amount && typeof number.milestone_amount !== "number"
      );

      if (invalidMilestones.length > 0) {
        console.log("Milestone amount should be a valid number");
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
        console.log("Project amount should be between 200 and 9900000");
        validationErrors.push(
          "Project amount should be between 200 and 9900000"
        );
      }

      if (validationErrors.length > 0) {
        console.log(validationErrors.join(", "));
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

      //document upload code
      let documentUploaded = false;
      if (documentKey && documentKey.trim() !== "") {
        documentUploaded = true;
      }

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
        document_uploaded: documentUploaded,
        document_key: documentKey || "",
        document_size: document_size || "",
      };

      // Create contract first
      const contract_create = new Contract(contract_create_query);
      const saved_contract = await contract_create.save();

      if (!saved_contract) {
        throw new Error("Failed to create contract");
      }

      //document code for milestone
      documents = [];
      for (let i = 0; i < milestones.length; i++) {
        documents.push({
          document_uploaded_delivery: false,
          document_key_delivery: "",
          document_uploaded_confirm_delivery: false,
          document_key_confirm_delivery: "",
        });
      }

      // Create milestone
      const milestone_create = new Milestone({
        contract_id: saved_contract._id,
        milestone: milestones,
        documents: documents,
      });
      const saved_milestone = await milestone_create.save();

      if (!saved_milestone) {
        await Contract.findByIdAndDelete(saved_contract._id);
        throw new Error("Failed to create milestone");
      }

      // Create notification
      const notification_create = new Notification({
        contract_id: saved_contract._id,
        user_id: receiver,
        message: `${sender_name} has created contract with you. Please review and respond.`,
        contract_name: project_name,
        time: istTimeFormatted,
      });

      const saved_notification = await notification_create.save();

      if (!saved_notification) {
        await Milestone.findByIdAndDelete(saved_milestone._id);
        await Contract.findByIdAndDelete(saved_contract._id);
        throw new Error("Failed to create notification");
      }

      // Update contract with notification and milestone IDs
      saved_contract.notification_id = saved_notification._id;
      saved_contract.milestone_id = saved_milestone._id;
      await saved_contract.save();

      // Send notification if receiver has FCM token

      try {
        if (receiver_token) {
          let firebase_data = {
            screenId: saved_contract.id,
            screen: "milestone",
          };
          const sellerMessage =
            sender_name +
            " wants to create a project" +
            project_name +
            ". Please review the contract.";
          const response_from_firebase = await sendNotificationFromFirebase(
            receiver_token,
            project_name,
            sellerMessage,
            firebase_data
          );
          console.log("Firebase response:", response_from_firebase);
        }
      }
      catch (error) {
        console.error("Error sending notification:", error);
      }

      console.log("Milestone Contract created successfully");
      res.status(201).json({
        status: 201,
        success: true,
        message: "Milestone Contract created successfully",
        data: saved_contract,
      });
    } catch (err) {
      console.log(err);
      res.status(400).json({
        status: 400,
        success: false,
        error: err.message,
      });
    }
  }
};


/**
 * Retrieves a specific milestone contract and its milestones for an authenticated user.
 *
 * @async
 * @param {Object} req - Express request object
 * @param {Object} req.user - Authenticated user object
 * @param {string} req.user._id - User ID from authentication token
 * @param {Object} req.params - Route parameters
 * @param {string} req.params.contract_id - Contract ID to retrieve
 * @param {Object} res - Express response object
 *
 * @returns {Promise<Object>} Response object containing:
 *   - status: HTTP status code
 *   - success: Boolean indicating operation success
 *   - data: Object with contract details, buyer, seller, and milestones
 *   - message: Status message
 *
 * @throws {400} If contract ID is missing or invalid
 * @throws {401} If user is not authenticated
 * @throws {403} If user is not authorized to view the contract
 * @throws {404} If contract or related data is not found
 * @throws {500} If server encounters an error
 *
 * @description
 * This endpoint retrieves a milestone contract by its ID, including populated details for buyer, seller, sender, receiver, and milestones.
 * The authenticated user must be either the buyer or seller of the contract. The endpoint also verifies payment status if needed and updates
 * payment records accordingly. Returns merged contract and user data if successful, or an appropriate error response otherwise.
 */
const getContractWithMilestones = async (req, res) => {
  try {
    // Validate input parameters
    if (!req.params?.contract_id) {
      return res.status(400).json({
        status: 400,
        success: false,
        message: "Contract ID is required",
      });
    }

    if (!req.user?._id) {
      return res.status(401).json({
        status: 401,
        success: false,
        message: "User authentication required",
      });
    }

    // Convert string ID to ObjectId with validation
    let contractId;
    try {
      // Check if the contract_id is a valid ObjectId format
      if (!mongoose.Types.ObjectId.isValid(req.params.contract_id)) {
        return res.status(400).json({
          status: 400,
          success: false,
          message: "Invalid contract ID format",
        });
      }
      contractId = new mongoose.Types.ObjectId(req.params.contract_id);
    } catch (error) {
      return res.status(400).json({
        status: 400,
        success: false,
        message: "Invalid contract ID format",
      });
    }

    // Extract user ID from token
    const userid = req.user._id;

    console.log(`Getting contract with milestones for user ${userid} for contract ${contractId}`);

    // Fetch milestone contract data with optimized populate
    let milestone_contract_data = await MilestoneContract.findById(contractId)
      .populate([
        { path: "sender", model: Users, select: "email phone username fcm_token" },
        { path: "receiver", model: Users, select: "email phone username fcm_token" },
        { path: "buyer", model: Users, select: "email phone username fcm_token" },
        { path: "seller", model: Users, select: "email phone username fcm_token" },
        { path: "milestone_id" },
      ])
      .lean();

    // Check if milestone contract data exists
    if (!milestone_contract_data) {
      return res.status(404).json({
        status: 404,
        success: false,
        message: "Milestone contract not found",
      });
    }

    // Validate populated fields exist
    if (!milestone_contract_data.buyer || !milestone_contract_data.seller) {
      return res.status(500).json({
        status: 500,
        success: false,
        message: "Contract data is incomplete - missing buyer or seller information",
      });
    }

    // Check if the user is authorized to view the contract
    const buyerId = milestone_contract_data.buyer._id || milestone_contract_data.buyer;
    const sellerId = milestone_contract_data.seller._id || milestone_contract_data.seller;

    // Convert to ObjectId for comparison if they're strings
    const userIdObj = new mongoose.Types.ObjectId(userid);
    const buyerIdObj = typeof buyerId === 'string' ? new mongoose.Types.ObjectId(buyerId) : buyerId;
    const sellerIdObj = typeof sellerId === 'string' ? new mongoose.Types.ObjectId(sellerId) : sellerId;

    if (!buyerIdObj.equals(userIdObj) && !sellerIdObj.equals(userIdObj)) {
      return res.status(403).json({
        status: 403,
        success: false,
        message: "You are not authorized to view this contract",
      });
    }

    const buyer = milestone_contract_data.buyer;
    const seller = milestone_contract_data.seller;

    // Verify payment status if needed with null safety
    if (
      milestone_contract_data.project_milestone_timeline &&
      milestone_contract_data.project_milestone_timeline.payment_made_to_trustopay === false &&
      milestone_contract_data.payments_to_trustopay &&
      milestone_contract_data.payments_to_trustopay.length > 0
    ) {
      try {
        const authToken = await getAuthToken();
        if (!authToken) {
          console.warn("Could not get auth token for payment verification");
        } else {
          const headers = {
            Authorization: `Bearer ${authToken}`,
            "Content-Type": "application/json",
          };

          // Filter only payments that need verification
          const paymentsToVerify = milestone_contract_data.payments_to_trustopay.filter(
            (payment) => payment && !payment.payment_done_status && payment.payment_id
          );

          // Process payments in parallel with limited concurrency
          if (paymentsToVerify.length > 0) {
            const paymentVerifications = paymentsToVerify.slice(0, 5).map(async (paymentReq) => {
              try {
                const payload = { paymentId: paymentReq.payment_id };
                const checkingPayment = await axios.post(
                  API_URL_FOR_VERIFY_PAYMENT_STATUS_OF_SUBSPACE,
                  payload,
                  { headers, timeout: 10000 }
                );

                if (
                  checkingPayment.status === 200 &&
                  checkingPayment.data?.status === "SUCCESS"
                ) {
                  return {
                    paymentId: paymentReq.payment_id,
                    verified: true,
                  };
                }
                return { paymentId: paymentReq.payment_id, verified: false };
              } catch (error) {
                console.error(
                  `Payment verification error for ${paymentReq.payment_id}:`,
                  error.message
                );
                return { paymentId: paymentReq.payment_id, verified: false };
              }
            });

            const verificationResults = await Promise.all(paymentVerifications);
            const verifiedPayments = verificationResults.filter(
              (result) => result && result.verified
            );

            // If any payments were verified, update the database in one operation
            if (verifiedPayments.length > 0) {
              // Use MongoDB session for transaction consistency
              const session = await mongoose.startSession();

              try {
                await session.withTransaction(async () => {
                  const updateOperations = verifiedPayments.map((payment) => ({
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
                    },
                  }));

                  // Update buyer financial data to add milestone amount to total_spent and subtract from payables
                  await Users.findByIdAndUpdate(
                    buyerIdObj,
                    {
                      $inc: {
                        "financial_data.total_spent": milestone_contract_data.project_amount,
                        "financial_data.payables": -milestone_contract_data.project_amount,
                      },
                      $push: {
                        "transactions_record.pay_in_transaction_record": {
                          payment_id: verifiedPayments[0].paymentId,
                          paid_status: true,
                          transaction_amount: milestone_contract_data.project_amount,
                          meta_data: {
                            transaction_timing: new Date(),
                            contract_id: contractId,
                            project_name: milestone_contract_data.project_name
                          }
                        }
                      }
                    },
                    { new: true, session }
                  );

                  await MilestoneContract.bulkWrite(updateOperations, { session });
                });
              } finally {
                await session.endSession();
              }

              // Re-fetch the contract data if we updated payments
              milestone_contract_data = await MilestoneContract.findById(contractId)
                .populate([
                  { path: "sender", model: Users, select: "email phone username" },
                  { path: "receiver", model: Users, select: "email phone username" },
                  { path: "buyer", model: Users, select: "email phone username" },
                  { path: "seller", model: Users, select: "email phone username" },
                  { path: "milestone_id" },
                ])
                .lean();
            }
          }
        }
      } catch (paymentError) {
        console.error("Payment verification process failed:", paymentError);
        // Continue execution even if payment verification fails
      }
    }

    // Convert to plain object and add buyer/seller for response
    const mergedData = {
      Buyer: {
        _id: buyer._id,
        username: buyer.username,
        email: buyer.email,
        phone: buyer.phone
      },
      Seller: {
        _id: seller._id,
        username: seller.username,
        email: seller.email,
        phone: seller.phone
      },
      ...milestone_contract_data,
    };

    // Return success response
    return res.status(200).json({
      status: 200,
      success: true,
      data: mergedData,
      message: "Milestone contract fetched successfully",
    });
  } catch (err) {
    console.error("Error in getContractWithMilestones:", err);

    // Return appropriate error based on type
    if (err.name === "CastError") {
      return res.status(400).json({
        status: 400,
        success: false,
        message: "Invalid contract ID format",
      });
    }

    if (err.name === "ValidationError") {
      return res.status(400).json({
        status: 400,
        success: false,
        message: "Validation error",
        error: process.env.NODE_ENV === "development" ? err.message : undefined,
      });
    }

    return res.status(500).json({
      status: 500,
      success: false,
      message: "Server error while retrieving contract",
      error: process.env.NODE_ENV === "development" ? err.message : undefined,
    });
  }
};

/**
 * Updates the status of a specific milestone in a contract (delivery, confirmation, or payment release).
 *
 * @async
 * @param {Object} req - Express request object
 * @param {Object} req.user - Authenticated user object
 * @param {string} req.user._id - User ID from authentication token
 * @param {Object} req.params - Route parameters
 * @param {string} req.params.contract_id - Contract ID to update
 * @param {Object} req.body - Request body containing update details
 * @param {number} req.body.milestone_index - Index of the milestone to update (0-based)
 * @param {string} req.body.operation - Operation to perform ("DELIVERED", "CONFIRMED", or "RELEASEPAYMENT")
 * @param {string} [req.body.bank_id] - Bank ID for payment release (required for RELEASEPAYMENT)
 * @param {string} [req.body.document_key] - Document key for delivery/confirmation (optional)
 * @param {number} [req.body.document_size] - Document size for delivery/confirmation (optional)
 * @param {Object} res - Express response object
 *
 * @returns {Promise<Object>} Response object containing:
 *   - status: HTTP status code
 *   - success: Boolean indicating operation success
 *   - message: Status message
 *   - contract_id: Contract ID (for some responses)
 *   - milestone_index: Milestone index (for some responses)
 *   - Role: User role (BUYER or SELLER, for some responses)
 *   - data: Additional data (e.g., payment response or admin payout request)
 *
 * @throws {400} If required fields are missing, invalid, or operation is not allowed
 * @throws {401} If user is not authenticated
 * @throws {403} If user is not authorized to update the milestone
 * @throws {404} If contract, milestone, or user/bank data is not found
 * @throws {500} If server encounters an error
 *
 * @description
 * This endpoint allows an authenticated user (buyer or seller) to update the status of a milestone in a contract.
 * Supported operations are delivery by seller, confirmation by buyer, and payment release by seller. The function
 * validates user roles, milestone state, and required data for each operation. It updates milestone and contract
 * records, manages notifications, and handles payment release logic (including admin approval if required).
 * Returns a status message and relevant data for each operation or an error response if validation fails.
 */
const milestoneUpdate = async (req, res) => {
  const reqContractId = req.params.contract_id;
  const request_index = req.body.milestone_index;
  const Operation = req.body.operation;
  const bank_id = req.body.bank_id;
  const document_key = req.body.document_key;
  const document_size = req.body.document_size;
  let notification_update = null;

  // Input validation
  if (!reqContractId) {
    return res.status(400).json({
      status: 400,
      success: false,
      message: "Contract ID is required",
    });
  }

  if (request_index === undefined || request_index === null) {
    return res.status(400).json({
      status: 400,
      success: false,
      message: "Milestone index is required",
    });
  }

  if (typeof request_index !== 'number' || request_index < 0) {
    return res.status(400).json({
      status: 400,
      success: false,
      message: "Milestone index must be a valid non-negative number",
    });
  }

  // Validate contract ID format
  if (!mongoose.Types.ObjectId.isValid(reqContractId)) {
    return res.status(400).json({
      status: 400,
      success: false,
      message: "Invalid contract ID format",
    });
  }

  // Checking: Operation should be DELIVERED or CONFIRMED or RELEASEPAYMENT
  if (!["DELIVERED", "CONFIRMED", "RELEASEPAYMENT"].includes(Operation)) {
    console.log(`Operation should be DELIVERED or CONFIRMED or RELEASEPAYMENT`);
    return res.status(400).json({
      status: 400,
      success: false,
      contract_id: reqContractId,
      milestone_index: request_index,
      error: `Operation should be DELIVERED or CONFIRMED or RELEASEPAYMENT`,
    });
  }

  console.log(
    "Milestone update hitted by" +
    req.user._id +
    " for contract " +
    reqContractId +
    " for milestone " +
    request_index +
    " for operation " +
    Operation
  );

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
    const contractId = new mongoose.Types.ObjectId(reqContractId);

    // Fetch milestone contract data and populate milestone_id field
    const fetched_contract = await MilestoneContract.findById(
      contractId
    ).populate([
      { path: "buyer", model: Users, select: "username email phone" },
      { path: "seller", model: Users, select: "username email phone" },
    ]);

    // Check if contract exists
    if (!fetched_contract) {
      console.log("No Milestone contract found.");
      return res.status(404).json({
        status: 404,
        success: false,
        message: "No Milestone contract found.",
      });
    }

    // Add debug logging right after contract is fetched
    console.log("Contract structure:", {
      id: fetched_contract._id,
      notification_id: fetched_contract.notification_id,
      buyer_id: fetched_contract.buyer?._id,
      seller_id: fetched_contract.seller?._id,
    });

    // Validate buyer and seller exist
    if (!fetched_contract.buyer || !fetched_contract.seller) {
      return res.status(400).json({
        status: 400,
        success: false,
        message: "Invalid contract: buyer or seller not found",
      });
    }

    const seller_id = fetched_contract.seller._id || fetched_contract.seller.id;
    const buyer_id = fetched_contract.buyer._id || fetched_contract.buyer.id;

    if (!buyer_id || !seller_id) {
      return res.status(400).json({
        status: 400,
        success: false,
        message: "Invalid buyer or seller id format",
      });
    }

    const buyer_details = await Users.findById(buyer_id);
    const seller_details = await Users.findById(seller_id);

    if (!buyer_details || !seller_details) {
      return res.status(404).json({
        status: 404,
        success: false,
        message: "Buyer or seller details not found",
      });
    }

    // Check if milestone contract data exists
    const fetched_milestone_data = await Milestone.findById(
      fetched_contract.milestone_id
    );

    if (!fetched_milestone_data) {
      console.log("Milestone data not found.");
      return res.status(404).json({
        status: 404,
        success: false,
        message: "Milestone data not found.",
      });
    }

    const milestone_id = fetched_contract.milestone_id;
    let role = "NONE";
    const user_id_from_token = extractUserIdAfterToken(req, res);

    // Check if user is authorized to update the milestone & Role decide
    if (
      !fetched_contract.buyer.equals(user_id_from_token) &&
      !fetched_contract.seller.equals(user_id_from_token)
    ) {
      console.log("You are not authorized to update this milestone.");
      return res.status(403).json({
        status: 403,
        success: false,
        message: "You are not authorized to update this milestone.",
      });
    } else {
      if (
        user_id_from_token.toString() === fetched_contract.buyer._id.toString()
      ) {
        role = "BUYER";
      } else {
        role = "SELLER";
      }
    }

    // Check if milestone data exists and validate index
    if (!fetched_milestone_data.milestone ||
      !Array.isArray(fetched_milestone_data.milestone) ||
      fetched_milestone_data.milestone.length <= request_index) {
      console.log("Milestone index not found.");
      return res.status(404).json({
        status: 404,
        success: false,
        message: "Milestone index not found.",
      });
    }

    // Check if invitation has been accepted by user
    if (
      !fetched_contract.project_milestone_timeline ||
      fetched_contract.project_milestone_timeline.invitation_accept_by_user === false
    ) {
      console.log("Invitation has not been accepted by user yet.");
      return res.status(400).json({
        status: 400,
        success: false,
        message: "Invitation has not been accepted by user yet.",
      });
    }

    // Check if payment has been made to Trustopay
    if (
      !fetched_contract.project_milestone_timeline ||
      fetched_contract.project_milestone_timeline.payment_made_to_trustopay === false
    ) {
      console.log("Payment has not been made to Trustopay yet.");
      return res.status(400).json({
        status: 400,
        success: false,
        message: "Payment has not been made to Trustopay yet.",
      });
    }

    // After fetching the milestone contract, get the corresponding Contract model which has notification_id
    let contractWithNotification = null;
    try {
      contractWithNotification = await Contract.findById(contractId);
      console.log("Contract with notification:", {
        id: contractWithNotification?._id,
        notification_id: contractWithNotification?.notification_id,
      });
    } catch (error) {
      console.error("Error fetching contract with notification:", error);
    }

    switch (role) {
      case "BUYER":
        // Buyer can only update delivery_confirmed_by_buyer
        if (Operation === "CONFIRMED") {
          if (
            !fetched_milestone_data.milestone[request_index] ||
            fetched_milestone_data.milestone[request_index].delivered_by_seller === false
          ) {
            console.log("Milestone is not delivered by the seller yet.");
            return res.status(400).json({
              status: 400,
              success: false,
              message: "Milestone is not delivered by the seller yet.",
            });
          } else {
            // Document check
            const document_uploaded = document_key != null;

            const updated_milestone = await Milestone.findOneAndUpdate(
              { _id: milestone_id },
              {
                $set: {
                  [`milestone.${request_index}.delivery_confirmed_by_buyer`]: true,
                  [`documents.${request_index}.document_uploaded_confirm_delivery`]: document_uploaded,
                  [`documents.${request_index}.document_key_confirm_delivery`]: document_key || "",
                  [`documents.${request_index}.document_size_confirm_delivery`]: document_size || "",
                },
              },
              { new: true }
            );

            if (updated_milestone) {
              // Notification code start
              console.log("Attempting notification update in BUYER block");
              try {
                if (contractWithNotification?.notification_id) {
                  notification_update = await Notification.findByIdAndUpdate(
                    contractWithNotification.notification_id,
                    {
                      $set: {
                        user_id: fetched_contract.seller,
                        message: "Delivery confirmed by buyer now you can release payment!",
                        time: Date.now(),
                      },
                    },
                    { new: true }
                  );
                  console.log(
                    "Notification update result:",
                    notification_update ? "Success" : "Failed"
                  );
                } else {
                  console.error("No notification ID found in the corresponding Contract model");
                }
              } catch (error) {
                console.error("Error updating notification in BUYER block:", error);
              }
              // Notification code end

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
                message: "Failed to update milestone",
              });
            }
          }
        } else {
          console.log("Invalid operation for buyer.");
          return res.status(400).json({
            status: 400,
            success: false,
            message: "Invalid operation for buyer. Only CONFIRMED is allowed.",
          });
        }
        break;

      case "SELLER":
        // Seller can update delivered_by_seller && release Payment
        if (Operation === "DELIVERED") {
          // Document check
          const document_uploaded = document_key != null;

          // Check 1st milestone then direct delivered for the seller
          if (request_index === 0) {
            const updated_milestone = await Milestone.findOneAndUpdate(
              { _id: milestone_id },
              {
                $set: {
                  "milestone.0.delivered_by_seller": true,
                  "documents.0.document_uploaded_delivery": document_uploaded,
                  "documents.0.document_key_delivery": document_key || "",
                  "documents.0.document_size_delivery": document_size || "",
                },
              },
              { new: true }
            );

            if (updated_milestone) {
              console.log("Milestone updated:", updated_milestone);
              console.log("if block------------------------------------->");

              // Notification code start
              console.log("Attempting notification update in SELLER DELIVERED block");
              try {
                if (contractWithNotification?.notification_id) {
                  notification_update = await Notification.findByIdAndUpdate(
                    contractWithNotification.notification_id,
                    {
                      $set: {
                        user_id: fetched_contract.buyer,
                        message: "product delivered, please verify and confirm delivery!",
                        time: Date.now(),
                      },
                    },
                    { new: true }
                  );
                  console.log(
                    "Notification update result:",
                    notification_update ? "Success" : "Failed"
                  );
                } else {
                  console.error("No notification ID found in the corresponding Contract model");
                }
              } catch (error) {
                console.error("Error updating notification in SELLER DELIVERED block:", error);
              }
              // Notification code end

              // Sending notification to buyer on milestone 1 delivery done
              try {
                let sellerMessage;
                let firebase_data = {
                  screenId: contractId,
                  screen: "milestone",
                };
                sellerMessage = `${seller_details.username} delivered Milestone ${fetched_milestone_data.milestone[request_index].title}. Please review.`;

                if (buyer_details.fcm_token) {
                  const response_from_firebase = await sendNotificationFromFirebase(
                    buyer_details.fcm_token,
                    fetched_contract.name,
                    sellerMessage,
                    firebase_data
                  );
                  console.log("Firebase response:", response_from_firebase);
                }
              } catch (firebaseError) {
                console.error("Firebase notification error:", firebaseError);
                // Don't fail the entire operation for notification errors
              }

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
                message: "Failed to update milestone",
              });
            }
          }
          // For subsequent milestones, check if the previous milestone is confirmed by the buyer
          else if (request_index >= 1) {
            for (let i = 0; i < request_index; i++) {
              if (
                !fetched_milestone_data.milestone[i] ||
                fetched_milestone_data.milestone[i].delivered_by_seller === false
              ) {
                console.log("Previous milestone is not delivered by the seller yet.");
                return res.status(400).json({
                  status: 400,
                  success: false,
                  message: "Previous milestone is not delivered by the seller yet.",
                });
              }
            }

            const updated_milestone = await Milestone.findOneAndUpdate(
              { _id: milestone_id },
              {
                $set: {
                  [`milestone.${request_index}.delivered_by_seller`]: true,
                  [`documents.${request_index}.document_uploaded_delivery`]: document_uploaded,
                  [`documents.${request_index}.document_key_delivery`]: document_key || "",
                  [`documents.${request_index}.document_size_delivery`]: document_size || "",
                },
              },
              { new: true }
            );

            if (updated_milestone) {
              console.log("Milestone updated:", updated_milestone);
              console.log("else if block------------------------------------->");

              // Notification code start
              try {
                if (contractWithNotification?.notification_id) {
                  notification_update = await Notification.findByIdAndUpdate(
                    contractWithNotification.notification_id,
                    {
                      $set: {
                        user_id: fetched_contract.buyer,
                        message: "product delivered, please verify and confirm delivery!",
                        time: Date.now(),
                      },
                    },
                    { new: true }
                  );
                } else {
                  console.error("No notification ID found in the corresponding Contract model");
                }
              } catch (error) {
                console.error("Error updating notification:", error);
              }
              // Notification code end

              // Sending notification to buyer on milestone i delivery done
              try {
                let sellerMessage;
                let firebase_data = {
                  screenId: contractId,
                  screen: "milestone",
                };
                sellerMessage = `${seller_details.username} delivered Milestone ${fetched_milestone_data.milestone[request_index].title}. Please review.`;

                if (buyer_details.fcm_token) {
                  const response_from_firebase = await sendNotificationFromFirebase(
                    buyer_details.fcm_token,
                    fetched_contract.name,
                    sellerMessage,
                    firebase_data
                  );
                  console.log("Firebase response:", response_from_firebase);
                }
              } catch (firebaseError) {
                console.error("Firebase notification error:", firebaseError);
              }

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
                message: "Failed to update milestone",
              });
            }
          }
        } else if (Operation === "RELEASEPAYMENT") {
          // Milestone according payment, also check trustopay got the payment or not, check also buyer confirm delivery
          console.log("User For Releasing payment-->", req.user.id);

          if (bank_id === undefined || bank_id === null) {
            console.log("Bank id is required for payment release.");
            return res.status(400).json({
              status: 400,
              success: false,
              message: "Bank id is required for payment release.",
            });
          }

          if (
            !fetched_milestone_data.milestone[request_index] ||
            fetched_milestone_data.milestone[request_index].delivery_confirmed_by_buyer === false
          ) {
            console.log("Buyer has not confirmed the delivery yet.");
            return res.status(400).json({
              status: 400,
              success: false,
              message: "Buyer has not confirmed the delivery yet.",
            });
          }

          if (
            !fetched_contract.project_milestone_timeline ||
            fetched_contract.project_milestone_timeline.payment_made_to_trustopay === false
          ) {
            console.log("Payment has not been made to Trustopay yet.");
            return res.status(400).json({
              status: 400,
              success: false,
              message: "Payment has not been made to Trustopay yet.",
            });
          }

          if (
            fetched_milestone_data.milestone[request_index].payment_released === true
          ) {
            console.log("Payment is already released for this milestone.");
            return res.status(400).json({
              status: 400,
              success: false,
              message: "Payment is already released for this milestone.",
            });
          }

          // Validate user data
          const fetch_user_data = req.user;
          if (!fetch_user_data) {
            console.log("User not found.");
            return res.status(404).json({
              status: 404,
              success: false,
              message: "User not found.",
            });
          }

          const { email, phone, user_confidential_data } = fetch_user_data;

          if (!user_confidential_data || !user_confidential_data.bank_data) {
            console.log("Bank data not found in user profile.");
            return res.status(400).json({
              status: 400,
              success: false,
              message: "Bank data not found in user profile.",
            });
          }

          const bank_data_details = user_confidential_data.bank_data.find(
            (bank) => bank.bank_unique_id === bank_id
          );

          if (!bank_data_details) {
            console.log("Bank data not found.");
            return res.status(404).json({
              status: 404,
              success: false,
              message: "Bank data not found.",
            });
          }

          const milestone_object_id = new mongoose.Types.ObjectId(milestone_id);
          const milestone_amount = fetched_milestone_data.milestone[request_index].milestone_amount;

          switch (ADMIN_PAYMENT_APPROVAL) {
            case "ACCEPTED": {
              const new_amount_after_trustopay_commision = payoutCommisionFromTrustopay(milestone_amount);
              const pay_status = true;

              try {
                const { _id, contract_unique_id, seller } = fetched_contract;
                const payload = {
                  phone,
                  email,
                  bankAccountNumber: bank_data_details.bank_account_number,
                  bankIFSC: bank_data_details.bank_ifsc_number,
                  pan: ADMIN_PAN_ID,
                  purpose: `Payment from trustopay for milestone ${request_index + 1}`,
                  amount: -new_amount_after_trustopay_commision,
                  metadata: {
                    contract_id: _id,
                    contract_unique_id: contract_unique_id,
                  },
                };

                const get_auth_token_of_subspace = await getAuthToken();
                if (!get_auth_token_of_subspace) {
                  console.log("Token not found.");
                  return res.status(404).json({
                    status: 404,
                    success: false,
                    message: "Authentication token not found.",
                  });
                }

                console.log("payload for doing axios request->", payload);

                const headers = {
                  Authorization: `Bearer ${get_auth_token_of_subspace}`,
                  "Content-Type": "application/json",
                };

                const response = await axios.post(
                  API_URL_FOR_BANK_PAYOUT_REQUEST_OF_SUBSPACE,
                  payload,
                  { headers }
                );

                if (!response) {
                  console.log("Response not found.");
                  return res.status(404).json({
                    status: 404,
                    success: false,
                    message: "Payment service response not found.",
                  });
                }

                console.log("Payment request sent successfully:", response?.data);

                const istTime = new Date().toLocaleString("en-US", {
                  timeZone: "Asia/Kolkata",
                  hour12: false,
                  iso: "extended",
                });
                const istTimeFormatted = new Date(istTime).toISOString();

                if (response?.status === 200) {
                  const transaction_record_pay_out = {
                    paid_status: pay_status,
                    transaction_amount: new_amount_after_trustopay_commision,
                    meta_data: {
                      transaction_timing: istTimeFormatted,
                      transaction_bank_account: bank_data_details?.bank_account_number || "",
                      contract_id: _id,
                      milestone_id: milestone_id,
                      project_milestone_title: fetched_milestone_data?.milestone[request_index]?.title || "",
                      project_name: fetched_contract?.project_name || "",
                    },
                  };

                  const updated_milestone = await Milestone.updateOne(
                    { _id: milestone_object_id },
                    {
                      $set: {
                        [`milestone.${request_index}.payment_released`]: true,
                        [`milestone.${request_index}.payment_released_date`]: istTimeFormatted,
                      },
                    }
                  );

                  if (!updated_milestone.matchedCount) {
                    console.log("Failed to update milestone payment status.");
                    return res.status(500).json({
                      status: 500,
                      success: false,
                      message: "Failed to update milestone payment status.",
                    });
                  }

                  // Update user transaction records
                  await Users.findByIdAndUpdate(
                    user_id_from_token,
                    {
                      $push: {
                        "transactions_record.pay_out_transaction_record": transaction_record_pay_out,
                      },
                    },
                    { new: true }
                  );

                  // Update total earned
                  await Users.findOneAndUpdate(seller._id, {
                    $inc: {
                      "financial_data.total_earned": milestone_amount,
                      "financial_data.receivable": -milestone_amount,
                    },
                  });

                  // Check if this is the last milestone
                  if (request_index === fetched_milestone_data.milestone.length - 1) {
                    // If it is, update the contract to mark it as completed
                    await MilestoneContract.findByIdAndUpdate(_id, {
                      $set: {
                        "project_milestone_timeline.payment_released": pay_status,
                        project_completed_status: pay_status,
                      },
                    });
                  }

                  console.log("Payment released successfully :)");

                  // Send notifications (wrapped in try-catch to prevent failures)
                  try {
                    let sellerMessage;
                    let firebase_data = {
                      screenId: contractId,
                      screen: "milestone",
                    };
                    sellerMessage = `Payment for Milestone ${fetched_milestone_data.milestone[request_index].title} has been released to the ${seller_details.username}.`;

                    if (buyer_details.fcm_token) {
                      await sendNotificationFromFirebase(
                        buyer_details.fcm_token,
                        fetched_contract.name,
                        sellerMessage,
                        firebase_data
                      );
                    }

                    // Project complete notifications
                    if (request_index === fetched_milestone_data.milestone.length - 1) {
                      if (buyer_details.fcm_token) {
                        await sendNotificationFromFirebase(
                          buyer_details.fcm_token,
                          fetched_contract.name,
                          "Project completed successfully!",
                          firebase_data
                        );
                      }

                      if (seller_details.fcm_token) {
                        await sendNotificationFromFirebase(
                          seller_details.fcm_token,
                          fetched_contract.name,
                          "Project completed successfully!",
                          firebase_data
                        );
                      }
                    }
                  } catch (firebaseError) {
                    console.error("Firebase notification error:", firebaseError);
                  }

                  // Notification code start
                  try {
                    if (request_index === fetched_milestone_data.milestone.length - 1) {
                      // Last milestone
                      if (contractWithNotification?.notification_id) {
                        notification_update = await Notification.findByIdAndUpdate(
                          contractWithNotification.notification_id,
                          {
                            $set: {
                              user_id: null,
                              message: "Project completed successfully!",
                              time: Date.now(),
                            },
                          },
                          { new: true }
                        );
                      }
                    } else {
                      // Next milestone
                      if (contractWithNotification?.notification_id) {
                        const nextMilestone = request_index + 1;
                        notification_update = await Notification.findByIdAndUpdate(
                          contractWithNotification.notification_id,
                          {
                            $set: {
                              user_id: fetched_contract.seller,
                              message: `You can now deliver milestone ${nextMilestone + 1} to the buyer.`,
                              time: Date.now(),
                            },
                          },
                          { new: true }
                        );
                      }
                    }
                  } catch (notificationError) {
                    console.error("Error updating notification:", notificationError);
                  }
                  // Notification code end

                  return res.status(200).json({
                    status: 200,
                    success: true,
                    message: `Payment released successfully :)`,
                    data: response.data,
                  });
                } else {
                  console.log("Payment service returned non-200 status.");
                  return res.status(400).json({
                    status: 400,
                    success: false,
                    message: "Payment service returned error.",
                  });
                }
              } catch (err) {
                console.log("Payment release error:", err);
                return res.status(400).json({
                  status: 400,
                  success: false,
                  contract_id: reqContractId,
                  milestone_index: request_index,
                  error: `Payment release failed: ${err.message}`,
                });
              }
              break;
            }
            case "DECLINED": {
              try {
                // Create a record in admin_payout_approvals collection
                const istTime = new Date().toLocaleString("en-US", {
                  timeZone: "Asia/Kolkata",
                  hour12: false,
                });
                const istTimeFormatted = new Date(istTime).toISOString();
                const adminPayoutRequest = {
                  milestone_id: milestone_id,
                  milestone_index: request_index,
                  created_at: istTimeFormatted,
                  contract_id: fetched_contract._id,
                  contract_unique_id: fetched_contract.contract_unique_id,
                  seller_id: req.user._id,
                  bank_id: bank_id,
                  amount: payoutCommisionFromTrustopay(milestone_amount),
                  original_amount: milestone_amount,
                  status: "PENDING",
                  project_name: fetched_contract?.project_name || "",
                  seller_bank_details: {
                    account_number: bank_data_details.bank_account_number,
                    ifsc: bank_data_details.bank_ifsc_number
                  }
                };

                // Create new collection if it doesn't exist and insert the document
                const db = mongoose.connection.db;
                const collection = db.collection("admin_payout_approvals");
                await collection.insertOne(adminPayoutRequest);

                // Update seller's financial data - increment total_earned and decrement receivable
                await Users.findByIdAndUpdate(
                  req.user._id,
                  {
                    $inc: {
                      "financial_data.total_earned": milestone_amount,
                      "financial_data.receivable": -milestone_amount,
                    },
                  },
                  { new: true }
                );


                // Send notifications (wrapped in try-catch)
                try {
                  let sellerMessage;
                  let firebase_data = {
                    screenId: contractId,
                    screen: "milestone",
                  };
                  sellerMessage = `Payment for Milestone ${fetched_milestone_data.milestone[request_index].title} will be released within 24 hrs to ${seller_details.username}.`;

                  if (buyer_details.fcm_token) {
                    await sendNotificationFromFirebase(
                      buyer_details.fcm_token,
                      fetched_contract.name,
                      sellerMessage,
                      firebase_data
                    );
                  }
                } catch (firebaseError) {
                  console.error("Firebase notification error:", firebaseError);
                }

                // Notification code start
                try {
                  if (request_index === fetched_milestone_data.milestone.length - 1) {
                    // Last milestone
                    if (fetched_contract.notification_id) {
                      notification_update = await Notification.findByIdAndUpdate(
                        fetched_contract.notification_id,
                        {
                          $set: {
                            user_id: null,
                            message: "Project completed successfully!",
                            time: Date.now(),
                          },
                        },
                        { new: true }
                      );
                    }
                  } else {
                    // Next milestone
                    if (fetched_contract.notification_id) {
                      const nextMilestone = request_index + 1;
                      notification_update = await Notification.findByIdAndUpdate(
                        fetched_contract.notification_id,
                        {
                          $set: {
                            user_id: fetched_contract.seller,
                            message: `You can now deliver milestone ${nextMilestone + 1} to the buyer.`,
                            time: Date.now(),
                          },
                        },
                        { new: true }
                      );
                    }
                  }
                } catch (notificationError) {
                  console.error("Error updating notification:", notificationError);
                }
                // Notification code end

                return res.status(200).json({
                  status: 200,
                  success: true,
                  message: "You will receive payment within 24 hrs",
                  data: adminPayoutRequest,
                });
              } catch (err) {
                console.log("Admin payout request error:", err);
                return res.status(400).json({
                  status: 400,
                  success: false,
                  message: "Failed to create admin payout request",
                  error: err.message,
                });
              }
              break;
            }
            default:
              return res.status(400).json({
                status: 400,
                success: false,
                message: "Invalid admin payment approval setting",
              });
          }
        } else {
          console.log("Invalid operation for seller.");
          return res.status(400).json({
            status: 400,
            success: false,
            message: "Invalid operation for seller. Only DELIVERED or RELEASEPAYMENT are allowed.",
          });
        }
        break;

      default:
        return res.status(400).json({
          status: 400,
          success: false,
          message: "Invalid user role",
        });
    }
  } catch (err) {
    // Handle errors
    console.error("Milestone update error:", err);

    // Handle specific error types
    if (err.name === 'CastError') {
      return res.status(400).json({
        status: 400,
        success: false,
        message: "Invalid ID format",
        error: "Invalid ObjectId format",
      });
    }

    if (err.name === 'ValidationError') {
      return res.status(400).json({
        status: 400,
        success: false,
        message: "Validation error",
        error: Object.values(err.errors).map(e => e.message).join(', '),
      });
    }

    return res.status(500).json({
      status: 500,
      success: false,
      contract_id: reqContractId,
      milestone_index: request_index,
      message: "Internal server error",
      error: process.env.NODE_ENV === 'development' ? err.message : 'Something went wrong',
    });
  }
};

/**
 * Retrieves paginated milestone contracts for an authenticated user.
 *
 * @async
 * @param {Object} req - Express request object
 * @param {Object} req.user - Authenticated user object
 * @param {string} req.user._id - User ID from authentication token
 * @param {Object} req.query - Query parameters
 * @param {number} [req.query.page=1] - Page number for pagination (minimum: 1)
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
 * the buyer or seller. Results are paginated with a fixed limit of 10 contracts per page
 * and include populated user details for buyers, sellers, senders, and receivers. 
 * Contracts are sorted by creation date in descending order.
 */
const get_milestone_contracts = async (req, res) => {
  // Validate user exists
  if (!req.user?._id) {
    return res.status(401).json({
      status: 401,
      success: false,
      message: "User authentication required",
    });
  }
  // Extract user ID from token
  const user_id = req.user._id;
  console.log("Getting contracts for User ID:", user_id.toString());
  try {
    // Input validation

    const page = Math.max(1, parseInt(req.query.page) || 1);
    const limit = 10; // Fixed limit of 10 contracts per page
    const skip = (page - 1) * limit;

    // Establish database connection
    Connection(URL);

    // Get total count for pagination
    const total_count = await MilestoneContract.countDocuments({
      $or: [{ buyer: user_id }, { seller: user_id }],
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
          has_more: false,
        },
        message: "No milestone contracts found",
      });
    }

    // Fetch milestone contracts with pagination
    const milestone_contracts = await MilestoneContract.find({
      $and: [
        {
          $or: [{ buyer: user_id }, { seller: user_id }],
        },
        {
          // Ensure buyer and seller are not both equal to user_id
          $not: {
            $and: [{ buyer: user_id }, { seller: user_id }],
          },
        },
      ],
    })
      .populate([
        { path: "buyer", model: Users, select: "username email phone" },
        { path: "seller", model: Users, select: "username email phone" },
        { path: "sender", model: Users, select: "username email phone" },
        { path: "receiver", model: Users, select: "username email phone" },
        { path: "milestone_id" },
      ])
      .sort("-contract_created")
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
        message: `Page ${page} does not exist. Total pages available: ${total_pages}`,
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
        has_more,
      },
      message: "Milestone contracts retrieved successfully",
    });
  } catch (err) {
    console.error("Error in get_milestone_contracts:", err);

    // Handle specific database errors
    if (err.name === "CastError") {
      return res.status(400).json({
        status: 400,
        success: false,
        message: "Invalid ID format in query",
      });
    }

    if (err.name === "ValidationError") {
      return res.status(400).json({
        status: 400,
        success: false,
        message: "Validation error",
        errors: Object.values(err.errors).map((e) => e.message),
      });
    }

    // Generic error response
    return res.status(500).json({
      status: 500,
      success: false,
      message: "Server error while retrieving milestone contracts",
      error:
        process.env.NODE_ENV === "development"
          ? err.message
          : "Internal server error",
    });
  }
};

/**
 * Retrieves milestone contracts for a specific user with pagination support.
 * @async
 * @param {Object} req - Express request object
 * @param {Object} req.user - Authenticated user object
 * @param {string} req.user._id - User ID from authentication token
 * @param {Object} req.query - Query parameters
 * @param {number} [req.query.page=1] - Page number for pagination
 * @param {string} [req.query.user_type='all'] - Filter by user type ('sender', 'receiver', or 'all')
 * @param {Object} res - Express response object
 * @returns {Promise<Object>} Response object containing:
 *   - status: HTTP status code
 *   - success: Boolean indicating operation success
 *   - data: Array of milestone contracts
 *   - pagination: Object containing pagination details (total, page, pages, has_more)
 *   - message: Status message
 * @throws {401} If user is not authenticated
 * @throws {400} If page number is invalid or out of bounds
 * @throws {500} If server encounters an error
 */
const get_milestone_contracts_users = async (req, res) => {
  // Validate user exists
  if (!req.user?._id) {
    return res.status(401).json({
      status: 401,
      success: false,
      message: "User authentication required",
    });
  }
  // Extract user ID from token
  const user_id = req.user._id;

  try {
    // Input validation

    const page = Math.max(1, parseInt(req.query.page) || 1);
    const limit = 10; // Fixed limit of 10 contracts per page
    const skip = (page - 1) * limit;
    const user_type = req.query.user_type || "all";

    // Establish database connection
    Connection(URL);

    // Build query based on user_type
    let query = {};
    switch (user_type.toLowerCase()) {
      case "sender":
        console.log(
          "Getting contracts for User ID:",
          user_id.toString(),
          "as sender at page" + page
        );
        query = { sender: user_id };
        break;
      case "receiver":
        query = { receiver: user_id };
        console.log(
          "Getting contracts for User ID:",
          user_id.toString(),
          "as receiver at page" + page
        );
        break;
      default: // 'all' or any other value
        console.log(
          "Getting contracts for User ID:",
          user_id.toString(),
          "at page" + page
        );
        query = {
          $and: [
            {
              $or: [{ buyer: user_id }, { seller: user_id }],
            },
            {
              $not: {
                $and: [{ buyer: user_id }, { seller: user_id }],
              },
            },
          ],
        };
    }

    // Update total count query
    const total_count = await MilestoneContract.countDocuments(query);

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
          has_more: false,
        },
        message: "No milestone contracts found",
      });
    }

    // Calculate pagination metadata
    const total_pages = Math.ceil(total_count / limit);
    const has_more = page < total_pages;

    // Handle case where page number is out of bounds
    if (page > total_pages) {
      return res.status(400).json({
        status: 400,
        success: false,
        message: `Page ${page} does not exist. Total pages available: ${total_pages}`,
      });
    }

    // Update milestone contracts query
    const milestone_contracts = await MilestoneContract.find(query)
      .populate([
        { path: "buyer", model: Users, select: "username email phone" },
        { path: "seller", model: Users, select: "username email phone" },
        { path: "sender", model: Users, select: "username email phone" },
        { path: "receiver", model: Users, select: "username email phone" },
        { path: "milestone_id" },
      ])
      .sort("-contract_created")
      .skip(skip)
      .limit(limit)
      .lean(); // Convert to plain JavaScript objects

    // Success response
    return res.status(200).json({
      status: 200,
      success: true,
      data: milestone_contracts,
      pagination: {
        total: total_count,
        page: page,
        pages: total_pages,
        has_more,
      },
      message: "Milestone contracts retrieved successfully",
    });
  } catch (err) {
    console.error("Error in get_milestone_contracts_users:", err);

    // Handle specific database errors
    if (err.name === "CastError") {
      return res.status(400).json({
        status: 400,
        success: false,
        message: "Invalid ID format in query",
      });
    }

    if (err.name === "ValidationError") {
      return res.status(400).json({
        status: 400,
        success: false,
        message: "Validation error",
        errors: Object.values(err.errors).map((e) => e.message),
      });
    }

    // Generic error response
    return res.status(500).json({
      status: 500,
      success: false,
      message: "Server error while retrieving milestone contracts",
      error:
        process.env.NODE_ENV === "development"
          ? err.message
          : "Internal server error",
    });
  }
};

/**
 * Retrieves paginated contracts between two specified users.
 *
 * @param {Object} req - Express request object
 * @param {Object} req.user - Authenticated user object from token
 * @param {string} req.user._id - ID of authenticated user
 * @param {Object} req.body - Request body
 * @param {string} req.body.other_user_id - ID of the other user to fetch contracts with
 * @param {Object} req.query - Query parameters
 * @param {number} [req.query.page=1] - Page number for pagination
 * @param {Object} res - Express response object
 *
 * @returns {Object} Response object containing:
 *   - status: HTTP status code
 *   - success: Boolean indicating operation success
 *   - data: Array of contract objects (populated with user and milestone details)
 *   - pagination: Object containing pagination details (total, page, pages, has_more)
 *   - message: Description of the operation result
 *
 * @throws {401} If user is not authenticated
 * @throws {400} If other_user_id is missing or page number is invalid
 * @throws {500} For server errors during contract retrieval
 *
 * @description
 * Fetches contracts where the authenticated user and specified other user are either
 * buyer or seller. Results are paginated with 10 items per page and include populated
 * user details (username, email, phone) for buyer, seller, sender, and receiver.
 * Contracts are sorted by creation date in descending order.
 */
const getContractsBetweenUsers = async (req, res) => {
  if (!req.user?._id) {
    return res.status(401).json({
      status: 401,
      success: false,
      message: "User authentication required",
    });
  }

  // Validate other user ID
  const other_user_id = req.body.other_user_id;
  if (!other_user_id) {
    return res.status(400).json({
      status: 400,
      success: false,
      message: "Other user ID is required",
    });
  }

  // Validate ObjectId format for other_user_id
  if (!mongoose.Types.ObjectId.isValid(other_user_id)) {
    return res.status(400).json({
      status: 400,
      success: false,
      message: "Invalid other user ID format",
    });
  }

  // Extract user ID from token
  const user_id = req.user._id;

  // Check if user is trying to fetch contracts with themselves
  if (user_id.toString() === other_user_id.toString()) {
    return res.status(400).json({
      status: 400,
      success: false,
      message: "Cannot fetch contracts with yourself",
    });
  }

  console.log(
    "Fetching contracts between User ID:",
    user_id.toString(),
    "and Other User ID:",
    other_user_id
  );

  try {
    // Extract pagination params with defaults and validation
    const page = Math.max(1, parseInt(req.query.page) || 1);
    const limit = 10; // Fixed limit of 10 contracts per page
    const skip = (page - 1) * limit;

    // Validate page number is reasonable
    if (page > 1000) {
      return res.status(400).json({
        status: 400,
        success: false,
        message: "Page number too large",
      });
    }

    // Establish database connection
    Connection(URL);

    // Convert to ObjectId for better performance
    const userObjectId = new mongoose.Types.ObjectId(user_id);
    const otherUserObjectId = new mongoose.Types.ObjectId(other_user_id);

    // Get total count for pagination with optimized query
    const query = {
      $or: [
        { buyer: userObjectId, seller: otherUserObjectId },
        { buyer: otherUserObjectId, seller: userObjectId },
      ],
    };

    const total_count = await MilestoneContract.countDocuments(query);

    // Calculate pagination metadata
    const total_pages = Math.ceil(total_count / limit);
    const has_more = page < total_pages;

    // Handle case where page number is out of bounds
    if (total_count > 0 && page > total_pages) {
      return res.status(400).json({
        status: 400,
        success: false,
        message: `Page ${page} does not exist. Total pages available: ${total_pages}`,
      });
    }

    // Fetch paginated contracts between the two users
    const contracts = await MilestoneContract.find(query)
      .populate([
        { path: "buyer", model: Users, select: "username email phone" },
        { path: "seller", model: Users, select: "username email phone" },
        { path: "sender", model: Users, select: "username email phone" },
        { path: "receiver", model: Users, select: "username email phone" },
        { path: "milestone_id" },
      ])
      .sort({ contract_created: -1 })
      .skip(skip)
      .limit(limit)
      .lean();

    // Return response with proper pagination even if no contracts found
    return res.status(200).json({
      status: 200,
      success: true,
      data: contracts || [],
      pagination: {
        total: total_count,
        page: page,
        pages: total_pages,
        has_more,
      },
      message: contracts && contracts.length > 0
        ? "Contracts fetched successfully"
        : "No contracts found between the users",
    });

  } catch (err) {
    console.error("Error in getContractsBetweenUsers:", err);

    // Handle specific database errors
    if (err.name === "CastError") {
      return res.status(400).json({
        status: 400,
        success: false,
        message: "Invalid ID format",
      });
    }

    if (err.name === "ValidationError") {
      return res.status(400).json({
        status: 400,
        success: false,
        message: "Validation error",
        error: process.env.NODE_ENV === "development" ? err.message : undefined,
      });
    }

    // Generic error response
    return res.status(500).json({
      status: 500,
      success: false,
      message: "Server error while retrieving contracts",
      error:
        process.env.NODE_ENV === "development"
          ? err.message
          : "Internal server error",
    });
  }
};

module.exports = {
  milestoneContractCreate,
  getContractWithMilestones,
  milestoneUpdate,
  get_milestone_contracts,
  getContractsBetweenUsers,
  get_milestone_contracts_users,
};
