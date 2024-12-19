const express = require("express");
const cors = require("cors");
const path = require("path");
const helmet = require("helmet");
const body_parser = require("body-parser");
const fs = require("fs");
const cron = require("node-cron");
const { createServer } = require("http");
const { Server } = require("socket.io");
const chatRoutes = require("./routes/chat.js");
const { Message } = require("./model/message.js");
const { Connection } = require("./database/connect");
const google_application_credential =
  process.env.GOOGLE_APPLICATION_CREDENTIALS;
const URL = process.env.MONGO_CONN;
const PORT = process.env.PORT || 8081;
const {
  createAndFetchAuthTokenOfSubspace,
  getAuthToken,
} = require("./controller/auth_controller");
// const { addSubscriptionToAllUsers } = require("./helpers/subscription.js");

const app = express();

Connection(URL);
app.use(express.json());
app.use(
  cors({
    origin: "*",
  })
);
app.use(helmet());

const publicRoutesV1 = require("./routes/v1/publicRoutesV1");
const privateRoutesV1 = require("./routes/v1/privateRoutesV1");

const publicRoutesV2 = require("./routes/v2/publicRoutesV2");
const privateRoutesV2 = require("./routes/v2/privateRoutesV2");
const {
  sendNotificationFromFirebase,
} = require("./controller/notification_controller.js");
const { Users } = require("./model/user.model.js");
const initializeSocket = require("./sockets/main.socket.js");
app.get("/", (req, res) => {
  res.send("server is up and running");
});
app.use("/api/public/v1", publicRoutesV1);
app.use("/api/private/v1", privateRoutesV1);

app.use("/api/public/v2", publicRoutesV2);
app.use("/api/private/v2", privateRoutesV2);
app.use("/chat", chatRoutes);

createAndFetchAuthTokenOfSubspace();

// Schedule token refresh every 12 hours
cron.schedule("0 */12 * * *", async () => {
  const gg = await getAuthToken();
  // console.log("get-auth-token-in cron", gg);
  // console.log("Auth token refreshed via cron-job");
  createAndFetchAuthTokenOfSubspace();
});

<<<<<<< HEAD
<<<<<<< HEAD
// addSubscriptionToAllUsers('free')

///Firebase-Notification 
=======
///Firebase-Notification
>>>>>>> 8298e77ae7c0c3f442c385dd8a80a23a3866de59
=======

// addSubscriptionToAllUsers('free')

///Firebase-Notification 

>>>>>>> 0571551f455bd5f7697e4902c85c6be20984db77

// firebase_admin.initializeApp({
//   credential: applicationDefault(),
//   projectId:"ttp-notification-system"
// });

const server = createServer(app);
server.listen(PORT, () => {
  console.log(`Server is listening at port ${PORT}`);
});

initializeSocket(server);
