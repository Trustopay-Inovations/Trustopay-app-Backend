const payinWebhookSubpaisa = async (req, res) => {
  try {
    console.log("payment webhook request data", JSON.stringify(req.body));
    // TODO: Process req.body as needed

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
