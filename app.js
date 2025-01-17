const express = require("express");
const cors = require("cors");
const path = require("path");
const helmet = require("helmet");
const body_parser = require("body-parser");
const fs = require("fs");
const cron = require("node-cron");
const { createServer } = require("http");
const {Server} = require('socket.io');
const chatRoutes = require('./routes/chat.js');
const {Message} = require('./model/message.js'); 
const { Connection } = require("./database/connect");
const google_application_credential=process.env.GOOGLE_APPLICATION_CREDENTIALS
const URL = process.env.MONGO_CONN;
const PORT = process.env.PORT || 8081;
const {
  createAndFetchAuthTokenOfSubspace,
  getAuthToken,
} = require("./controller/auth_controller");
// const { addSubscriptionToAllUsers } = require("./helpers/subscription.js");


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


app.use("/api/public/v1", publicRoutesV1);
app.use("/api/private/v1", privateRoutesV1);

app.use("/api/public/v2", publicRoutesV2);
app.use("/api/private/v2", privateRoutesV2);
app.use('/chat',chatRoutes);

createAndFetchAuthTokenOfSubspace();

// Schedule token refresh every 12 hours
cron.schedule("0 */12 * * *", async () => {
  const gg = await getAuthToken();
  // console.log("get-auth-token-in cron", gg);
  // console.log("Auth token refreshed via cron-job");
  createAndFetchAuthTokenOfSubspace();
});

// addSubscriptionToAllUsers('free')

///Firebase-Notification 

// firebase_admin.initializeApp({
//   credential: applicationDefault(),
//   projectId:"ttp-notification-system"
// });

let onlineUsers = {};
Connection(URL);
const server = createServer(app);
const io = new Server(server, {
  transports: ['websocket', 'polling'],
  cors: {
    origin: '*', // Restrict this in production
    methods: ['GET', 'POST'],
  },
});

// Socket.IO events
io.on('connection', (socket) => {
  console.log('New client connected:', socket.id);

  // Join a room
  socket.on('joinRoom', ({ roomID, userId }) => {
    if (!roomID || !userId) {
      console.error('Room ID or User ID is missing');
      return;
    }
    socket.join(roomID);
    onlineUsers[userId] = socket.id;
    io.emit('user_online', userId);
    console.log(`User ${userId} joined room: ${roomID}`);
  });

  // Leave a room
  socket.on('leaveRoom', ({ roomID, userId }) => {
    if (!roomID || !userId) {
      console.error('Room ID or User ID is missing');
      return;
    }
    socket.leave(roomID);
    delete onlineUsers[userId];
    io.emit('user_offline', userId);
    console.log(`User ${userId} left room: ${roomID}`);
  });

  // Rejoin a room
  socket.on('rejoinRoom', ({ roomID }) => {
    if (!roomID) {
      console.error('Room ID is missing');
      return;
    }
    socket.join(roomID);
    console.log(`User rejoined room: ${roomID}`);
  });

  // Listen for new messages
  socket.on('sendMessage', async (data) => {
    const { sender, receiver, content, roomID } = data;

    if (!roomID || !sender || !receiver || !content) {
      console.error('Incomplete message data:', data);
      return;
    }

    try {
      const istTime = new Date().toLocaleString('en-US', {
        timeZone: 'Asia/Kolkata',
        hour12: false,
      });

      const message = new Message({
        sender,
        receiver,
        content,
        roomID,
        createdAt: new Date(istTime), // Use UTC instead in production
      });
      await message.save();

      io.to(roomID).emit('message', { ...data, timestamp: istTime });
    } catch (err) {
      console.error('Error saving message to database:', err);
      socket.emit('error', { message: 'Failed to send message. Please try again.' });
    }
  });

  // Handle typing events
  socket.on('typing', ({ roomID, userId }) => {
    if (!roomID || !userId) {
      console.error('Incomplete typing data:', { roomID, userId });
      return;
    }
    socket.to(roomID).emit('typing', userId);
  });

  socket.on('stop_typing', ({ roomID, userId }) => {
    if (!roomID || !userId) {
      console.error('Incomplete stop_typing data:', { roomID, userId });
      return;
    }
    socket.to(roomID).emit('stop_typing', userId);
  });

  // Handle disconnect
  socket.on('disconnect', () => {
    const userId = Object.keys(onlineUsers).find(key => onlineUsers[key] === socket.id);
    if (userId) {
      delete onlineUsers[userId];
      io.emit('user_offline', userId);
    }
    console.log('Client disconnected:', socket.id);
  });
});
