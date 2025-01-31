// socket.js
const { Server } = require('socket.io');
const { Message } = require('./model/message.js');
const Room = require('./model/room.js'); // Import the Room model

let onlineUsers = new Set();

const initializeSocket = (server) => {
  const io = new Server(server, {
    transports: ['websocket', 'polling'],
    cors: {
      origin: '*',
      methods: ['GET', 'POST'],
    },
  });

  io.on('connection', (socket) => {
    console.log('New client connected:', socket.id);

    socket.on('joinRoom', async ({ roomID, userId }) => {
      if (!roomID || !userId) {
        console.error('Room ID or User ID is missing');
        return;
      }

      try {
        // Extract user IDs from roomID
        const [user1Id, user2Id] = roomID.split('-');

        // Check if the room exists in the database
        let room = await Room.findOne({ roomID });

        if (!room) {
          // If the room does not exist, create it with both user IDs
          room = new Room({
            users: [user1Id, user2Id],
            roomID: roomID,
            last_updated: new Date(),
          });
          await room.save();
          console.log(`Room ${roomID} created`);
        } else {
          // If the room exists, add the user to the room if not already present
          if (!room.users.includes(userId)) {
            room.users.push(userId);
            await room.save();
            console.log(`User ${userId} added to room: ${roomID}`);
          }
        }

        socket.join(roomID);
        onlineUsers.add(socket.id);
        io.to(roomID).emit('total_clients', onlineUsers.size);
        console.log(`User ${userId} joined room: ${roomID}`);
      } catch (err) {
        console.error('Error joining room:', err);
        socket.emit('error', { message: 'Failed to join room. Please try again.' });
      }
    });

    socket.on('leaveRoom', ({ roomID, userId }) => {
      if (!roomID || !userId) {
        console.error('Room ID or User ID is missing');
        return;
      }
      socket.leave(roomID);
      onlineUsers.delete(socket.id);
      io.to(roomID).emit('total_clients', onlineUsers.size);
      console.log(`User ${userId} left room: ${roomID}`);
    });

    socket.on('rejoinRoom', ({ roomID }) => {
      if (!roomID) {
        console.error('Room ID is missing');
        return;
      }
      socket.join(roomID);
      console.log(`User rejoined room: ${roomID}`);
    });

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
          createdAt: new Date(istTime),
        });
        await message.save();

        // Update the room's last_updated and last_message fields
        const room = await Room.findOneAndUpdate(
          { roomID },
          { last_updated: new Date(), last_message: content },
          { new: true }
        );

        io.to(roomID).emit('message', { ...data, timestamp: istTime });
      } catch (err) {
        console.error('Error saving message to database:', err);
        socket.emit('error', { message: 'Failed to send message. Please try again.' });
      }
    });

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

    socket.on('disconnect', () => {
      const userId = Object.keys(onlineUsers).find(key => onlineUsers[key] === socket.id);
      if (userId) {
        delete onlineUsers[userId];
        io.emit('user_offline', userId);
      }
      console.log('Client disconnected:', socket.id);
    });
  });
};

module.exports = initializeSocket;
