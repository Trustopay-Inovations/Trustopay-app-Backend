const mongoose = require("mongoose");

const contract_schema = new mongoose.Schema(
  {
    contract_unique_id: {
      type: String,
      unique: true,
      default: "",
    },
    trade_type: {
      type: String,
      default: "",
    },
    services: {
      type: String,
      default: "",
    },
    project_name: {
      type: String,
      default: "",
    },
    project_amount: {
      type: Number,
      default: 0,
    },
    project_description: {
      type: String,
      default: "",
    },
    project_deadline: {
      type: Date,
      default: Date.now,
      get: (project_deadline) => project_deadline.getTime(),
      set: (project_deadline) => new Date(project_deadline.getTime()),
    },

    sender: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Users",
      default: "",
    },
    receiver: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Users",
      default: "",
    },

    buyer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Users",
      default: "",
    },
    seller: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Users",
      default: "",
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
    contract_created: {
      type: Date,
      default: () => {
        const now = new Date();
        return new Date(now.getTime() + 5.5 * 60 * 60 * 1000); // Add 5.5 hours for IST
      },
      get: (contract_created) => {
        return new Date(
          contract_created.getTime() + 5.5 * 60 * 60 * 1000
        ).getTime();
      },
      set: (contract_created) => {
        return new Date(
          new Date(contract_created).getTime() + 5.5 * 60 * 60 * 1000
        );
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
    document_uploaded: {
      type: Boolean,
      default: false,
    },
    documents: [
      {
        document_key: {
          type: String,
          default: "",
        },
        document_size: {
          type: String,
          default: "",
        },
      },
    ],
    milestone_id: { type: mongoose.Schema.Types.ObjectId, ref: "Milestone" },
    notification_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Notification",
      required: false,
    },
  },
  { versionKey: false }
);

const Contract = mongoose.model("contract", contract_schema);

module.exports = { Contract };
