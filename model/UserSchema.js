const mongoose = require('mongoose');
const Schema = mongoose.Schema;

const user_schema = new Schema({
    email: {
        type: String,
        required: [true, 'Is Required']
    },
    phone:{
        type:Number,
        minLength:8,
        maxLength:10,
        required:[true, 'Is Required']
    },
    username: {
        type: String,
        default: '',
        minlength:3,
        unique: [true, "Username already in use. Pick a different username"]
    },
    password: {
        type: String,
        default: '',
    },
    user_id: {
        type: String, //5-6 character long alphanumeric and unique
        default: ''
    },

    otp: {
        type: String,
        default:''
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

}, { versionKey: false });

const Users = mongoose.model('user',user_schema);

module.exports= {Users};