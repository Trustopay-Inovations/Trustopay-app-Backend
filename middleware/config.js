const { Connection } = require("../database/connect");
const URL = process.env.MONGO_CONN;
const jwt = require('jsonwebtoken')
const crypto = require('crypto');
const CryptoJS = require('crypto-js');
const bcrypt = require("bcrypt")
const saltRounds = 10
const Mongoose = require('mongoose');
const NodeCache = require("node-cache");
const ACCESS_SECRET_KEY = process.env.ACCESS_SECRET_KEY;
const DECRYPTED_ACCESS_TOKEN_SECRET_KEY = process.env.DECRYPTED_ACCESS_TOKEN_SECRET_KEY;
const { Users } = require("../model/user.model");

// =================================================================
// CONFIGURATION & SETUP
// =================================================================

// Performance optimizations - Cache setup
const userCache = new NodeCache({ stdTTL: 300 }); // 5 minutes cache
const tokenCache = new NodeCache({ stdTTL: 1800 }); // 30 minutes cache
const decryptionCache = new NodeCache({ stdTTL: 3600 }); // 1 hour cache
let isConnected = false;

// Use environment variables for consistent keys
const key = process.env.CRYPTO_KEY ? Buffer.from(process.env.CRYPTO_KEY, 'hex') : crypto.randomBytes(32);
const iv = process.env.CRYPTO_IV ? Buffer.from(process.env.CRYPTO_IV, 'hex') : crypto.randomBytes(16);

// Convert to Set for O(1) lookup
const whitelist = new Set([
  '13.232.19.60',
  '15.206.98.227',  
  '43.204.44.231',
  '52.223.61.3',
  '35.71.164.88'
]);

// =================================================================
// CUSTOM ERROR CLASS
// =================================================================

class CustomError extends Error {
  constructor(message, statusCode) {
    super(message);
    this.statusCode = statusCode;
    this.status = `${statusCode}`.startsWith('4') ? 'fail' : 'error';
    this.isOperational = true;
    Error.captureStackTrace(this, this.constructor);
  }
}

// =================================================================
// DATABASE CONNECTION UTILITIES
// =================================================================

// Ensure database connection (cached)
const ensureConnection = async () => {
  if (!isConnected) {
    await Connection(URL);
    isConnected = true;
  }
};

// =================================================================
// TOKEN MANAGEMENT FUNCTIONS
// =================================================================

// Main JWT token signing function
const signToken = async (role, id, email) => {
  try {
    const payload = {
      role,
      user_id: id,
      email,
    };

    const options = {
      expiresIn: '30d',
      audience: ''
    };

    return jwt.sign(payload, ACCESS_SECRET_KEY, options);
  } catch (error) {
    console.error('Token signing error:', error);
    throw error;
  }
};

// Helper functions for token processing
function getSubstringAccessTokenBefore(searchStr, delimiter) {
  const index = searchStr.indexOf(delimiter);
  if (index === -1) {
    return null; // Delimiter not found
  }
  return searchStr.substring(0, index);
}

const getSubstringUserIdAfter = (searchStr, delimiter) => {
  const index = searchStr.indexOf(delimiter);
  if (index === -1) {
    return null;
  }
  return searchStr.substring(index + delimiter.length);
};

const extractUserIdAfterToken = (req, res) => {
  const authHeader = req.headers['authorization'];
  const bearerToken = authHeader.split(' ');
  const token = bearerToken[1];

  const decrypted_access_token = decryptWithCryptoJs(token, DECRYPTED_ACCESS_TOKEN_SECRET_KEY);
  const delimiter = "_@!_";
  const result_id = getSubstringUserIdAfter(decrypted_access_token, delimiter);
  return result_id;
};

// =================================================================
// MAIN AUTHENTICATION MIDDLEWARE
// =================================================================

