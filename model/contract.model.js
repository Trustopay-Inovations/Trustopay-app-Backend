const mongoose = require("mongoose");

const contract_schema = new mongoose.Schema({
  contract_unique_id: {
    type: String,
    unique: true,
    default: "",
  },
  trade_type: {
    type: String,
    enum: ["buying", "selling"],
    default: "",
  },
  services: {
    type: String,
    default: "",
    trim: true,
    minlength: 3,
    maxlength: 100,
  },
  project_name: {
    type: String,
    default: "",
    trim: true,
    minlength: 3,
    maxlength: 100,
  },
  project_amount: {
    type: Number,
    default: 0,
  },
  project_description: {
    type: String,
    default: "",
    trim: true,
    minlength: 3,
    maxlength: 1000,
  },
  project_deadline: {
    type: Date,
    required: true,
    validate: {
      validator: (value) => value.getTime() >= Date.now(),
      message: "Project deadline must be a future date.",
    },
  },

  contract_sender: {
    type: mongoose.Schema.ObjectId,
    ref: "users",
    required: true,
  },
  contreact_receiver: {
    type: mongoose.Schema.ObjectId,
    ref: "users",
    required: true,
  },

  buyer: {
    type: mongoose.Schema.ObjectId,
    ref: "users",
    required: true,
  },
  seller: {
    type: mongoose.Schema.ObjectId,
    ref: "users",
    required: true,
  },
  contract_acceptance_status: {
    type: Array,
    default: [
      {
        contract_enum_name: "PENDING",
        status: true,
      },
      {
        contract_enum_name: "ACCEPTED",
        status: false,
      },
      {
        contract_enum_name: "DECLINED",
        status: false,
      },
    ],
  },
  project_completed_status: {
    type: Boolean,
    default: false,
  },
  project_milestone_timeline: {
    type: Object,
    default: {
      invitation_accept_by_user: false,
      payment_made_to_trustopay: false,
      seller_started_working: false,
      seller_delivered_project: false,
      buyer_confirms_delivery: false,
      payment_released: false,
    },
  },
  new_project_notify: {
    type: Boolean,
    default: true,
  },
  map_data: {
    type: Object,
    default: {},
  },
  payments_to_trustopay: {
    type: Array,
    default: [],
  },
  payout_request: {
    type: Boolean,
    default: false,
  },
  milestones: [
    {
      milestone_start_date: {
        type: Date,
        required: true,
      },
      milestone_due_date: {
        type: Date,
        required: true,
      },
      milestone_amount: {
        type: Number,
        required: true,
        min: 0,
      },
      title: {
        type: String,
        required: true,
        trim: true,
        minlength: 3,
        maxlength: 100,
      },
      description: {
        type: String,
        required: true,
        trim: true,
        minlength: 3,
        maxlength: 500,
      },
      delevery_confirmed_by_seller: {
        type: Boolean,
        default: false,
      },
      delivery_confirmed_by_buyer: {
        type: Boolean,
        default: false,
      },
      payment_released: {
        type: Boolean,
        default: false,
      },
      payment_released_date: {
        type: Date || null,
        default: null,
      },
      milestone_history: [
        {
          time: {
            type: Date,
            required: true,
          },
          event: {
            type: String,
            required: true,
            trim: true,
            maxlength: 500,
          },
        },
      ],
    },
  ],
});

const Contract = mongoose.model("contract", contract_schema);

module.exports = { Contract };
