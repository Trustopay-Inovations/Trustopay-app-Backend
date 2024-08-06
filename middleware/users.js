const jwt = require('jsonwebtoken')
const CryptoJS = require('crypto-js');
const DECRYPTED_ACCESS_TOKEN_SECRET_KEY = process.env.DECRYPTED_ACCESS_TOKEN_SECRET_KEY;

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
        // console.log(roles)
        const authHeader = req.headers['authorization']

        const bearerToken = authHeader.split(' ')

        const token = bearerToken[1]
        // console.log("token in custom role function",token);
      
        const decypted_access_token = decryptWithCryptoJs(token,DECRYPTED_ACCESS_TOKEN_SECRET_KEY);
        const delimiter = "_@!_";
        const result_token = getSubstringBefore(decypted_access_token, delimiter);
 
        const decoded = jwt.verify(result_token, process.env.ACCESS_SECRET_KEY)
        console.log('decoded->', decoded)

        if (!roles.includes(decoded.role)) {
            return res.status(403).json({
                status: 403,
                success:false,
                message: 'You are not allowed to use this resourceful api OR access granted :('
              });
        }
        next()
    }
}
module.exports = {
    
    customRole,
}