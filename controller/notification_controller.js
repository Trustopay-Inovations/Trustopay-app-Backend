const admin = require("firebase-admin");
const serviceAccount = require("../new-application-2fdd1-firebase-adminsdk-17g6h-83ebc276d5.json");

admin.initializeApp({
  credential: admin.credential.cert(serviceAccount),
});

const sendNotificationFromFirebase = async (token, title, body, data) => {
  // Ensure all values in the data object are strings
  const stringifiedData = Object.keys(data).reduce((acc, key) => {
    acc[key] = String(data[key]); // Convert each value to a string
    return acc;
  }, {});

  const message = {
    data: {
      ...stringifiedData,
    },
    notification: {
      title: title,
      body: body,
    },
    token: token,
  };

  let response_from_firebase = {};
  try {
    const response = await admin.messaging().send(message);
    response_from_firebase = {
      status: 200,
      success: true,
      message: "Notification sent successfully",
      response,
    };
    return response_from_firebase;
  } catch (error) {
    console.error("Error sending notification:", error);
    response_from_firebase = {
      status: 500,
      success: false,
      message: "Notification sended failed :(",
      error,
    };
  }
};
module.exports = {
  sendNotificationFromFirebase,
};
