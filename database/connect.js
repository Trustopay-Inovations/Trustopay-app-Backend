const mongoose = require('mongoose');
const dotenv = require('dotenv');
dotenv.config({path:'./.env'});


const Connection = async(URL)=>{
    if (mongoose.connection.readyState === 1) {
        return;
    }
   
    try{
        mongoose.set('strictQuery', true);
        await mongoose.connect(URL,{
            // useNewUrlParser: true,
            // useUnifiedTopology:true,
        });
        console.log(`MongoDB Atlas connection is Successful :)`)

    }catch(err){
        console.log(`MongoDB Atlas connection Error :(`, err.message)
    }
}
const Disconnection = async(URL) =>{
    try{
        await mongoose.disconnect(URL,{
            // useNewUrlParser:true,
            // useUnifiedTopology:true,
        
        })
        console.log(`MongoDB Atlas disconnection is Successfull :)`);

    }catch(err){
        console.log(`MongoDB Atlas disconnection Error :(`,err.message);
    }
}
const runTransaction = async(transactionCallback) =>{
    const session  = await mongoose.startSession();
    session.startTransaction();
  
    try{
      await transactionCallback(session);
      await session.commitTransaction();
      console.log("transaction committed");
  
    }catch(error){
      await session.abortTransaction();
      console.log('Transaction aborted due to an error:', error.message);
  
    }finally{
      session.endSession();
    }
  }
module.exports = { Connection, Disconnection , runTransaction};