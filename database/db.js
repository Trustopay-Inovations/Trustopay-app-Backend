const mongoose = require('mongoose');

const URL = process.env.MONGO_CONN;

let isConnected = false; // Track connection status

const connectDB = async () => {
  if (isConnected) {
    console.log('MongoDB is already connected');
    return;
  }

  try {
    await mongoose.connect(URL, {
      useNewUrlParser: true,
      useUnifiedTopology: true,
    });

    console.log('MongoDB connected');
    isConnected = true;
  } catch (error) {
    console.error('MongoDB connection error:', error);
  }
};

module.exports = connectDB;
