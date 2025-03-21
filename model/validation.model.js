const mongoose = require('mongoose');

const validationSchema = new mongoose.Schema({
    user_id: {
        type: mongoose.Schema.Types.ObjectId,
        required: true
    }
}, {
    timestamps: true,
    strict: false
});

module.exports = mongoose.model('ValidationData', validationSchema);
