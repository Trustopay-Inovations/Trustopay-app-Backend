const mongoose = require('mongoose');
const Schema = mongoose.Schema;

const ai_subscription_schema = new Schema({
    user_owned_id: { 
        type: mongoose.Schema.Types.ObjectId,
        ref:'user',
        required: true
    },    
    type: { // free or paid
      type: String,
      required: true,
      enum: ['free', 'paid'],
      default:'free'
    },
    subscription_start_date: {
        type: Date,
        default: Date.now, // The date the user subscribed
      },
    subscription_end_date: {
        type: Date,
        default: null, // For free-tier, this might not be needed, but for paid, it can be a specific end date
    },
    billing_cycle: { // monthly or yearly
      type: String,
      enum: ['monthly', 'yearly']
    },
    next_billing_date: {
      type: Date
    },
    free_tier_usage: {
        status: { // active or inactive
            type: String,
            required: true,
            enum: ['active', 'inactive'],
            default:'active'
          },
        request_limit: {
            type: Number,
            default: 100 // default for free tier
          },
          character_limit: {
            type: Number,
            default: 250 // default for free tier
          },
          requests_made: {
            type: Number,
            default: 0
          },
          character_used: {
            type: Number,
            default: 0
          },
          monthly_reset_date: {
            type: Date,
            default: Date.now, // This should be checked to reset usage monthly
          },
      
    },
    paid_tier_usage:{
        status: { // active or inactive
            type: String,
            required: true,
            enum: ['active', 'inactive'],
            default:'inactive'
          },
        request_limit: {
            type: Number,
            default: 0 // default for free tier
          },
          character_limit: {
            type: Number,
            default: 0 // default for free tier
          },
          requests_made: {
            type: Number,
            default: 0
          },
          character_used: {
            type: Number,
            default: 0
          },
          monthly_reset_date: {
            type: Date,
            default: Date.now, // This should be checked to reset usage monthly
          },
      
    }
  });

const AI_Subscription = mongoose.model('AI_Subscription', ai_subscription_schema);

module.exports = { AI_Subscription };