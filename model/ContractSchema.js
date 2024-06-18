const mongoose = require('mongoose');

const contract_schema = new mongoose.Schema({
 trade_type:{
    type:String,
    default:''
 },
 services:{
    type:String,
    default:''
 },
 project_name:{
    type:String,
    default:''
 },
 project_amount:{
    type:Number,
    default:0,
 },
 project_deadline:{
    type:Date,
    default:Date.now(),
    get:(deadline)=>deadline.getTime(),
    set:(deadline)=> new Date(deadline)
 },
 sender:{
   type:String,
   default:''
 },
 receiver:{
   type:String,
   default:''
 },
 project_status:{
   type:Boolean,
   default:false
 },
 contract_created:{
   type:Date,
   default:Date.now,
   get:(contract_created) => contract_created.getTime(),
   set:(contract_created) => new Date(contract_created)
 }
},{versionKey:false})

const Contract = mongoose.model('contract',contract_schema);

module.exports = {Contract}