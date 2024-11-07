const jwt = require("jsonwebtoken");
const {Users} = require("../model/user.model");
const asyncHandler = require("express-async-handler");
const URL = process.env.MONGO_CONN;
const {Connection,Disconnection} = require("../database/connect");
const protect = asyncHandler(async (req, res, next) => {
  let token;
 
  
  if (
    req.headers.authorization &&
    req.headers.authorization.startsWith("Bearer")
  ) {
    try {
      token = req.headers.authorization.split(" ")[1];
      // console.log("token in middleware",token);
      //decodes token id
      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      // console.log("decoded",de coded);
      Connection(URL);
      req.user = await Users.findById(decoded.id).select("-password");
      // console.log("in auth-middl",req.user.email);
      
      next();
    } catch (error) {
      res.status(401);
      throw new Error("Not authorized, token failed");
    }
  }

  if (!token) {
    res.status(401);
    throw new Error("Not authorized, no token");
  }
});

module.exports = { protect };
