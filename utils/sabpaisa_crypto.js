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

// app.listen(3000, () => {
//   console.log("Application started and Listening on port 3000");
// });

// app.use(express.static(__dirname));

// app.post("/initPgReq", (req, res) => {
//   const payerName = req.body.payerName || "Name";
//   const payerEmail = req.body.payerEmail || "test@email.in";
//   const payerMobile = req.body.payerMobile || "1234567890";
//   const clientTxnId = randomStr(20, "12345abcde");
//   const amount = req.body.amount || 20;
//   const clientCode = req.body.clientCode || "ANKI94";
//   const transUserName = req.body.transUserName || "ankit@trustopay.com";
//   const transUserPassword = req.body.transUserPassword || "ANKI94_SP21704";
//   const callbackUrl = req.body.callbackUrl || "http://localhost:3000/getPgRes";
//   const channelId = req.body.channelId || "W";
//   const spURL =
//     req.body.spURL || "https://securepay.sabpaisa.in/SabPaisa/sabPaisaInit?v=1";

//   const mcc = "5666";
//   const now = new Date();
//   const pad = (n) => (n < 10 ? "0" + n : n);
//   const transDate =
//     now.getFullYear() +
//     "-" +
//     pad(now.getMonth() + 1) +
//     "-" +
//     pad(now.getDate()) +
//     " " +
//     pad(now.getHours()) +
//     ":" +
//     pad(now.getMinutes()) +
//     ":" +
//     pad(now.getSeconds());

//   const stringForRequest =
//     "payerName=" +
//     payerName +
//     "&payerEmail=" +
//     payerEmail +
//     "&payerMobile=" +
//     payerMobile +
//     "&clientTxnId=" +
//     clientTxnId +
//     "&amount=" +
//     amount +
//     "&clientCode=" +
//     clientCode +
//     "&transUserName=" +
//     transUserName +
//     "&transUserPassword=" +
//     transUserPassword +
//     "&callbackUrl=" +
//     callbackUrl +
//     "&channelId=" +
//     channelId +
//     "&mcc=" +
//     mcc +
//     "&transDate=" +
//     transDate;

//   console.log("stringForRequest :: " + stringForRequest);

//   let encryptedStringForRequest;
//   try {
//     encryptedStringForRequest = encrypt(stringForRequest);
//   } catch (err) {
//     console.error("Encryption failed:", err);
//     return res.status(500).send("Encryption error");
//   }

//   console.log("encryptedStringForRequest :: " + encryptedStringForRequest);

//   const responseData = {
//     spURL: spURL,
//     encData: encryptedStringForRequest,
//     clientCode: clientCode,
//     clientTxnId: clientTxnId,
//   };

//   res.json(responseData);
// });

// app.post("/getPgRes", (req, res) => {
//   try {
//     console.log("Request body:", req.body);
//     const encResponse = req.body.encResponse;

//     if (!encResponse) {
//       throw new Error("No encResponse found in request body");
//     }

//     const decryptedResponse = decrypt(encResponse);
//     console.log("Decrypted response:", decryptedResponse);

//     res.json({
//       success: true,
//       decryptedResponse: decryptedResponse,
//     });
//   } catch (err) {
//     console.error("Decryption or parsing failed:", err);
//     res.status(500).json({
//       success: false,
//       error: err.message,
//     });
//   }
// });