const verifyAccessToken = async (req, res, next) => {
  const authHeader = req.headers['authorization'];
  
  if (!authHeader) {
    return res.status(401).send({
      status: 401,
      success: false,
      message: 'A token is required for authentication'
    });
  }

  try {
    const bearerToken = authHeader.split(' ');
    const token = bearerToken[1];
    
    if (!token) {
      return res.status(401).send({
        status: 401,
        success: false,
        message: 'Invalid token format'
      });
    }

    // Token length validation for security
    if (token.length < 10 || token.length > 2048) {
      return res.status(401).send({
        status: 401,
        success: false,
        message: 'Invalid token length'
      });
    }

    // Level 1: Check complete token cache
    const tokenCacheKey = `verified_${token}`;
    let cachedResult = tokenCache.get(tokenCacheKey);
    
    if (cachedResult) {
      // Cache timestamp validation
      const now = Date.now();
      if (cachedResult.cachedAt && (now - cachedResult.cachedAt) > 1800000) { // 30 minutes
        tokenCache.del(tokenCacheKey);
      } else {
        req.dec_token = cachedResult.dec_token;
        req.user = cachedResult.user;
        return next();
      }
    }

    // Level 2: Check decryption cache
    const decryptCacheKey = `decrypt_${token}`;
    let decryptedData = decryptionCache.get(decryptCacheKey);
    
    if (!decryptedData) {
      try {
        const decrypted_access_token = decryptWithCryptoJs(token, DECRYPTED_ACCESS_TOKEN_SECRET_KEY);
        
        // Validate decrypted token format
        if (!decrypted_access_token || typeof decrypted_access_token !== 'string') {
          return res.status(401).send({
            status: 401,
            success: false,
            message: 'Token decryption failed'
          });
        }

        const delimiter = "_@!_";
        
        const dec_token = getSubstringAccessTokenBefore(decrypted_access_token, delimiter);
        const result_id = getSubstringUserIdAfter(decrypted_access_token, delimiter);
        
        // Validate extracted data
        if (!dec_token || !result_id) {
          return res.status(401).send({
            status: 401,
            success: false,
            message: 'Invalid token structure'
          });
        }

        // Validate result_id format (MongoDB ObjectId)
        if (!result_id.match(/^[0-9a-fA-F]{24}$/)) {
          return res.status(401).send({
            status: 401,
            success: false,
            message: 'Invalid user ID format'
          });
        }
        
        decryptedData = { dec_token, result_id };
        decryptionCache.set(decryptCacheKey, decryptedData);
      } catch (decryptError) {
        console.error("Token decryption error:", decryptError.message);
        return res.status(401).send({
          status: 401,
          success: false,
          message: 'Invalid token'
        });
      }
    }

    const { dec_token, result_id } = decryptedData;

    if (!result_id) {
      return res.status(401).send({
        status: 401,
        success: false,
        message: 'Invalid token structure'
      });
    }

    // Level 3: Check user cache
    const userCacheKey = `user_${result_id}`;
    let user = userCache.get(userCacheKey);
    
    if (!user) {
      try {
        await ensureConnection();
        user = await Users.findById(result_id).select("-password -secret -__v");
        
        if (user) {
          // User status validation
          if (user.status === 'inactive' || user.status === 'banned') {
            return res.status(401).send({
              status: 401,
              success: false,
              message: 'Account is inactive'
            });
          }
          
          userCache.set(userCacheKey, user);
        }
      } catch (dbError) {
        console.error("Database error during user lookup:", dbError.message);
        return res.status(500).send({
          status: 500,
          success: false,
          message: 'Internal server error'
        });
      }
    }
    
    if (!user) {
      return res.status(401).send({
        status: 401,
        success: false,
        message: 'User not found'
      });
    }

    // Cache the complete verification result with timestamp
    tokenCache.set(tokenCacheKey, {
      dec_token,
      user,
      result_id,
      cachedAt: Date.now()
    });

    req.dec_token = dec_token;
    req.user = user;
    return next();

  } catch (err) {
    console.error("Error in verifying access-token:", err.message);
    
    // Don't expose internal error details
    return res.status(401).send({
      status: 401,
      success: false,
      message: 'Authentication failed'
    });
  }
};

// =================================================================
// AUTHORIZATION MIDDLEWARE
// =================================================================

const verifyUser = async (...roles) => {
  return (req, res, next) => {
    console.log('roles->', roles);
    if (!roles.includes(req.user.role)) {
      return next(new CustomError("You are not allowed for this resource", 403))
    }
    return next()
  }
};

// =================================================================
// IP SECURITY MIDDLEWARE
// =================================================================

