const mongoose = require('mongoose');

const notifySchema = new mongoose.Schema({
    user_id: {
        type: mongoose.Schema.Types.ObjectId,
        required: false
    },
    notify: {
        customer_code: String,
        bene_account_no: String,
        bene_account_ifsc: String,
        bene_full_name: String,
        transfer_type: String,
        transfer_unique_no: String,
        reference_id: String,
        transfer_timestamp: String,
        transfer_ccy: String,
        transfer_amt: Number,
        rmtr_account_no: String,
        rmtr_account_ifsc: String,
        rmtr_account_type: String,
        rmtr_full_name: String,
        rmtr_to_bene_note: String,
        attempt_no: String,
        status: String,
        creditAccountNumber: String,
        credited_At: String
    }
}, {
    timestamps: true,
    strict: false
});

module.exports = mongoose.model('NotifyData', notifySchema);
