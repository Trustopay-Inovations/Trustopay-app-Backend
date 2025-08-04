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
    documents,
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

  // Add this after the initial destructuring
  if (documents) {
    if (!Array.isArray(documents)) {
      return res.status(400).json({
        status: 400,
        success: false,
        message: "Documents must be an array",
      });
    }

    const isValidDocument = documents.every(
      (doc) =>
        typeof doc.document_key === "string" &&
        typeof doc.document_size === "string"
    );

    if (!isValidDocument) {
      return res.status(400).json({
        status: 400,
        success: false,
        message:
          "Invalid document structure. Each document must have document_key and document_size as strings",
      });
    }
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
      if (
        documents &&
        documents.length > 0 &&
        documents[0].document_key &&
        documents[0].document_key.trim() !== ""
      ) {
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
        documents: documents || [],
      };

      // Create contract first
      const contract_create = new Contract(contract_create_query);
      const saved_contract = await contract_create.save();

      if (!saved_contract) {
        throw new Error("Failed to create contract");
      }

      //document code for milestone
      document = [];
      for (let i = 0; i < milestones.length; i++) {
        document.push({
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
        documents: document,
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

      // Update users' contract lists
      const user_contract_obj = {
        contract_id: saved_contract._id,
        mutual_person: receiver,
        trade_type,
      };

      const receiver_contract_obj = {
        contract_id: saved_contract._id,
        mutual_person: sender,
        trade_type,
      };

      await Users.findByIdAndUpdate(sender, {
        $push: { user_contracts: user_contract_obj },
      });

      await Users.findByIdAndUpdate(receiver, {
        $push: { user_contracts: receiver_contract_obj },
      });

      // Send notification if receiver has FCM token
      if (receiver_token) {
        let sellerMessage;
        let firebase_data = {
          screenId: saved_contract.id,
          screen: "milestone",
        };
        sellerMessage =
          sender_name +
          "wants to create a project" +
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

    console.log(
      "getting contract with milestones for user" +
        userid +
        "for contract" +
        contractId
    );

    // Fetch milestone contract data with a single populate operation
    let milestone_contract_data = await MilestoneContract.findById(
      contractId
    ).populate([
      { path: "sender", model: Users, select: "email phone username" },
      { path: "receiver", model: Users, select: "email phone username" },
      { path: "buyer", model: Users, select: "email phone username" },
      { path: "seller", model: Users, select: "email phone username" },
      { path: "milestone_id" },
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

    if (
      milestone_contract_data.project_milestone_timeline
        .payment_made_to_trustopay === false
    ) {
      if (milestone_contract_data.payments_to_trustopay.length > 0) {
        const authToken = await getAuthToken(); // Get auth token once for all payment requests
        const headers = {
          Authorization: `Bearer ${authToken}`,
          "Content-Type": "application/json",
        };
        // Filter only payments that need verification
        const paymentsToVerify =
          milestone_contract_data.payments_to_trustopay.filter(
            (payment) => !payment.payment_done_status && payment.payment_id
          );
        // Process payments in parallel
        if (paymentsToVerify.length > 0) {
          const paymentVerifications = paymentsToVerify.map(
            async (paymentReq) => {
              try {
                const payload = { paymentId: paymentReq.payment_id };

                const checkingPayment = await axios.post(
                  API_URL_FOR_VERIFY_PAYMENT_STATUS_OF_SUBSPACE,
                  payload,
                  { headers }
                );

                console.log("Payment status" + checkingPayment.status);
                console.log("Payment data" + checkingPayment.data);
                console.log("Payment data" + checkingPayment.data.toString());
                console.log("Payment data" + checkingPayment.data.status);

                if (
                  checkingPayment.status === 200 &&
                  checkingPayment.data.status === "SUCCESS"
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
            }
          );

          const verificationResults = await Promise.all(paymentVerifications);
          const verifiedPayments = verificationResults.filter(
            (result) => result.verified
          );

          // If any payments were verified, update the database in one operation
          if (verifiedPayments.length > 0) {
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

            await MilestoneContract.bulkWrite(updateOperations);

            // Re-fetch the contract data if we updated payments
            milestone_contract_data = await MilestoneContract.findById(
              contractId
            ).populate([
              { path: "sender", model: Users, select: "email phone username" },
              {
                path: "receiver",
                model: Users,
                select: "email phone username",
              },
              { path: "buyer", model: Users, select: "email phone username" },
              { path: "seller", model: Users, select: "email phone username" },
              { path: "milestone_id" },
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
    if (err.name === "CastError") {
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
      error: process.env.NODE_ENV === "development" ? err.message : undefined,
    });
  }
};

const milestoneUpdate = async (req, res) => {
  const reqContractId = req.params.contract_id;
  const request_index = req.body.milestone_index;
  const Operation = req.body.operation;
  const bank_id = req.body.bank_id;
  const document_key = req.body.document_key;
  const document_size = req.body.document_size;
  let notification_update = null; // Initialize here once for the whole function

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
    const contractId =
      mongoose.Types.ObjectId.createFromHexString(reqContractId);

    // Fetch milestone contract data and populate milestone_id field
    const fetched_contract = await MilestoneContract.findById(
      contractId
    ).populate([
      { path: "buyer", model: Users, select: "username email phone" },
      { path: "seller", model: Users, select: "username email phone" },
    ]);

    // Add debug logging right after contract is fetched
    console.log("Contract structure:", {
      id: fetched_contract?._id,
      notification_id: fetched_contract?.notification_id,
      buyer_id: fetched_contract?.buyer?._id,
      seller_id: fetched_contract?.seller?._id,
    });

    if (!contractId) {
      return res.status(400).json({
        status: 400,
        success: false,
        message: "contract ID not found",
      });
    }

    const seller_id = fetched_contract.seller.id;
    const buyer_id = fetched_contract.buyer.id;

    if (!buyer_id || !seller_id) {
      return res.status(400).json({
        status: 400,
        success: false,
        message: "Invalid buyer or seller id format",
      });
    }

    const buyer_details = await Users.findById(buyer_id);
    const seller_details = await Users.findById(seller_id);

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
      if (
        user_id_from_token.toString() == fetched_contract.buyer._id.toString()
      ) {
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
            //document check
            document_uploaded = false;
            if (document_key != null) {
              document_uploaded = true;
            }
            const updated_milestone = await Milestone.findOneAndUpdate(
              { _id: milestone_id },
              {
                $set: {
                  [`milestone.${request_index}.delivery_confirmed_by_buyer`]: true,
                  [`documents.${request_index}.document_uploaded_confirm_delivery`]:
                    document_uploaded,
                  [`documents.${request_index}.document_key_confirm_delivery`]:
                    document_key,
                  [`documents.${request_index}.document_size_confirm_delivery`]:
                    document_size,
                },
              }, // Update the element at request_index
              { new: true } // Return the updated document
            );

            if (updated_milestone) {
              //notification code start
              console.log("Attempting notification update in BUYER block");
              console.log(
                "Using notification_id:",
                fetched_contract.notification_id
              );
              try {
                if (contractWithNotification?.notification_id) {
                  notification_update = await Notification.findByIdAndUpdate(
                    contractWithNotification.notification_id,
                    {
                      $set: {
                        user_id: fetched_contract.seller,
                        message:
                          "Delivery confirmed by buyer now you can release payment!",
                        time: Date.now(),
                      },
                    },
                    { new: true } // To get the updated document back
                  );
                  console.log(
                    "Notification update result:",
                    notification_update ? "Success" : "Failed"
                  );
                } else {
                  console.error(
                    "No notification ID found in the corresponding Contract model"
                  );
                }
              } catch (error) {
                console.error(
                  "Error updating notification in BUYER block:",
                  error
                );
              }
              //notification code end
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
        } else {
          console.log("Operation not found.");
          return res.status(404).json({
            status: 404,
            data: null,
            message: "Operation not found.",
          });
        }
        break;
      case "SELLER":
        // seller can update deleverd_by_seller && release Payment
        if (Operation == "DELIVERED") {
          //document check
          document_uploaded = false;
          if (document_key != null) {
            document_uploaded = true;
          }
          //check 1st milestone then direct delivered for the seller
          if (request_index === 0) {
            const updated_milestone = await Milestone.findOneAndUpdate(
              { _id: milestone_id },
              {
                $set: { "milestone.0.delivered_by_seller": true },
                "documents.0.document_uploaded_delivery": document_uploaded,
                "documents.0.document_key_delivery": document_key,
                "documents.0.document_size_delivery": document_size,
              }, // Update the first element
              { new: true } // Return the updated document
            );

            if (updated_milestone) {
              console.log("Milestone updated:", updated_milestone);
              console.log("if block------------------------------------->");

              //notification code start
              console.log(
                "Attempting notification update in SELLER DELIVERED block"
              );
              console.log(
                "Using notification_id:",
                fetched_contract.notification_id
              );
              try {
                if (contractWithNotification?.notification_id) {
                  notification_update = await Notification.findByIdAndUpdate(
                    contractWithNotification.notification_id,
                    {
                      $set: {
                        user_id: fetched_contract.buyer,
                        message:
                          "product delivered, please verify and confirm delivery!",
                        time: Date.now(),
                      },
                    },
                    { new: true } // To get the updated document back
                  );
                  console.log(
                    "Notification update result:",
                    notification_update ? "Success" : "Failed"
                  );
                } else {
                  console.error(
                    "No notification ID found in the corresponding Contract model"
                  );
                }
              } catch (error) {
                console.error(
                  "Error updating notification in SELLER DELIVERED block:",
                  error
                );
              }
              //notification code end

              /*
              sending notification to buyer on milestone 1 delivery done
              **/
              let sellerMessage;
              let firebase_data = {
                screenId: contractId,
                screen: "milestone",
              };
              sellerMessage = `${seller_details.username} delivered Milestone ${fetched_milestone_data.milestone[request_index].title}. Please review.`;

              const response_from_firebase = await sendNotificationFromFirebase(
                buyer_details.fcm_token,
                fetched_contract.name,
                sellerMessage,
                firebase_data
              );
              console.log(
                "in return from firebase -->",
                response_from_firebase
              );
              //firebase code done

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
                  [`documents.${request_index}.document_uploaded_delivery`]:
                    document_uploaded,
                  [`documents.${request_index}.document_key_delivery`]:
                    document_key,
                  [`documents.${request_index}.document_size_delivery`]:
                    document_size,
                },
              }, // Update the element at request_index
              { new: true } // Return the updated document
            );

            if (updated_milestone) {
              console.log("Milestone updated:", updated_milestone);
              console.log(
                "else if block------------------------------------->"
              );

              //notification code start
              if (contractWithNotification?.notification_id) {
                notification_update = await Notification.findByIdAndUpdate(
                  contractWithNotification.notification_id,
                  {
                    $set: {
                      user_id: fetched_contract.buyer,
                      message:
                        "product delivered, please verify and confirm delivery!",
                      time: Date.now(),
                    },
                  },
                  { new: true } // To get the updated document back
                );
              } else {
                console.error(
                  "No notification ID found in the corresponding Contract model"
                );
              }
              //notification code end

              /*
              sending notification to buyer on milestone i delivery done
              **/
              let sellerMessage;
              let firebase_data = {
                screenId: contractId,
                screen: "milestone",
              };
              sellerMessage = `${seller_details.username} delivered Milestone ${fetched_milestone_data.milestone[request_index].title}. Please review.`;

              const response_from_firebase = await sendNotificationFromFirebase(
                buyer_details.fcm_token,
                fetched_contract.name,
                sellerMessage,
                firebase_data
              );
              console.log(
                "in return from firebase -->",
                response_from_firebase
              );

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
                const { _id, contract_unique_id, seller } = fetched_contract;
                const payload = {
                  phone,
                  email,
                  bankAccountNumber: bank_data_details.bank_account_number,
                  bankIFSC: bank_data_details.bank_ifsc_number,
                  pan: ADMIN_PAN_ID,
                  purpose: `Payment from trustopay for milestone ${
                    request_index + 1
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

                  //update total earned
                  await Users.findOneAndUpdate(seller._id, {
                    $inc: {
                      "financial_data.total_earned": milestone_amount,
                      "financial_data.receivable": -milestone_amount,
                    },
                  });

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
                  /*
                  sending notification to buyer on milestone i payment done
                  **/

                  let sellerMessage;
                  let firebase_data = {
                    screenId: contractId,
                    screen: "milestone",
                  };
                  sellerMessage = `Payment for Milestone ${fetched_milestone_data.milestone[request_index].title} has been released to the ${seller_details.username}.`;

                  const response_from_firebase =
                    await sendNotificationFromFirebase(
                      buyer_details.fcm_token,
                      fetched_contract.name,
                      sellerMessage,
                      firebase_data
                    );
                  console.log(
                    "in return from firebase -->",
                    response_from_firebase
                  );

                  //project complete notification buyer
                  const response_from_firebase2 =
                    await sendNotificationFromFirebase(
                      buyer_details.fcm_token,
                      fetched_contract.name,
                      "Project completed successfully!",
                      firebase_data
                    );
                  console.log(
                    "in return from firebase -->",
                    response_from_firebase2
                  );

                  //project complete notification seller
                  const response_from_firebase3 =
                    await sendNotificationFromFirebase(
                      seller_details.fcm_token,
                      fetched_contract.name,
                      "Project completed successfully!",
                      firebase_data
                    );
                  console.log(
                    "in return from firebase -->",
                    response_from_firebase3
                  );

                  //notification code start
                  if (
                    request_index ===
                    fetched_milestone_data.milestone.length - 1
                  ) {
                    // Last milestone
                    try {
                      console.log(
                        "Project completion notification update attempt"
                      );

                      if (contractWithNotification?.notification_id) {
                        notification_update =
                          await Notification.findByIdAndUpdate(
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

                        console.log(
                          "Completion notification result:",
                          notification_update ? "Success" : "Failed"
                        );
                      } else {
                        console.error(
                          "No notification ID found in the corresponding Contract model"
                        );
                      }

                      if (!notification_update) {
                        console.warn(
                          "Failed to update notification for completed project"
                        );
                      }
                    } catch (error) {
                      console.error(
                        "Error updating completion notification:",
                        error
                      );
                    }
                  } else {
                    // Next milestone
                    try {
                      console.log("Next milestone notification update attempt");

                      if (contractWithNotification?.notification_id) {
                        const nextMilestone = request_index + 1;
                        notification_update =
                          await Notification.findByIdAndUpdate(
                            contractWithNotification.notification_id,
                            {
                              $set: {
                                user_id: fetched_contract.seller,
                                message: `You can now deliver milestone ${
                                  nextMilestone + 1
                                } to the buyer.`,
                                time: Date.now(),
                              },
                            },
                            { new: true }
                          );

                        console.log(
                          "Next milestone notification result:",
                          notification_update ? "Success" : "Failed"
                        );
                      } else {
                        console.error(
                          "No notification ID found in the corresponding Contract model"
                        );
                      }

                      if (!notification_update) {
                        console.warn(
                          "Failed to update notification for next milestone"
                        );
                      }
                    } catch (error) {
                      console.error(
                        "Error updating next milestone notification:",
                        error
                      );
                    }
                  }
                  //notification code end

                  res.status(200).json({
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
                return res.status(400).json({
                  status: 400,
                  success: false,
                  contract_id: reqContractId,
                  milestone_index: request_index,
                  error: `${err.message}`,
                });
              }
              break;
            }
            case "DECLINED": {
              {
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
                  contract_id: reqContractId,
                  seller_id: req.user._id,
                  bank_id: bank_id,
                  amount: milestone_amount,
                  status: "PENDING",
                };

                // Create new collection if it doesn't exist and insert the document
                const db = mongoose.connection.db;
                const collection = db.collection("admin_payout_approvals");
                await collection.insertOne(adminPayoutRequest);

                /*
                  sending notification to buyer on milestone i payment done
                  **/

                let sellerMessage;
                let firebase_data = {
                  screenId: contractId,
                  screen: "milestone",
                };
                sellerMessage = `Payment for Milestone ${fetched_milestone_data.milestone[request_index].title} will be released within 24 hrs to ${seller_details.username}.`;

                const response_from_firebase =
                  await sendNotificationFromFirebase(
                    buyer_details.fcm_token,
                    fetched_contract.name,
                    sellerMessage,
                    firebase_data
                  );
                console.log(
                  "in return from firebase -->",
                  response_from_firebase
                );

                //notification code start
                if (
                  request_index ===
                  fetched_milestone_data.milestone.length - 1
                ) {
                  // Last milestone
                  try {
                    notification_update = await Notification.findByIdAndUpdate(
                      fetched_contract.notification_id, // Use contract's notification_id instead of reqContractId.notification_id
                      {
                        $set: {
                          user_id: null,
                          message: "Project completed successfully!",
                          time: Date.now(),
                        },
                      },
                      { new: true }
                    );

                    if (!notification_update) {
                      console.warn(
                        "Failed to update notification for completed project"
                      );
                    }
                  } catch (error) {
                    console.error("Error updating notification:", error);
                  }
                } else {
                  // Next milestone
                  try {
                    const nextMilestone = request_index + 1;
                    notification_update = await Notification.findByIdAndUpdate(
                      fetched_contract.notification_id, // Use contract's notification_id instead of reqContractId.notification_id
                      {
                        $set: {
                          user_id: fetched_contract.seller,
                          message: `You can now deliver milestone ${
                            nextMilestone + 1
                          } to the buyer.`,
                          time: Date.now(),
                        },
                      },
                      { new: true }
                    );

                    if (!notification_update) {
                      console.warn(
                        "Failed to update notification for next milestone"
                      );
                    }
                  } catch (error) {
                    console.error("Error updating notification:", error);
                  }
                }
                //notification code end

                return res.status(200).json({
                  status: 200,
                  success: true,
                  message: "You will recive payment within 24 hrs",
                  data: adminPayoutRequest,
                });
              }
              break;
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
        break;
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
        process.env.NODE_ENV === "DEVELOPMENT"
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
        process.env.NODE_ENV === "DEVELOPMENT"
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

  // Extract user ID from token
  const user_id = req.user._id;
  console.log(
    "Fetching contracts between User ID:",
    user_id.toString(),
    "and Other User ID:",
    other_user_id
  );

  try {
    // Extract pagination params with defaults
    const page = Math.max(1, parseInt(req.query.page) || 1);
    const limit = 10; // Fixed limit of 10 contracts per page
    const skip = (page - 1) * limit;

    // Establish database connection
    Connection(URL);

    // Get total count for pagination
    const total_count = await MilestoneContract.countDocuments({
      $or: [
        { buyer: user_id, seller: other_user_id },
        { buyer: other_user_id, seller: user_id },
      ],
    });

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
    const contracts = await MilestoneContract.find({
      $or: [
        { buyer: user_id, seller: other_user_id },
        { buyer: other_user_id, seller: user_id },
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
      .lean();

    // Check if contracts exist
    if (!contracts || contracts.length === 0) {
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
        message: "No contracts found between the users",
      });
    }

    // Success response with pagination
    return res.status(200).json({
      status: 200,
      success: true,
      data: contracts,
      pagination: {
        total: total_count,
        page: page,
        pages: total_pages,
        has_more,
      },
      message: "Contracts fetched successfully",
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

    // Generic error response
    return res.status(500).json({
      status: 500,
      success: false,
      message: "Server error while retrieving contracts",
      error:
        process.env.NODE_ENV === "DEVELOPMENT"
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
