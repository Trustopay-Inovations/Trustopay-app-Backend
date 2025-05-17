const admin = require("firebase-admin");
const serviceAccount = require("../ttp-flutter-firebase-adminsdk-fbsvc-7747858249.json");
const { Notification } = require("../model/notification.model"); // Import Notification model
const mongoose = require("mongoose"); // For ObjectId validation if needed

admin.initializeApp({
  credential: admin.credential.cert(serviceAccount),
});

const sendNotificationFromFirebase = async (token, title, body, data) => {
  if (!token) {
    console.warn("No FCM token provided for notification");
    return {
      status: 400,
      success: false,
      message: "FCM token is required",
    };
  }

  try {
    // Ensure all values in the data object are strings
    const stringifiedData = Object.keys(data || {}).reduce((acc, key) => {
      acc[key] = String(data[key]); // Convert each value to a string
      return acc;
    }, {});

    const message = {
      data: stringifiedData,
      notification: {
        title: title || "",
        body: body || "",
      },
      token: token,
    };

    const response = await admin.messaging().send(message);
    return {
      status: 200,
      success: true,
      message: "Notification sent successfully",
      response,
    };
  } catch (error) {
    console.error("Error sending notification:", error);
    return {
      status: error.code === 'messaging/invalid-argument' ? 400 : 500,
      success: false,
      message: error.message || "Failed to send notification",
      error: error.code,
    };
  }
};

/**
 * Retrieves paginated notifications for the authenticated user.
 *
 * @async
 * @param {Object} req - Express request object
 * @param {Object} req.user - Authenticated user object (from token middleware)
 * @param {string} req.user._id - User ID of the authenticated user
 * @param {Object} req.query - Query parameters
 * @param {number} [req.query.page=1] - Page number for pagination (minimum: 1)
 * @param {number} [req.query.limit=10] - Number of notifications per page (minimum: 1)
 * @param {Object} res - Express response object
 *
 * @returns {Promise<Object>} Response object containing:
 *   - status: HTTP status code
 *   - success: Boolean indicating operation success
 *   - data: Array of notification objects
 *   - pagination: Object containing pagination metadata (total, page, pages, has_more)
 *   - message: Status message
 *
 * @throws {401} If user is not authenticated
 * @throws {500} If a server error occurs
 */
const getNotificationsForUser = async (req, res) => {
  if (!req.user?._id) {
    return res.status(401).json({
      status: 401,
      success: false,
      message: "User authentication required",
    });
  }

  const userId = req.user._id;

  try {
    const page = Math.max(1, parseInt(req.query.page) || 1);
    const limit = Math.max(1, parseInt(req.query.limit) || 10); // Default to 10, min 1
    const skip = (page - 1) * limit;

    console.log(
      `Fetching notifications for User ID: ${userId}, Page: ${page}, Limit: ${limit}`
    );

    // Query for notifications for the specific user
    const query = { user_id: userId };

    // Get total count for pagination
    const total_count = await Notification.countDocuments(query);

    if (total_count === 0) {
      return res.status(200).json({
        status: 200,
        success: true,
        data: [],
        pagination: {
          total: 0,
          page,
          pages: 0,
          limit,
          has_more: false,
        },
        message: "No notifications found for this user.",
      });
    }

    const notifications = await Notification.find(query)
      .sort({ time: -1 }) // Sort by time, newest first
      .skip(skip)
      .limit(limit)
      .lean(); // Use .lean() for better performance if you don't need Mongoose documents

    const total_pages = Math.ceil(total_count / limit);
    const has_more = page < total_pages;

    return res.status(200).json({
      status: 200,
      success: true,
      data: notifications,
      pagination: {
        total: total_count,
        page,
        pages: total_pages,
        limit,
        has_more,
      },
      message: "Notifications retrieved successfully",
    });
  } catch (error) {
    console.error("Error fetching notifications:", error);
    return res.status(500).json({
      status: 500,
      success: false,
      message: "Server error while retrieving notifications.",
      error: process.env.NODE_ENV === "development" ? error.message : undefined,
    });
  }
};

module.exports = {
  sendNotificationFromFirebase,
  getNotificationsForUser,
};
