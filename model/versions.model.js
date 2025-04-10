const mongoose = require('mongoose');

const versionSchema = new mongoose.Schema({
    id: {
            type: mongoose.Schema.Types.ObjectId,
            required: false
    },
    whitelisted_builds: {
      type: [String],
      required: true,
      default: []
    }
});

const Version = mongoose.model('Version', versionSchema);
module.exports = { Version };