const SabpaisaResponse = require("../model/sabpaisa_response.model");
const SabpaisaEncryptedResponse = require("../model/sabpaisa_encrypted_response.model");
const { encrypt, decrypt } = require("../utils/sabpaisa_crypto");

function parseKeyValuePair(responseString) {
  const result = {};

  // Split by '&' to get individual key=value pairs
  const pairs = responseString.split("&");

  for (const pair of pairs) {
    const [key, value] = pair.split("=");
    result[key] = value === "null" ? null : value; // handle 'null' string
  }

  return result;
}

const payinWebhookSubpaisa = async (req, res) => {
  try {
    // Save the webhook request body to MongoDB
    await SabpaisaResponse.create({ data: req.body });

    //login to decrypt the reponse
    const encResponse = req.body.encryptedResponse;

    if (!encResponse) {
      throw new Error("No encResponse found in request body");
    }

    const decryptedResponse = decrypt(encResponse);
    // console.log("Decrypted response:", decryptedResponse);

    const parsed = parseKeyValuePair(decryptedResponse);

    await SabpaisaEncryptedResponse.create({ map_data: parsed });

    return res.status(200).json({
      status: 200,
      message: "API_SUCCESSFULL_MESSAGE",
      data: {
        statusCode: "01",
        message: "Data successfully processed",
        // sabpaisaTxnId: req.body.sabpaisaTxnId || null, // Use actual txnId if available
      },
      errors: null,
    });
  } catch (e) {
    console.error("Webhook error:", e);
    return res.status(400).json({
      status: 400,
      errors: e.message,
    });
  }
};

module.exports = {
  payinWebhookSubpaisa,
};
