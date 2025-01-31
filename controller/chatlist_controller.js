// controllers/userRoomsController.js
const Room = require('../model/room.js'); // Import the Room model

const getChatList = async (req, res) => {
    try {
        const userId = req.user ? req.user.id : null;
        if (!userId) {
            return res.status(400).json({ message: 'User not authenticated.' });
        }

        // Find rooms where the user is a participant
        const userRooms = await Room.find({ users: userId });
        

        if (userRooms.length === 0) {
            return res.status(200).json({ message: 'No rooms found for the user.' });
        }

       

        res.status(200).json({ data: userRooms });

    } catch (err) {
        console.error('Error fetching user rooms:', err);
        res.status(500).json({ message: 'Failed to fetch user rooms.' });
    }
}

module.exports = {
    getChatList,
};
