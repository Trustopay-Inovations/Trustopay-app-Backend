const { Server } = require("socket.io");
const { Message } = require("../model/message");
const { Users } = require("../model/user.model");
const {
  sendNotificationFromFirebase,
} = require("../controller/notification_controller");

const initializeSocket = (server) => {
  const io = new Server(server, {
    transports: ["websocket", "polling"],
    cors: {
      origin: process.env.CORS_ORIGIN,
      methods: ["GET", "POST"],
    },
  });

  io.on("connection", (socket) => {
    console.log("New client connected:", socket.id);

    socket.on("joinRoom", ({ roomID }) => {
      if (!roomID) {
        console.error("Room ID is missing");
        return;
      }

      socket.join(roomID);
      console.log(`User joined room: ${roomID}`);
    });

    socket.on("leaveRoom", ({ roomID }) => {
      if (!roomID) {
        console.error("Room ID is missing");
        return;
      }
      socket.leave(roomID);
      console.log(`User left room: ${roomID}`);

      socket.on("rejoinRoom", ({ roomID }) => {
        socket.join(roomID);
        console.log(`User rejoined room: ${roomID}`);
      });
    });

    socket.on("sendMessage", async (data) => {
      try {
        const { sender, receiver, content, roomID } = JSON.parse(data);

        if (!roomID || !sender || !receiver || !content) {
          console.error("Incomplete message data:", data);
          return;
        }
        const istTime = new Date().toLocaleString("en-US", {
          timeZone: "Asia/Kolkata",
          hour12: false,
        });
        const message = new Message({
          sender,
          receiver,
          content,
          roomID,
          createdAt: new Date(istTime),
        });
        await message.save();

        io.to(roomID).emit("message", { ...data, timestamp: istTime });

        const numClients = io.sockets.adapter.rooms.size;
        if (numClients <= 1) {
          const reciverInfo = await Users.findById(receiver, {
            fcm_token: 1,
          }).lean();
          if (!reciverInfo) {
            console.error("Receiver not found:", receiver);
            return;
          }

          console.log("Receiver Info:", reciverInfo);

          if (reciverInfo.fcm_token) {
            sendNotificationFromFirebase(
              reciverInfo.fcm_token,
              content,
              content,
              { youtubeLink: "https://www.youtube.com/watch?v=dQw4w9WgXcQ" }
            );
          } else {
            console.error("FCM token not found for receiver:", receiver);
          }
        }
      } catch (err) {
        console.error("Error saving message to database:", err);
      }
    });

    socket.on("disconnect", () => {
      console.log("Client disconnected:", socket.id);
    });
  });
};

module.exports = initializeSocket;
