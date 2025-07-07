const mongoose = require("mongoose");

const milestone_schema = new mongoose.Schema(
  {
    contract_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Contract",
      required: true,
    },
    milestone: {
      type: Array, 
      default: [
        {
          milestone_index: 1,
          title: "", // Default title
          milestone_start_date: null, // Default start date
          milestone_due_date: null, // Default due date
          milestone_amount: 0, // Default amount
          description: "", // Default description
          delivered_by_seller: false, // Default delivery status
          delivery_confirmed_by_buyer: false, // Default confirmation status
          payment_released: false, // Default payment status
          payment_released_date: null, // Default payment release date
          milestone_completed_status: false,
        },
      ],
    },
    documents: {
      type: Array,
      default: [],
    },
  },
  { versionKey: false }
);

const Milestone = mongoose.model("Milestone", milestone_schema);

module.exports = { Milestone };
