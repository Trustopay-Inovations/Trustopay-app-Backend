const mongoose = require('mongoose');
const { Users } = require('./user.model');

const contractSchema = new mongoose.Schema({
    contract_unique_id: { type: String, required: true },
    trade_type: { type: String },
    services: { type: String },
    project_name: { type: String },
    project_amount: { type: Number },
    project_description: { type: String },
    project_deadline: { type: Date },
    sender: { type: mongoose.Schema.Types.ObjectId, ref: 'Users' }, // Reference to User model (if applicable)
    receiver: { type: mongoose.Schema.Types.ObjectId, ref: 'Users' }, // Reference to User model (if applicable)
    buyer: { type: mongoose.Schema.Types.ObjectId, ref: 'Users' }, // Reference to User model (if applicable)
    seller: { type: mongoose.Schema.Types.ObjectId, ref: 'Users' }, // Reference to User model (if applicable)
    contract_acceptance_status: [
        {
            contract_enum_name: { type: String, enum: ['PENDING', 'ACCEPTED', 'DECLINED'] }, // Use enum for validation
            status: { type: Boolean }
        }
    ],
    project_completed_status: { type: Boolean },
    project_milestone_timeline: {
        invitation_accept_by_user: { type: Boolean },
        payment_made_to_trustopay: { type: Boolean },
        seller_started_working: { type: Boolean },
        seller_delivered_project: { type: Boolean },
        buyer_confirms_delivery: { type: Boolean },
        payment_released: { type: Boolean }
    },
    contract_created: { type: Date },
    new_project_notify: { type: Boolean },
    payments_to_trustopay: [{
        payment_id: { type: String }, // Add payment_id field
        payment_done_status: { type: Boolean } // Add payment_done_status field
    }],
    payout_request: { type: Boolean },
    milestone_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Milestone' } // Reference to Milestone model
}, { timestamps: true }); // Adds createdAt and updatedAt fields

const MilestoneContract = mongoose.model('Contract', contractSchema);

module.exports = {MilestoneContract};