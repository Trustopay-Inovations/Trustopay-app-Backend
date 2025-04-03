const { Connection, Disconnection } = require("../database/connect");
const URL = process.env.MONGO_CONN;
const jwt = require('jsonwebtoken')
const crypto = require('crypto');
const CryptoJS = require('crypto-js');
const bcrypt = require("bcrypt")
const saltRounds = 10
const Mongoose = require('mongoose');
const ACCESS_SECRET_KEY = process.env.ACCESS_SECRET_KEY;
const DECRYPTED_ACCESS_TOKEN_SECRET_KEY = process.env.DECRYPTED_ACCESS_TOKEN_SECRET_KEY;
const { Users } = require("../model/user.model");
const { connect } = require("net");
// const {Users} = require('../model/utility.model');

// Replace these with your own secret key and initialization vector (IV)
const key = crypto.randomBytes(32);  // 256-bit key
const iv = crypto.randomBytes(16); // 128-bit IV


const signToken = (role,id,email) => {
  return new Promise((resolve, reject) => {
    try {
      let payload = {
        role: role,
        user_id: id,
        email: email,
      }

      const options = {
        expiresIn: '30d',
        audience: ''
      }

      jwt.sign(payload, ACCESS_SECRET_KEY, options, (err, token) => {
        if (!err) {
          // console.log('token->', token)
          resolve(token)
        }
        else {
          // console.log('err.message->',err.message)
          // resolve()
          console.log('error1->', err)
        }
      })
    }
    catch (error) {
      console.log('error->', error);
    }
  })
};

const verifyAccessToken = async (req, res, next) => {
  // const token = req.body.token || req.query.token || req.headers["x-access-token"]
  const authHeader = req.headers['authorization'];
  // console.log(authHeader);
  
  if (!authHeader) {
    //return res.status(403).send("A token is required for authentication");
    // reponse.missingTokenResponse(res, "A token is required for authentication")
    res.status(401).send({
      status: 401,
      success: false,
      message: 'A token is required for authentication'
    });
  }
  else {
    try {
      const bearerToken = authHeader.split(' ')
      const token = bearerToken[1];
      const decypted_access_token = decryptWithCryptoJs(token,DECRYPTED_ACCESS_TOKEN_SECRET_KEY);
      const delimiter = "_@!_";

      req.dec_token = getSubstringAccessTokenBefore(decypted_access_token, delimiter);

      const result_id = getSubstringUserIdAfter(decypted_access_token, delimiter);

      Connection(URL);
      
      req.user = await Users.findById(result_id).select("-password");

      return next();

    } catch (err) {
      //return res.status(401).send("Invalid Token");
      // reponse.unauthorizedResponse(res, "Token expired or Invalid Token");
      console.log("err in verifying access-token", err);
      res.status(401).send({
        status: 401,
        success: false,
        message: `Token expired or Invalid Token ${err} `
      })
    }
  }


};

const signEmailToken = (email, secret) => {
  return new Promise((resolve, reject) => {
    try {
      let payload = {
        email
      }
      jwt.sign(payload, secret, (err, token) => {
        if (!err) {
          resolve(token)
        }
        else {
          console.log(err.message)
          resolve()
        }
      })
    }
    catch (error) {
      console.log(error.message)
      resolve()
    }
  })
};

const verifyEmailToken = (token, secret) => {
  return new Promise(async (resolve, reject) => {
    try {
      console.log('hereeeeeeeeeeeeeeee');
      const verify_bool = await jwt.verify(token, secret);
      console.log('verify_bool->', verify_bool);
      resolve(true)

    } catch (err) {
      resolve(false)
    }
  });
};

function getSubstringAccessTokenBefore(searchStr, delimiter) {
  // Find the index of the delimiter
  const index = searchStr.indexOf(delimiter);
  
  // Check if the delimiter is found in the string
  if (index === -1) {
    return null; // Delimiter not found
  }
  
  // Return the substring before the delimiter
  return searchStr.substring(0, index);
};
const getSubstringUserIdAfter = (searchStr, delimiter) => {
  const index = searchStr.indexOf(delimiter);
  if (index === -1) {
    return null;
  }
  return searchStr.substring(index + delimiter.length);
};

function encryptWithCryptoJs(text, passphrase) {
  return CryptoJS.AES.encrypt(text, passphrase).toString();
}

// Simple decryption function
function decryptWithCryptoJs(ciphertext, passphrase) {
  // console.log("ciphtertext and passphrase-->",ciphertext,passphrase);
  
  let bytes = CryptoJS.AES.decrypt(ciphertext, passphrase);
  // let bytes_extracted=bytes.toString(CryptoJS.enc.Utf8)
  // console.log("decrypt in cryptjs-->",bytes_extracted);
  return bytes.toString(CryptoJS.enc.Utf8);
};

const verifyUser = async (...roles) => {
  return (req, res, next) => {
    console.log('roles->', roles);
    if (!roles.includes(req.user.role)) {
      return next(new CustomError("You are not allowed for this resource", 403))
    }
    return next()
  }
};

const encodePassword = async (password, salt) => {
  // Generate a random salt if none is provided

  // Create a hash from the password and salt
  const hash = crypto.pbkdf2Sync(password, salt, 10000, 64, 'sha256');

  // Return the encoded password
  return `${salt}:${hash}`;
};

const decodePassword = async (encodedPassword) => {
  // Split the encoded password into the salt and hash
  const [salt, hash] = encodedPassword.split(':');

  // Create a new hash from the password and salt
  const newHash = crypto.pbkdf2Sync(password, salt, 10000, 64);

  // Compare the new hash to the stored hash
  if (newHash === hash) {
    // The passwords match
    return password;
  } else {
    // The passwords do not match
    return null;
  }
};

