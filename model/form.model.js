const mongoose = require('mongoose');

const formSchema =new mongoose.Schema({
project_domain:{
    type:String,
    default:''
},
form_fields:{
    type:Array,
    default:[]
}
},{versionKey:false});
const FormModel = mongoose.model('form-model',formSchema);

module.exports = {
    FormModel
}