const express = require("express");
const cors = require("cors");
const { createServer } = require("http");
const path = require("path");
const helmet = require("helmet");
const body_parser = require("body-parser");
const fs = require("fs");
const cron = require("node-cron");
const {initializeSocketIO} = require('./socket/index');
const {Server} = require('socket.io');

const firebase_admin = require("firebase-admin");
var service_account = require("./ttp-notification-system-firebase-adminsdk-8lqw8-85d49127b7.json");
const google_application_credential=process.env.GOOGLE_APPLICATION_CREDENTIALS

const URL = process.env.MONGO_CONN;
const PORT = process.env.PORT || 8081;
const {
  createAndFetchAuthTokenOfSubspace,
  getAuthToken,
} = require("./controller/auth_controller");


const app = express();
app.use(express.json());
app.use(
  cors({
    origin: '*',
  })
);
app.use(helmet());

const httpServer = createServer(app);

// const io = new Server(httpServer, {
//   pingTimeout: 60000,
//   cors: {
//     origin: process.env.CORS_ORIGIN,
//     credentials: true,
//   },
// });

// app.set("io", io); // using set method to mount the `io` instance on the app to avoid usage of `global`


const publicRoutesV1 = require("./routes/v1/publicRoutesV1");
const privateRoutesV1 = require("./routes/v1/privateRoutesV1");

const publicRoutesV2 = require("./routes/v2/publicRoutesV2");
const privateRoutesV2 = require("./routes/v2/privateRoutesV2");

const chatRoutes = require('./routes/v1/chat.route')

app.use("/api/public/v1", publicRoutesV1);
app.use("/api/private/v1", privateRoutesV1);

app.use("/api/public/v2", publicRoutesV2);
app.use("/api/private/v2", privateRoutesV2);

//chats-route
app.use("/api/public/",chatRoutes)

// initializeSocketIO(io);
createAndFetchAuthTokenOfSubspace();

// Schedule token refresh every 12 hours
cron.schedule("0 */12 * * *", async () => {
  const gg = await getAuthToken();
  // console.log("get-auth-token-in cron", gg);
  // console.log("Auth token refreshed via cron-job");
  createAndFetchAuthTokenOfSubspace();
});


// const gg = getAuthToken();
// console.log("get-auth-token-in-global",gg);


///Firebase-Notification 

// firebase_admin.initializeApp({
//   credential: applicationDefault(),
//   projectId:"ttp-notification-system"
// });

app.listen(PORT, () => {
  console.log(`Server is listening at port ${PORT}`);
});
