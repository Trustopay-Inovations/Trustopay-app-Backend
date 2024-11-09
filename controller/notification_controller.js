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
const sendNotificationFromFirebase = async(token, title, body, data, screen, screenId ) =>{
    // const { token, title, body, data, screen, screenId } = req.body; // Include screen and screenId
    // console.log(data);
    
    // Construct the message payload with optional data, screen, and screenId
    const message = {
      data: {
        ...data, // Include any additional data provided
        // screen: screen || 'default_screen', // Include screen name, default if not provided
        // screenId: screenId || '0', // Include screenId, default to '0' if not provided
      },
      notification: {
        title: title,
        body: body,
      },
      token: token,
    };
    // console.log("message-->",message);
    
  
    let response_from_firebase={};
    try {
      // Send notification using Firebase Admin SDK 
      const response = await admin.messaging().send(message);
      // return res.json({ message: 'Notification sent successfully', response });
      response_from_firebase = {
       status:200,success:true, message: 'Notification sent successfully', response,
      }
      return response_from_firebase

    } catch (error) {
      console.error('Error sending notification:', error);
      // res.status(500).json({
      //   error: 'Failed to send notification',
      //   details: error.message,
      // });
      response_from_firebase = {
        status:500,success:false, message: 'Notification sended failed :(',error,
       }

    }
// 2nd method ************************************************************
//     const receivedToken = req.body.token;
  
//   const message = {
//     notification: {
//       title: "Notif",
//       body: 'This is a Test Notification'
//     },
//     token: receivedToken,
//   };
  
//   getMessaging()
//     .send(message)
//     .then((response) => {
//       res.status(200).json({
//         message: "Successfully sent message",
//         token: receivedToken,
//       });
//       console.log("Successfully sent message:", response);
//     })
//     .catch((error) => {
//       res.status(400);
//       res.send(error);
//       console.log("Error sending message:", error);
//     });
}
module.exports = {
    sendNotificationFromFirebase
}