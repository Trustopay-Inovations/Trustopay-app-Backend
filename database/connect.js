const mongoose = require('mongoose');
const dotenv = require('dotenv');
dotenv.config({path:'./.env'});


const Connection = async(URL)=>{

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
module.exports = { Connection, Disconnection };