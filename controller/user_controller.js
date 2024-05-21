const { Connection, Disconnection } = require("../database/connect");
const URL = process.env.MONGO_CONN;
const { Users } = require("../model/UserSchema");
const { validationResult } = require("express-validator");

const user_signup = async (req, res) => {
  const errors = validationResult(req);
  const email = req.body.email.toLowerCase();
  const password = req.body.password;
  const username = req.body.username;
  var chapters = [];

  if (!errors.isEmpty()) {
    res.status(400).json({
      message: "Something went wrong!",
      error: errors,
    });
  } else {
    try {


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

module.exports = user_signup