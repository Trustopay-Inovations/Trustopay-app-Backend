const { Disconnection } = require("../database/connect");
const { Disconnection } = require("../database/connect");
const URL = process.env.MONGO_CONN;
const jwt = require("jsonwebtoken");
const crypto = require("crypto");
const CryptoJS = require("crypto-js");
const bcrypt = require("bcrypt");
const saltRounds = 10;
const Mongoose = require("mongoose");
const jwt = require("jsonwebtoken");
const crypto = require("crypto");
const CryptoJS = require("crypto-js");
const bcrypt = require("bcrypt");
const saltRounds = 10;
const Mongoose = require("mongoose");
const ACCESS_SECRET_KEY = process.env.ACCESS_SECRET_KEY;
const DECRYPTED_ACCESS_TOKEN_SECRET_KEY =
  process.env.DECRYPTED_ACCESS_TOKEN_SECRET_KEY;
const DECRYPTED_ACCESS_TOKEN_SECRET_KEY =
  process.env.DECRYPTED_ACCESS_TOKEN_SECRET_KEY;
const { Users } = require("../model/user.model");
// const {Users} = require('../model/utility.model');

// Replace these with your own secret key and initialization vector (IV)
const key = crypto.randomBytes(32); // 256-bit key
const key = crypto.randomBytes(32); // 256-bit key
const iv = crypto.randomBytes(16); // 128-bit IV

const signToken = (role) => {
  return new Promise((resolve, reject) => {
    try {
      let payload = {
        role: role,
      };
      };

      const options = {
        expiresIn: "30d",
        audience: "",
      };
        expiresIn: "30d",
        audience: "",
      };

      jwt.sign(payload, ACCESS_SECRET_KEY, options, (err, token) => {
        if (!err) {
          // console.log('token->', token)
          resolve(token);
        } else {
          resolve(token);
        } else {
          // console.log('err.message->',err.message)
          // resolve()
          console.log("error1->", err);
          console.log("error1->", err);
        }
      });
    } catch (error) {
      console.log("error->", error);
      });
    } catch (error) {
      console.log("error->", error);
    }
  });
  });
};

const verifyAccessToken = async (req, res, next) => {
  const authorizationHeader = req.headers.authorization;

  if (!authorizationHeader) {
    return res.error(401, null, "A token is required for authentication");
  }

  try {
    const [bearer, token] = authorizationHeader.split(" ");
    const decryptedAccessToken = decryptWithCryptoJs(
      token,
      DECRYPTED_ACCESS_TOKEN_SECRET_KEY
    );
    const [accessToken, userId] = decryptedAccessToken.split("_@!_");

    const decoded = jwt.verify(accessToken, ACCESS_SECRET_KEY);
    req.user = await Users.findById(userId).select("-password");
    req.loggedInUser = userId;
    return next();
  } catch (error) {
    return res.status(401).send({
      status: 401,
      success: false,
      message: `Token expired or Invalid Token ${error} `,
    });
  }
};

const signEmailToken = (email, secret) => {
  return new Promise((resolve, reject) => {
    try {
      let payload = {
        email,
      };
        email,
      };
      jwt.sign(payload, secret, (err, token) => {
        if (!err) {
          resolve(token);
        } else {
          console.log(err.message);
          resolve();
          resolve(token);
        } else {
          console.log(err.message);
          resolve();
        }
      });
    } catch (error) {
      console.log(error.message);
      resolve();
      });
    } catch (error) {
      console.log(error.message);
      resolve();
    }
  });
  });
};

const verifyEmailToken = (token, secret) => {
  return new Promise(async (resolve, reject) => {
    try {
      console.log("hereeeeeeeeeeeeeeee");
      console.log("hereeeeeeeeeeeeeeee");
      const verify_bool = await jwt.verify(token, secret);
      console.log("verify_bool->", verify_bool);
      resolve(true);
      console.log("verify_bool->", verify_bool);
      resolve(true);
    } catch (err) {
      resolve(false);
      resolve(false);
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
}
}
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
}
}

const verifyUser = async (...roles) => {
  return (req, res, next) => {
    console.log("roles->", roles);
    console.log("roles->", roles);
    if (!roles.includes(req.user.role)) {
      return next(
        new CustomError("You are not allowed for this resource", 403)
      );
      return next(
        new CustomError("You are not allowed for this resource", 403)
      );
    }
    return next();
  };
    return next();
  };
};

const encodePassword = async (password, salt) => {
  // Generate a random salt if none is provided

  // Create a hash from the password and salt
  const hash = crypto.pbkdf2Sync(password, salt, 10000, 64, "sha256");
  const hash = crypto.pbkdf2Sync(password, salt, 10000, 64, "sha256");

  // Return the encoded password
  return `${salt}:${hash}`;
};

const decodePassword = async (encodedPassword) => {
  // Split the encoded password into the salt and hash
  const [salt, hash] = encodedPassword.split(":");
  const [salt, hash] = encodedPassword.split(":");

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
  let digits = "0123456789";
  let OTP = "";
  let digits = "0123456789";
  let OTP = "";
  for (let i = 0; i < otpLength; i++) {
    OTP += digits[Math.floor(Math.random() * digits.length)];
  }
  return OTP;
};

