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
Connection(URL);
const server = createServer(app);
const io = new Server(server, {
  transports: ['websocket', 'polling'],
  cors: {
    origin: '*', // Adjust this to your frontend URL in production
    methods: ['GET', 'POST'],
  },
  
});
// Socket.IO events
io.on('connection', (socket) => {
  console.log('New client connected:', socket.id);

  // Join a room
  socket.on('joinRoom', ({ roomID }) => {
    if (!roomID) {
      console.error('Room ID is missing');
      return;
    }

    // Join the room
    socket.join(roomID);
    console.log(`User joined room: ${roomID}`);
  });

  // Leave a room
  socket.on('leaveRoom', ({ roomID }) => {
    
    if (!roomID) {
      console.error('Room ID is missing');
      return;
    }

    // Leave the room
    socket.leave(roomID);
    console.log(`User left room: ${roomID}`); 

     // Add rejoin logic here
  socket.on('rejoinRoom', ({ roomID }) => {
    // Rejoin the room
    socket.join(roomID);
    console.log(`User rejoined room: ${roomID}`);
  });
  });

  // Listen for new messages
  socket.on('sendMessage', async (data) => {
    const { sender, receiver, content, roomID } = data;

    // Validate message data
    if (!roomID || !sender || !receiver || !content) {
      console.error('Incomplete message data:', data);
      return;
    }

    try {
          // Create IST timestamp
          const istTime = new Date().toLocaleString('en-US', {
            timeZone: 'Asia/Kolkata',
            hour12: false
          });
      // Save the message in the database
      const message = new Message({ 
        sender, receiver, content, roomID,
        createdAt: new Date(istTime) // This will store the IST time
      });
      await message.save();

      // Emit the message to the receiver's room
      io.to(roomID).emit('message', {...data,timestamp: istTime});
    } catch (err) {
      console.error('Error saving message to database:', err);
    }
  });

  // Handle disconnect
  socket.on('disconnect', () => {
    console.log('Client disconnected:', socket.id);
  });
});


server.listen(PORT, () => {
  console.log(`Server is listening at port ${PORT}`);
});