const iplocking = async (req, res, next) => {
  try {
    // Get client IP from various possible headers
    const clientIp = 
    req.headers['x-forwarded-for']?.split(',')[0].trim() ||
    req.headers['x-real-ip'] ||
    req.connection.remoteAddress ||
    req.socket.remoteAddress;
    
    // Normalize IP address (handle IPv6 formats) 
    const normalizedIp = clientIp?.replace(/^::ffff:/, '');
    
    if (!normalizedIp) {
      return res.status(400).json({
        status: 'error',
        message: 'Could not determine client IP'
      });
    }

    console.log('iplocking middleware called from ip:', normalizedIp);
    
    // O(1) lookup instead of O(n)
    if (whitelist.has(normalizedIp)) {
      // Log successful access
      // add into mongodb this ip as neocred ip
      await ensureConnection();
      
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

// =================================================================
// CRYPTOGRAPHY FUNCTIONS
// =================================================================

// CryptoJS encryption/decryption
function encryptWithCryptoJs(text, passphrase) {
  return CryptoJS.AES.encrypt(text, passphrase).toString();
}

function decryptWithCryptoJs(ciphertext, passphrase) {
  let bytes = CryptoJS.AES.decrypt(ciphertext, passphrase);
  return bytes.toString(CryptoJS.enc.Utf8);
}

// Native crypto encryption/decryption
const encryptWithCrypto = async (text) => {
  let cipher = crypto.createCipheriv('aes-256-cbc', Buffer.from(key), iv);
  let encrypted = cipher.update(text);
  encrypted = Buffer.concat([encrypted, cipher.final()]);
  return { iv: iv.toString('hex'), encryptedData: encrypted.toString('hex') };
};

const decryptWithCrypto = async (text) => {
  let iv = Buffer.from(text.iv, 'hex');
  let encryptedText = Buffer.from(text.encryptedData, 'hex');
  let decipher = crypto.createDecipheriv('aes-256-cbc', Buffer.from(key), iv);
  let decrypted = decipher.update(encryptedText);
  decrypted = Buffer.concat([decrypted, decipher.final()]);
  return decrypted.toString();
};

// =================================================================
// PASSWORD MANAGEMENT FUNCTIONS
// =================================================================

// bcrypt password functions
const encryptPassword = async (pwd) => {
  try {
    const hash = await bcrypt.hash(pwd, saltRounds);
    return hash;
  } catch (err) {
    console.error('Password hashing error:', err);
    throw err;
  }
};

const comparePassword = async (enteredPassword, storedHash) => {
  try {
    const result = await bcrypt.compare(enteredPassword, storedHash);
    return result;
  } catch (err) {
    console.error('Password comparison error:', err);
    return false;
  }
};

// PBKDF2 password functions
const encodePassword = async (password, salt) => {
  const hash = crypto.pbkdf2Sync(password, salt, 10000, 64, 'sha256');
  return `${salt}:${hash.toString('hex')}`;
};

const decodePassword = async (encodedPassword, password) => {
  const [salt, hash] = encodedPassword.split(':');
  const newHash = crypto.pbkdf2Sync(password, salt, 10000, 64, 'sha256');
  
  if (newHash.toString('hex') === hash) {
    return true;
  } else {
    return false;
  }
};

// =================================================================
// UTILITY FUNCTIONS
// =================================================================

const generateOTP = async (otpLength) => {
  let digits = '0123456789';
  let OTP = '';
  for (let i = 0; i < otpLength; i++) {
    OTP += digits[Math.floor(Math.random() * digits.length)];
  }
  return OTP;
};

// =================================================================
// CACHE MANAGEMENT FUNCTIONS
// =================================================================

const invalidateUserCache = (userId) => {
  const userCacheKey = `user_${userId}`;
  userCache.del(userCacheKey);
  
  // Also invalidate related token caches
  const tokenKeys = tokenCache.keys();
  tokenKeys.forEach(key => {
    const cached = tokenCache.get(key);
    if (cached && cached.result_id === userId) {
      tokenCache.del(key);
    }
  });
  
  console.log(`Cache invalidated for user: ${userId}`);
};

const invalidateTokenCache = (token) => {
  const tokenCacheKey = `verified_${token}`;
  const decryptCacheKey = `decrypt_${token}`;
  
  tokenCache.del(tokenCacheKey);
  decryptionCache.del(decryptCacheKey);
  
  console.log('Token cache invalidated');
};

const getCacheStats = () => {
  return {
    userCache: {
      keys: userCache.keys().length,
      stats: userCache.getStats()
    },
    tokenCache: {
      keys: tokenCache.keys().length,
      stats: tokenCache.getStats()
    },
    decryptionCache: {
      keys: decryptionCache.keys().length,
      stats: decryptionCache.getStats()
    }
  };
};

const clearAllCaches = () => {
  userCache.flushAll();
  tokenCache.flushAll();
  decryptionCache.flushAll();
  console.log('All caches cleared');
};

// =================================================================
// MODULE EXPORTS
// =================================================================

module.exports = {
  // Main authentication functions
  verifyAccessToken,
  signToken,
  verifyUser,
  
  // Security middleware
  iplocking,
  
  // Cryptography functions
  encryptWithCrypto,
  decryptWithCrypto,
  encryptWithCryptoJs,
  decryptWithCryptoJs,
  
  // Password management
  encryptPassword,
  comparePassword,
  encodePassword,
  decodePassword,
  
  // Token utilities
  getSubstringAccessTokenBefore,
  getSubstringUserIdAfter,
  extractUserIdAfterToken,
  
  // Utility functions
  generateOTP,
  
  // Cache management
  invalidateUserCache,
  invalidateTokenCache,
  getCacheStats,
  clearAllCaches,
  
  // Error handling
  CustomError
};