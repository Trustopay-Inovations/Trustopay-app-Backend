const mongoose = require("mongoose");
const dotenv = require("dotenv");
dotenv.config({ path: "./.env" });

const connectToDatabase = async (connectionString) => {
  try {
    mongoose.set("strictQuery", true);
    await mongoose.connect(connectionString);
    console.info(`MongoDB Atlas connection is Successfull :)`);
  } catch (error) {
    console.error(`Error connecting to MongoDB Atlas: ${error.message}`);
  }
};
const Disconnection = async (URL) => {
  try {
    await mongoose.disconnect(URL, {
      // useNewUrlParser:true,
      // useUnifiedTopology:true,
    });
    console.info(`MongoDB Atlas disconnection is Successfull :)`);
  } catch (err) {
    console.error(`MongoDB Atlas disconnection Error :(`, err.message);
  }
};
const runTransaction = async (transactionCallback) => {
  const session = await mongoose.startSession();
  session.startTransaction();

  try {
    await transactionCallback(session);
    await session.commitTransaction();
    console.info("transaction committed");
  } catch (error) {
    await session.abortTransaction();
    console.error("Transaction aborted due to an error:", error.message);
  } finally {
    session.endSession();
  }
};
module.exports = { connectToDatabase, Disconnection, runTransaction };
