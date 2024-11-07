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

const google_application_credential=process.env.GOOGLE_APPLICATION_CREDENTIALS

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

const publicRoutesV1 = require("./routes/v1/publicRoutesV1");
const privateRoutesV1 = require("./routes/v1/privateRoutesV1");

const publicRoutesV2 = require("./routes/v2/publicRoutesV2");
const privateRoutesV2 = require("./routes/v2/privateRoutesV2");


const chatRoutes = require("./routes/v1/chat.route");
const messageRoutes = require("./routes/v1/message.route");


app.use("/api/public/v1", publicRoutesV1);
app.use("/api/private/v1", privateRoutesV1);

app.use("/api/public/v2", publicRoutesV2);
app.use("/api/private/v2", privateRoutesV2);

//Routes for chat-app and messages
app.use("/api/chat", chatRoutes );
app.use("/api/message", messageRoutes);


// initializeSocketIO(io);
createAndFetchAuthTokenOfSubspace();

// Schedule token refresh every 12 hours
cron.schedule("0 */12 * * *", async () => {
  const gg = await getAuthToken();
  // console.log("get-auth-token-in cron", gg);
  // console.log("Auth token refreshed via cron-job");
  createAndFetchAuthTokenOfSubspace();
});


///Firebase-Notification 

// firebase_admin.initializeApp({
//   credential: applicationDefault(),
//   projectId:"ttp-notification-system"
// });

const server = app.listen(PORT, () => {
  console.log(`Server is listening at port ${PORT}`);
});


const io = require("socket.io")(server, {
  pingTimeout: 60000,
  cors: {
    origin: "*",
    // credentials: true,
  },
});

io.on("connection", (socket) => {
  console.log("Connected to socket.io",);
  socket.on("setup", (userData) => {
    console.log("userData in socket log",userData._id);
    socket.join(userData._id);
    socket.emit("connected");
  });

  socket.on("join chat", (room) => {
    socket.join(room);
    console.log("User Joined Room: " + room);
  });
  socket.on("typing", (room) => socket.in(room).emit("typing"));
  socket.on("stop typing", (room) => socket.in(room).emit("stop typing"));

  socket.on("new message", (newMessageRecieved) => {
    var chat = newMessageRecieved.chat;
    console.log("newMessageRecieved",newMessageRecieved);
    
    if (!chat.users) return console.log("chat.users not defined");

    chat.users.forEach((user) => {
      if (user._id == newMessageRecieved.sender._id) return;

      socket.in(user._id).emit("message recieved", newMessageRecieved);
    });
  });

  socket.off("setup", () => {
    console.log("USER DISCONNECTED");
    socket.leave(userData._id);
  });
});