const mongoose = require("mongoose");
const Schema = mongoose.Schema;

const user_schema = new Schema(
  {
    email: {
      type: String,
      required: [true, "Is Required"],
    },
    phone: {
      type: String,
      required: [true, "Is Required"],
    },
    username: {
      type: String,
      default: "",
    },
    password: {
      type: String,
      default: "",
    },
    identity: {
      type: Object,
      default: {
        //***make it false for kyc verification, temporary it is false****
        has_aadharcard_added: true,
        has_pancard_added: true,
      },
    },

    user_id: {
      type: String, //5-6 character long alphanumeric and unique
      default: "",
    },

    otp: {
      type: String,
      default: "",
    },
    otp_expiration: {
      type: Date,
      default: Date.now,
      get: (otp_expiration) => otp_expiration.getTime(),
      set: (otp_expiration) => new Date(otp_expiration),
    },
    last_otp_request: {
      type:Date,
      default:Date.now,
      get: (last_otp_request) => last_otp_request.getTime(),
      set: (last_otp_request) => new Date(last_otp_request),
    },
    access_token: {
      type: String,
      default: "",
    },
    role: {
      type: String,
      default: "personal",
    },
    friends: {
      type: Array,
      default: [
        {
          user_id: "", //5-6 character long alphanumeric
          username: "",
        },
      ],
    },
    user_progress_id: {
      type: String,
      default: "",
    },
    user_contracts: {
      type: Array,
      default: [],
    },
    currency: {
      type: Object,
      default: {
        rupees: 0,
        dollar: 0,
      },
    },
    verified: {
      type: Boolean,
      default: false,
    },
    img_url: {
      type: String,
      default: "",
    },
    owned_avatars: {
      type: Array,
      default: [],
    },
    orders: {
      type: Array,
      default: [],
    },
    reset_password_bool: {
      type: Boolean,
      default: false,
    },
    isBanned: {
      type: Boolean,
      default: false,
    },
    user_confidential_data: {
      type: Object,
      default: {
        aadhar_card_data: {
          type:Object,
          default:{
                aadhar_number:{
                  type: String,
                },
                aadhar_dob:{
                  type: String,
                },
                aadhar_address:{
                  type: String,
                }
          }
        },
        pan_card_data:{
          type:Object
        },
        bank_data:[],
      },
    },
    
    kyc_verified: {
      type: Object,
      default: {
        //*****make it false for taking the kyc verification, temporary it is true*****
        pan_card_verification:true,
        aadhar_card_verification:true
      },
    },
    kyc_verification_transactions_id:{
      type:Object,
      default:''
    },
    transactions_record:{
      type:Object,
      default:{
        pay_in_transaction_record:[],
        pay_out_transaction_record:[]
        /*
        [{ 
           payment_id:"asasa",
           paid_status:true,
           amt:555,
           metadata:{
            time:24-10-222,
            vpa:"asas@da"
           }
            }] 
        */
      }
    },
    user_created_date:{
      type:Date,
      default: Date.now,
      get: (user_created_date) => user_created_date.getTime(),
      set: (user_created_date) => new Date(user_created_date),
    },
    fcm_token:{
      type:String,
      default:"",
    },
    ai_subscription_id:{
        type: mongoose.Schema.Types.ObjectId,
        ref:'AI_Subscription',
        // required: true
    }
  },
  { versionKey: false }
);

const Users = mongoose.model("user", user_schema);

module.exports = { Users };
