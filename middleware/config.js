const { Disconnection } = require("../database/connect");
const URL = process.env.MONGO_CONN;
const jwt = require("jsonwebtoken");
const crypto = require("crypto");
const CryptoJS = require("crypto-js");
const bcrypt = require("bcrypt");
const Mongoose = require("mongoose");
const ACCESS_SECRET_KEY = process.env.ACCESS_SECRET_KEY;
const DECRYPTED_ACCESS_TOKEN_SECRET_KEY =
  process.env.DECRYPTED_ACCESS_TOKEN_SECRET_KEY;
const { Users } = require("../model/user.model");

const key = crypto.randomBytes(32); // 256-bit key
const iv = crypto.randomBytes(16); // 128-bit IV

const signToken = (role) => {
  return new Promise((resolve, reject) => {
    const payload = { role };
    const options = { expiresIn: "30d" };

    jwt.sign(payload, ACCESS_SECRET_KEY, options, (err, token) => {
      if (err) {
        console.error("Token signing error:", err);
        reject(err);
      } else {
        resolve(token);
      }
    });
  });
};

const verifyAccessToken = async (req, res, next) => {
  const authorizationHeader = req.headers.authorization;

  if (!authorizationHeader) {
    return res
      .status(401)
      .json({ message: "A token is required for authentication" });
  }

  try {
    const token = authorizationHeader.split(" ")[1];
    const decryptedAccessToken = decryptWithCryptoJs(
      token,
      DECRYPTED_ACCESS_TOKEN_SECRET_KEY
    );
    const [accessToken, userId] = decryptedAccessToken.split("_@!_");

    const decoded = jwt.verify(accessToken, ACCESS_SECRET_KEY);
    req.user = await Users.findById(userId).select("-password");
    req.loggedInUser = userId;
    next();
  } catch (error) {
    res
      .status(401)
      .json({ message: `Token expired or invalid: ${error.message}` });
  }
};

const signEmailToken = (email, secret) => {
  return new Promise((resolve, reject) => {
    const payload = { email };

    jwt.sign(payload, secret, (err, token) => {
      if (err) {
        console.error("Email token signing error:", err);
        reject(err);
      } else {
        resolve(token);
      }
    });
  });
};

const verifyEmailToken = (token, secret) => {
  return new Promise((resolve, reject) => {
    jwt.verify(token, secret, (err, decoded) => {
      if (err) {
        console.error("Email token verification error:", err);
        resolve(false);
      } else {
        resolve(true);
      }
    });
  });
};

const getSubstringAccessTokenBefore = (searchStr, delimiter) => {
  const index = searchStr.indexOf(delimiter);
  return index !== -1 ? searchStr.substring(0, index) : null;
};

const getSubstringUserIdAfter = (searchStr, delimiter) => {
  const index = searchStr.indexOf(delimiter);
  return index !== -1 ? searchStr.substring(index + delimiter.length) : null;
};

const encryptWithCryptoJs = (text, passphrase) => {
  return CryptoJS.AES.encrypt(text, passphrase).toString();
};

const decryptWithCryptoJs = (ciphertext, passphrase) => {
  const bytes = CryptoJS.AES.decrypt(ciphertext, passphrase);
  return bytes.toString(CryptoJS.enc.Utf8);
};

const verifyUser = (...roles) => {
  return (req, res, next) => {
    if (!roles.includes(req.user.role)) {
      return res
        .status(403)
        .json({ message: "You are not allowed for this resource" });
    }
    next();
  };
};

const encodePassword = (password, salt) => {
  const hash = crypto
    .pbkdf2Sync(password, salt, 10000, 64, "sha256")
    .toString("hex");
  return `${salt}:${hash}`;
};

const decodePassword = (encodedPassword, password) => {
  const [salt, hash] = encodedPassword.split(":");
  const newHash = crypto
    .pbkdf2Sync(password, salt, 10000, 64, "sha256")
    .toString("hex");
  return newHash === hash ? password : null;
};

const generateOTP = (otpLength) => {
  let digits = "0123456789";
  let OTP = "";
  for (let i = 0; i < otpLength; i++) {
    OTP += digits[Math.floor(Math.random() * digits.length)];
  }
  return OTP;
};

const encryptWithCrypto = (text) => {
  const cipher = crypto.createCipheriv("aes-256-cbc", Buffer.from(key), iv);
  let encrypted = cipher.update(text);
  encrypted = Buffer.concat([encrypted, cipher.final()]);
  return { iv: iv.toString("hex"), encryptedData: encrypted.toString("hex") };
};

const decryptWithCrypto = (text) => {
  const iv = Buffer.from(text.iv, "hex");
  const encryptedText = Buffer.from(text.encryptedData, "hex");
  const decipher = crypto.createDecipheriv("aes-256-cbc", Buffer.from(key), iv);
  let decrypted = decipher.update(encryptedText);
  decrypted = Buffer.concat([decrypted, decipher.final()]);
  return decrypted.toString();
};

const encryptPassword = (pwd) => {
  return bcrypt.hash(pwd, 10);
};

const comparePassword = (enteredPassword, storedHash) => {
  return bcrypt.compare(enteredPassword, storedHash);
};

const verifyToken = async (req, res, next) => {
  const authHeader = req.headers["authorization"];
  if (!authHeader) {
    return res
      .status(401)
      .json({ message: "A token is required for authentication" });
  }
  try {
    const token = authHeader.split(" ")[1];
    const userId = req.body.user_id;

    Users.findById(userId, (userError, userResult) => {
      if (userError) {
        res
          .status(500)
          .json({ message: "Something went wrong!", error: userError });
      } else {
        const secret = decrypt(userResult.secret);
        if (token === secret) {
          next();
        } else {
          res.status(401).json({ message: "Failed to verify access token" });
        }
      }
    });
  } catch (error) {
    res.status(500).json({ message: "Token verification error", error });
  }
};

const extractUserIdAfterToken = (req, res) => {
  const authHeader = req.headers["authorization"];
  const token = authHeader.split(" ")[1];
  const decryptedAccessToken = decryptWithCryptoJs(
    token,
    DECRYPTED_ACCESS_TOKEN_SECRET_KEY
  );
  const delimiter = "_@!_";
  return getSubstringUserIdAfter(decryptedAccessToken, delimiter);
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
