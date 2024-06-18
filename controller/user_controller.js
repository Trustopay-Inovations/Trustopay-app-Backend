const { Connection, Disconnection } = require("../database/connect");
const URL = process.env.MONGO_CONN;
const { Users } = require("../model/UserSchema");
const { validationResult, body } = require("express-validator");
const passwordValidator = require("password-validator");
const crypto = require("crypto");
const bcrypt = require("bcrypt");
const uuid = require("uuid");

const {
    signToken,
    signEmailToken,
    verifyEmailToken,
    generateOTP,
    encrypt,
    decrypt,
    encodePassword,
    encryptPassword,
  } = require("../middleware/config");

  var password_schema = new passwordValidator();
  password_schema
    .is()
    .min(8) // Minimum length 8
    .is()
    .max(100) // Maximum length 100
    .has()
    .uppercase() // Must have uppercase letters
    .has()
    .lowercase() // Must have lowercase letters
    .has()
    .digits(1) // Must have at least 2 digits
    .has()
    .not()
    .spaces() // Should not have spaces
    .has()
    .symbols()
    .is()
    .not()
    .oneOf(["Passw0rd", "Password123"]);

    
const fetchAllUsers = async(req,res) =>{
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10; // Default limit is 10, you can adjust it

    const startIndex = (page - 1) * limit;
    const endIndex = page * limit;
    try{
        Connection(URL);
        const userCount = await Users.countDocuments();
        // const totalPages = Math.floor(userCount / limit);

        const user_data = await Users.find({},{reset_password_bool:0,password:0,secret:0,access_token:0,otp:0,otp_expiration:0}).skip(startIndex).limit(limit);
;
        console.log(user_data);
        
        res.status(200).json({
            status:200,
            success:true,
            data:user_data,
        });

    }catch(err){
        console.log("err in catch block-->",err);
        res.status(400).json({
            status: 400,
            success: false,
            err: `${err}`,
          });
    }
}   ;

const fetchUserData = async(req,res)=>{
    const _id = req.params.id;

    try{
        Connection(URL);
        const user_data = await Users.findById({_id},{password:0,access_token:0,otp:0});
        console.log(user_data);
        
        res.status(200).json({
            status:200,
            success:true,
            user_data,
        });
    }catch(err){
        console.log(err);
        res.status(400).json({
            status: 400,
            success: false,
            err: `${err}`,
          });
    }
}

module.exports = {
    fetchAllUsers,
    fetchUserData
}