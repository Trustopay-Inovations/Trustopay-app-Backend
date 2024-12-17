const jwt = require("jsonwebtoken");
const CryptoJS = require("crypto-js");
const { apiResponse } = require("../utils/ApiResponse");
const DECRYPTED_ACCESS_TOKEN_SECRET_KEY =
  process.env.DECRYPTED_ACCESS_TOKEN_SECRET_KEY;

function decryptWithCryptoJs(ciphertext, passphrase) {
  // console.log("ciphtertext and passphrase-->",ciphertext,passphrase);

  let bytes = CryptoJS.AES.decrypt(ciphertext, passphrase);
  // let bytes_extracted=bytes.toString(CryptoJS.enc.Utf8)
  // console.log("decrypt in cryptjs-->",bytes_extracted);

  return bytes.toString(CryptoJS.enc.Utf8);
}
function getSubstringBefore(searchStr, delimiter) {
  // Find the index of the delimiter
  const index = searchStr.indexOf(delimiter);

  // Check if the delimiter is found in the string
  if (index === -1) {
    return null; // Delimiter not found
  }

  // Return the substring before the delimiter
  return searchStr.substring(0, index);
}
function customRole(...roles) {
  return (req, res, next) => {
    const authHeader = req.headers["authorization"];
    if (!authHeader) {
      return res.success(401, null, "A token is required for authentication");
    }
    const bearerToken = authHeader.split(" ");
    const token = bearerToken[1];
    const decypted_access_token = decryptWithCryptoJs(
      token,
      DECRYPTED_ACCESS_TOKEN_SECRET_KEY
    );
    const delimiter = "_@!_";
    const result_token = getSubstringBefore(decypted_access_token, delimiter);

    const decoded = jwt.verify(result_token, process.env.ACCESS_SECRET_KEY);
    console.log("decoded->", decoded);

    console.log("here is the custo rle", roles);
    if (!roles.includes(decoded.role)) {
      return res.error(403, null, "access not granted for this resource :(");
    }
    next();
  };
}
module.exports = {
  customRole,
};
