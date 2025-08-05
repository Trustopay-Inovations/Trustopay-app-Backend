const mongoose = require("mongoose");

const sabpaisaEncryptedSchema = new mongoose.Schema({
  map_data: {
    type: Object,
    default: {},
  },
  receivedAt: { type: Date, default: Date.now },
});

module.exports = mongoose.model(
  "SabpaisaEncryptedResponse",
  sabpaisaEncryptedSchema
);
