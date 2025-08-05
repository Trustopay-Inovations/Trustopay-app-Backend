const express = require("express");
const app = express();
const bodyParser = require("body-parser");

app.use(bodyParser.urlencoded({ extended: true }));
app.use(bodyParser.json());

const crypto = require("crypto");

const AES_KEY_BASE64 = "gBEW0K2ZR0v+NOAqFp7FwpqoUFiiorI8veVcImZLcUs=";
const HMAC_KEY_BASE64 =
  "W0A8C8yt6v3Z5zTrUFvUcmMMEP+speV3OW4tZ1Ko4g8EnbiQHHbbayRItU5QAPsr";

const IV_SIZE = 12;
const TAG_SIZE = 16;
const HMAC_SIZE = 48;

// Convert hex string to Buffer
function hexToBuffer(hex) {
  return Buffer.from(hex, "hex");
}

// Convert Buffer to uppercase hex string
function bufferToHex(buffer) {
  return buffer.toString("hex").toUpperCase();
}

// Encrypt plaintext string -> HEX string (HMAC || IV || ciphertext || tag)
function encrypt(plaintext) {
  const aesKey = Buffer.from(AES_KEY_BASE64, "base64");
  const hmacKey = Buffer.from(HMAC_KEY_BASE64, "base64");

  const iv = crypto.randomBytes(IV_SIZE);

  const cipher = crypto.createCipheriv("aes-256-gcm", aesKey, iv, {
    authTagLength: TAG_SIZE,
  });
  let encrypted = cipher.update(Buffer.from(plaintext, "utf8"));
  encrypted = Buffer.concat([encrypted, cipher.final()]);

  const tag = cipher.getAuthTag();

  const encryptedMessage = Buffer.concat([iv, encrypted, tag]);

  const hmac = crypto
    .createHmac("sha384", hmacKey)
    .update(encryptedMessage)
    .digest();

  const finalMessage = Buffer.concat([hmac, encryptedMessage]);

  return bufferToHex(finalMessage);
}

// Decrypt HEX string -> plaintext string
function decrypt(hexCiphertext) {
  const aesKey = Buffer.from(AES_KEY_BASE64, "base64");
  const hmacKey = Buffer.from(HMAC_KEY_BASE64, "base64");

  const fullMessage = hexToBuffer(hexCiphertext);

  if (fullMessage.length < HMAC_SIZE + IV_SIZE + TAG_SIZE) {
    throw new Error("Invalid ciphertext length");
  }

  const hmacReceived = fullMessage.slice(0, HMAC_SIZE);
  const encryptedData = fullMessage.slice(HMAC_SIZE);

  const hmacComputed = crypto
    .createHmac("sha384", hmacKey)
    .update(encryptedData)
    .digest();

  if (!crypto.timingSafeEqual(hmacReceived, hmacComputed)) {
    throw new Error("HMAC validation failed - data may be tampered");
  }

  const iv = encryptedData.slice(0, IV_SIZE);
  const tag = encryptedData.slice(encryptedData.length - TAG_SIZE);
  const ciphertext = encryptedData.slice(
    IV_SIZE,
    encryptedData.length - TAG_SIZE
  );

  const decipher = crypto.createDecipheriv("aes-256-gcm", aesKey, iv, {
    authTagLength: TAG_SIZE,
  });
  decipher.setAuthTag(tag);

  let decrypted = decipher.update(ciphertext);
  decrypted = Buffer.concat([decrypted, decipher.final()]);

  return decrypted.toString("utf8");
}

// Generate random string helper function
function randomStr(len, arr) {
  let ans = "";
  for (let i = 0; i < len; i++) {
    ans += arr[Math.floor(Math.random() * arr.length)];
  }
  return ans;
}

module.exports = { encrypt, decrypt };
