const mongoose = require('mongoose');
const Schema = mongoose.Schema;

const user_schema = new Schema({
    email: {
        type: String,
        required: [true, 'Is Required']
    },
    phone:{
        type:String,
        required:[true,'Is Required']
    },
    username: {
        type: String,
        default: ''
    },
    password: {
        type: String,
        default: '',
    },
    identity:{
        type:Object,
        default:{
            has_aadharcard_added:false,
            had_pancard_added:false
        }
    },
 
    user_id: {
        type: String, //5-6 character long alphanumeric and unique
        default: ''
    },
   
    otp: {
        type: String,
        default:''
    },
    otp_expiration:{
        type:Date,
        default:Date.now,
        get:(otp_expiration)=>otp_expiration.getTime(),
        set:(otp_expiration)=> new Date(otp_expiration)
    },
    access_token: {
        type: String,
        default: '',
    },
    role: {
        type: String,
        default: 'personal'
    },
    friends: {
        type: Array,
        default: [{
            user_id: '', //5-6 character long alphanumeric 
            username: ''
        }]
    },
    user_progress_id: {
        type: String,
        default: '',
    },
    user_contracts:{
        type:Array,
        default:[],
    },
    currency: {
        type: Object,
        default: {
            rupees: 0,
            dollar: 0,
        }
    },
    verified: {
        type: Boolean,
        default: false
    },
    img_url: {
        type: String,
        default: ''
    },
    owned_avatars: {
        type: Array,
        default:[]
    },
    orders: {
        type: Array,
        default:[]
    },
    reset_password_bool:{
        type:Boolean,
        default:false
    },
    isBanned:{
        type:Boolean,
        default:false
    },
    user_confidential_data:{
        type:Object,
        default:{
            aadhar_card:"",
            pancard:"",
            bank_data:{
                type:Array,
                default:[
                    {   
                        bank_unique_id:{
                            type:String,
                            unique:true,
                            default:""
                        },
                        bank_account_number:{
                            type:String,
                            unique:true,
                            default:""
                        },
                        bank_ifsc:{
                            type:String,
                            unique:true,
                            default:""

                        }
                    }
                ]
            }
        }
    },
    kyc_verified:{
        type:Boolean,
        default:false
    },

}, { versionKey: false });

const Users = mongoose.model('user',user_schema);

module.exports= {Users};