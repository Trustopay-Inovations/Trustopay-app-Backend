const mongoose = require("mongoose");

const istOffset = 5.5 * 60 * 60 * 1000; // IST is UTC + 5:30

const contract_payout_approval_schema = new mongoose.Schema(
  {
    contract_unique_id:{
      type:String,
      unique:true,
      default:""
    },
    contract_id:{
      type:String,
      default:""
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
      default: Date.now(),
      get: (project_deadline) => project_deadline.getTime(),
      set: (project_deadline) => new Date(project_deadline),
    },

    sender: {
      type: String,
      default: "",
    },
    receiver: {
      type: String,
      default: "",
    },

    buyer: {
      type: String,
      default: "",
    },
    seller: {
      type: String,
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
      default: Date.now(),
      get: (contract_created) => contract_created.getTime(),
      set: (contract_created) => new Date(contract_created),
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
      default: [
        {
          payment_id: "",
          payment_done_status: false,
        },
      ],
    },
    payout_request:{
      type:Boolean,
      default:false
    },
    payout_id_details:{
      type:Object,
      default:{
        bank_id:"",
        user_id:""
      }
    }
  },
  { versionKey: false }
);

const AdminContractPayoutApproval = mongoose.model(
  "admin_payout_approval",
  contract_payout_approval_schema
);

module.exports = { AdminContractPayoutApproval };
