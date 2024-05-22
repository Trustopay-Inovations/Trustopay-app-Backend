const { Connection, Disconnection } = require("../database/connect");
const URL = process.env.MONGO_CONN;
const { Users } = require("../model/UserSchema");
const { validationResult } = require("express-validator");

const userSignup = async (req, res) => {
  const errors = validationResult(req);
  const email = req.body.email.toLowerCase();
  const password = req.body.password;
  const username = req.body.username;
  const phone_no = req.body.phone;

  if (!errors.isEmpty()) {
    res.status(400).json({
      message: "Something went wrong!",
      error: errors,
    });
  } else {
    try {
      Connection(URL);
      const exist_user = await Users.findOne({email:email});
      console.log("exist user",exist_user)
      if(exist_user){
       return res.status(401).json({
          status:401,
          success:false,
          message:`email already exist:(`
        });
      }
      console.log(req.body);
      let user_json_data = {
        email:email,
        username:username,
        password:password,
        phone:phone_no,
       }
       const new_user_data_save =new Users(user_json_data);
       console.log(new_user_data_save);
       await new_user_data_save.save();
       res.status(201).json({
        status:201,
        success:true,
        message:`user signup successfully :)`,
        user_data:new_user_data_save
       })

    } catch (err) {
      console.log("err in catch block", err);
      res.status(400).json({
        status: 400,
        success: false,
        err: `${err}`,
      });
    }
  }
};
const loginWithEmail = async(req,res) =>{
  try{

  }catch(err){
    console.log("err in catch block", err);
      res.status(400).json({
        status: 400,
        success: false,
        err: `${err}`,
      });
  }
}

module.exports = {userSignup,loginWithEmail}