const generateOTP = async (otpLength) => {
  let digits = '0123456789';
  let OTP = '';
  for (let i = 0; i < otpLength; i++) {
    OTP += digits[Math.floor(Math.random() * digits.length)];
  }
  return OTP;
};

//Encrypting text
const encryptWithCrypto = async (text) => {
  let cipher = crypto.createCipheriv('aes-256-cbc', Buffer.from(key), iv);
  let encrypted = cipher.update(text);
  encrypted = Buffer.concat([encrypted, cipher.final()]);
  return { iv: iv.toString('hex'), encryptedData: encrypted.toString('hex') };
  // return encrypted.toString('hex')
};

// Decrypting text
const decryptWithCrypto = async (text) => {
  let iv = Buffer.from(text.iv, 'hex');
  let encryptedText = Buffer.from(text.encryptedData, 'hex');
  let decipher = crypto.createDecipheriv('aes-256-cbc', Buffer.from(key), iv);
  let decrypted = decipher.update(encryptedText);
  decrypted = Buffer.concat([decrypted, decipher.final()]);
  return decrypted.toString();
};

//password encrypt
const encryptPassword = async (pwd) => {
  return bcrypt.hash(pwd, saltRounds, (err, hash) => {
    if (err) {
      console.error('Password hashing error:', err);
      return undefined;
    }
    // Store the 'hash' value in your database
    console.log('Hashed Password:', hash);
    return hash;
  });
};

//compare password
const comparePassword = async (enteredPassword) => {
  return bcrypt.compare(enteredPassword, storedHash, (err, result) => {
    if (err) {
      console.error('Password comparison error:', err);
      return false
    }

    if (result) {
      // Passwords match, allow access
      console.log('Password is correct.');
      return true
    } else {
      // Passwords do not match, deny access
      console.log('Password is incorrect.');
      return false
    }
  })
};


const verifyToken = async (req, res, next) => {
  const authHeader = req.headers['authorization']
  if (!authHeader) {
    //return res.status(403).send("A token is required for authentication");
    // reponse.missingTokenResponse(res, "A token is required for authentication");
    res.send({
      status: 201,
      message: 'A token is required for authentication'
    })
  }
  try {
    const bearerToken = authHeader.split(' ')
    const token = bearerToken[1]
    const user_id = req.body.user_id
    Mongoose.connect(process.env.MONGO_CONN, {
      useNewUrlParser: true, useUnifiedTopology: true
    })

    Users.findById({ _id: Mongoose.Types.ObjectId(user_id) }, function (user_error, user_result) {
      if (user_error) {
        res.send({
          status: 201,
          message: 'Something went wrong!',
          error: user_error
        })
      }
      else {
        const secret = user_result.secret
        secret = decrypt(secret)
        if (token == secret) {
          console.log('successfully verified access token');
          return next();
        }
        else {
          console.log("Failed to verify access token");
        }
      }
    })

  }
  catch (error) {

  };
};
const extractUserIdAfterToken = (req,res) =>{
  const authHeader = req.headers['authorization'];
  const bearerToken = authHeader.split(' ')
  const token = bearerToken[1];

  const decypted_access_token = decryptWithCryptoJs(token,DECRYPTED_ACCESS_TOKEN_SECRET_KEY);
  const delimiter = "_@!_";
  const result_id = getSubstringUserIdAfter(decypted_access_token, delimiter);
  return result_id;
}
const whitelist = [
  '13.232.19.60',
  '15.206.98.227',  
  '43.204.44.231',
  '52.223.61.3',
  '35.71.164.88'
];

// Specific IP address to whitelist
  const iplocking = async (req, res, next) => {
    try {
      // Get client IP from various possible headers
      const clientIp = 
      req.headers['x-forwarded-for']?.split(',')[0].trim() ||
      req.headers['x-real-ip'];
      
      // Normalize IP address (handle IPv6 formats) 
      const normalizedIp = clientIp?.replace(/^::ffff:/, '');
      
      if (!normalizedIp) {
        return res.status(400).json({
          status: 'error',
          message: 'Could not determine client IP'
        });
      }

      console.log('iplocking middleware called from ip:', normalizedIp);
      
      if (whitelist.includes(normalizedIp)) {
        // Log successful access
        // add into mongodb this ip as neocred ip
        await Connection(URL);
        
        // Create schema for IPs if not already defined in your models
        const ipSchema = new Mongoose.Schema({
          name: String,
          ip: String
        });

        // Create model if not exists
        const IPs = Mongoose.models.IPs || Mongoose.model('IPs', ipSchema);

        // Add IP to database
        await IPs.findOneAndUpdate(
          { ip: normalizedIp },
          { name: 'neocred', ip: normalizedIp },
          { upsert: true, new: true }
        );
        return next();
      }

      // Log unauthorized attempts  
      console.warn(`Unauthorized access attempt from IP: ${normalizedIp}`);
      return res.status(403).json({
        status: 'error', 
        message: 'Access denied'
      });

    } catch (error) {
      console.error('IP verification error:', error);
      return res.status(500).json({
        status: 'error',
        message: 'Internal server error during IP verification'
      });
    }
  };

module.exports = {
   verifyAccessToken,
   signToken,
   encryptWithCrypto, 
   decryptWithCrypto, 
   verifyToken,
   comparePassword, 
   encryptPassword, 
   generateOTP, 
   verifyUser, 
   encryptWithCryptoJs,
   decryptWithCryptoJs,
   encodePassword, 
   decodePassword,
   getSubstringAccessTokenBefore,
   getSubstringUserIdAfter,
   extractUserIdAfterToken ,
   iplocking,
  }