//Encrypting text
const encryptWithCrypto = async (text) => {
  let cipher = crypto.createCipheriv("aes-256-cbc", Buffer.from(key), iv);
  let cipher = crypto.createCipheriv("aes-256-cbc", Buffer.from(key), iv);
  let encrypted = cipher.update(text);
  encrypted = Buffer.concat([encrypted, cipher.final()]);
  return { iv: iv.toString("hex"), encryptedData: encrypted.toString("hex") };
  return { iv: iv.toString("hex"), encryptedData: encrypted.toString("hex") };
  // return encrypted.toString('hex')
};

// Decrypting text
const decryptWithCrypto = async (text) => {
  let iv = Buffer.from(text.iv, "hex");
  let encryptedText = Buffer.from(text.encryptedData, "hex");
  let decipher = crypto.createDecipheriv("aes-256-cbc", Buffer.from(key), iv);
  let iv = Buffer.from(text.iv, "hex");
  let encryptedText = Buffer.from(text.encryptedData, "hex");
  let decipher = crypto.createDecipheriv("aes-256-cbc", Buffer.from(key), iv);
  let decrypted = decipher.update(encryptedText);
  decrypted = Buffer.concat([decrypted, decipher.final()]);
  return decrypted.toString();
};

//password encrypt
const encryptPassword = async (pwd) => {
  return bcrypt.hash(pwd, saltRounds, (err, hash) => {
    if (err) {
      console.error("Password hashing error:", err);
      console.error("Password hashing error:", err);
      return undefined;
    }
    // Store the 'hash' value in your database
    console.log("Hashed Password:", hash);
    console.log("Hashed Password:", hash);
    return hash;
  });
};

//compare password
const comparePassword = async (enteredPassword) => {
  return bcrypt.compare(enteredPassword, storedHash, (err, result) => {
    if (err) {
      console.error("Password comparison error:", err);
      return false;
      console.error("Password comparison error:", err);
      return false;
    }

    if (result) {
      // Passwords match, allow access
      console.log("Password is correct.");
      return true;
      console.log("Password is correct.");
      return true;
    } else {
      // Passwords do not match, deny access
      console.log("Password is incorrect.");
      return false;
      console.log("Password is incorrect.");
      return false;
    }
  });
  });
};

const verifyToken = async (req, res, next) => {
  const authHeader = req.headers["authorization"];
  const authHeader = req.headers["authorization"];
  if (!authHeader) {
    //return res.status(403).send("A token is required for authentication");
    // reponse.missingTokenResponse(res, "A token is required for authentication");
    res.send({
      status: 201,
      message: "A token is required for authentication",
    });
      message: "A token is required for authentication",
    });
  }
  try {
    const bearerToken = authHeader.split(" ");
    const token = bearerToken[1];
    const user_id = req.body.user_id;
    const bearerToken = authHeader.split(" ");
    const token = bearerToken[1];
    const user_id = req.body.user_id;
    Mongoose.connect(process.env.MONGO_CONN, {
      useNewUrlParser: true,
      useUnifiedTopology: true,
    });
      useNewUrlParser: true,
      useUnifiedTopology: true,
    });

    Users.findById(
      { _id: Mongoose.Types.ObjectId(user_id) },
      function (user_error, user_result) {
        if (user_error) {
          res.send({
            status: 201,
            message: "Something went wrong!",
            error: user_error,
          });
        } else {
          const secret = user_result.secret;
          secret = decrypt(secret);
          if (token == secret) {
            console.log("successfully verified access token");
            return next();
          } else {
            console.log("Failed to verify access token");
          }
        }
      }
    );
  } catch (error) {}
    Users.findById(
      { _id: Mongoose.Types.ObjectId(user_id) },
      function (user_error, user_result) {
        if (user_error) {
          res.send({
            status: 201,
            message: "Something went wrong!",
            error: user_error,
          });
        } else {
          const secret = user_result.secret;
          secret = decrypt(secret);
          if (token == secret) {
            console.log("successfully verified access token");
            return next();
          } else {
            console.log("Failed to verify access token");
          }
        }
      }
    );
  } catch (error) {}
};
const extractUserIdAfterToken = (req, res) => {
  const authHeader = req.headers["authorization"];
  const bearerToken = authHeader.split(" ");
const extractUserIdAfterToken = (req, res) => {
  const authHeader = req.headers["authorization"];
  const bearerToken = authHeader.split(" ");
  const token = bearerToken[1];

  const decypted_access_token = decryptWithCryptoJs(
    token,
    DECRYPTED_ACCESS_TOKEN_SECRET_KEY
  );
  const decypted_access_token = decryptWithCryptoJs(
    token,
    DECRYPTED_ACCESS_TOKEN_SECRET_KEY
  );
  const delimiter = "_@!_";
  const result_id = getSubstringUserIdAfter(decypted_access_token, delimiter);
  return result_id;
};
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
  extractUserIdAfterToken,
};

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
  extractUserIdAfterToken,
};
