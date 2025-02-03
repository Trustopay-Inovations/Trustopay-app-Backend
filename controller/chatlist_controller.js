const Room = require('../model/room.js');
const { Users } = require("../model/user.model");

const getChatList = async (req, res) => {

    console.log('Fetching user rooms for...', req.user.id);
    try {
        const userId = req.user ? req.user.id : null;
        if (!userId) {
            return res.status(400).json({ message: 'User not authenticated.' });
        }

        const userRooms = await Room.find({ users: userId });

        if (userRooms.length === 0) {
            return res.status(200).json({ message: 'No rooms found for the user.' });
        }

        const roomsWithOtherUsers = []; // Create a new array

        // Iterate over userRooms and populate otherPerson for each room with the other user's details (email, phone, username)
        for (const room of userRooms) {  // Use for...of for cleaner iteration
            const otherUser = room.users.find(id => id.toString() !== userId.toString());

            if (otherUser) { // Check if otherUser exists
                const otherPerson = await Users.findOne(otherUser).select('email phone username');

                // Convert Mongoose document to a plain JavaScript object
                const roomObject = room.toObject();

                roomObject.otherPerson = otherPerson;
                roomsWithOtherUsers.push(roomObject);
            } else {
                // Handle the case where there's no other user (e.g., group chat with only the current user)
                const roomObject = room.toObject();
                roomObject.otherPerson = null; // Or some other appropriate value
                roomObject.otherUser = null;
                roomsWithOtherUsers.push(roomObject);
            }

        }

        return res.status(200).json({ data: roomsWithOtherUsers });

    } catch (err) {
        console.error('Error fetching user rooms:', err);
        res.status(500).json({ message: 'Failed to fetch user rooms.' });
    }
}

module.exports = {
    getChatList,
};