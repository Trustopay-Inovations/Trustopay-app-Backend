const admin = require('firebase-admin');
// const serviceAccountPath = "../new-application-2fdd1-firebase-adminsdk-17g6h-e592093747.json";
const serviceAccount = require("../new-application-2fdd1-firebase-adminsdk-17g6h-83ebc276d5.json");
// const { getMessaging } = require('firebase-admin/messaging');
// const  {initializeApp, applicationDefault } = require('firebase-admin/app');
// process.env.GOOGLE_APPLICATION_CREDENTIALS;

admin.initializeApp({
    credential: admin.credential.cert(serviceAccount),
});

// initializeApp({
//     credential: applicationDefault(),
//     projectId: 'ttp-notification-system',
//   });
/**
 * Sends a push notification to a specific device using Firebase Cloud Messaging (FCM).
 *
 * @async
 * @param {string} token - The FCM token of the device to which the notification will be sent.
 * @param {string} title - The title of the notification.
 * @param {string} body - The body text of the notification.
 * @param {object} data -  Additional data to be sent along with the notification. This can be used to pass custom information to the app.
 * @param {string} [screen='default_screen'] - The screen to navigate to when the notification is tapped. Defaults to 'default_screen'.
 * @param {string} [screenId='0'] - The ID of the screen to navigate to. Defaults to '0'.
 * @returns {Promise<object>} - A promise that resolves with an object containing the status, success, message, and response from FCM, or an error object if the sending fails.
 * @property {number} status - The HTTP status code of the response (200 for success, 500 for failure).
 * @property {boolean} success - Indicates whether the notification was sent successfully.
 * @property {string} message - A descriptive message indicating the outcome of the operation.
 * @property {object} response - The response object from the FCM API.
 * @property {object} error - The error object if the notification sending fails.
 *
 * @example
 * // Example usage:
 * const token = 'YOUR_FCM_TOKEN';
 * const title = 'Hello!';
 * const body = 'This is a test notification.';
 * const data = { key1: 'value1', key2: 'value2' };
 *
 * sendNotificationFromFirebase(token, title, body, data, 'home', '123')
 *   .then(result => {
 *     console.log(result);
 *   })
 *   .catch(error => {
 *     console.error(error);
 *   });
 */
const sendNotificationFromFirebase = async (token, title, body, data, screen, screenId) => {
  try {
    const message = {
      data: {
        ...data,
        screen: screen || 'default_screen',
        screenId: screenId || '0',
      },
      notification: {
        title,
        body,
      },
      token,
    };

    const response = await admin.messaging().send(message);
    return {
      status: 200,
      success: true,
      message: 'Notification sent successfully',
      response,
    };
  } catch (error) {
    console.error('Error sending notification:', error);
    return {
      status: 500,
      success: false,
      message: 'Notification sending failed :(',
      error,
    };
  }
};
module.exports = {
    sendNotificationFromFirebase
}