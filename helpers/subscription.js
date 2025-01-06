const { Users } = require("../model/user.model");
const { AI_Subscription } = require('../model/ai_subscription.model');

const { Connection, Disconnection } = require("../database/connect");
const URL = process.env.MONGO_CONN;

const addSubscriptionToExistingUser = async (userId, subscriptionType) => {
  try {
    // Validate the subscription type
    if (!['free', 'paid'].includes(subscriptionType)) {
      throw new Error('Invalid subscription type. Must be either "free" or "paid".');
    }
    Connection(URL);
    // const new_subscription = new AI_Subscription({
    //     user_owned_id: new_user_data_save._id, // Link the subscription to the user
    //     type: 'free', // Default subscription type
    //     subscription_start_date: Date.now(),
    //     subscription_end_date: null, // For free-tier, this might not be needed
    //     billing_cycle: 'monthly', // Default billing cycle
    //     next_billing_date: null, // No billing for free tier
    //     free_tier_usage: {
    //       status: 'active',
    //       request_limit: 100, // Default for free tier
    //       character_limit: 1000, // Default for free tier
    //       requests_made: 0,
    //       character_used: 0,
    //       monthly_reset_date: Date.now(), // This should be checked to reset usage monthly
    //     },
    //     paid_tier_usage: {
    //       status: 'inactive',
    //       request_limit: 0, // Default for free tier
    //       character_limit: 0, // Default for free tier
    //       requests_made: 0,
    //       character_used: 0,
    //     }
    //   });
    // Create a new subscription object
    const new_subscription = new AI_Subscription({
      user_owned_id: userId, // Link the subscription to the user
      type: subscriptionType, // Set the subscription type
      subscription_start_date: Date.now(),
      subscription_end_date: null, // For free-tier, this might not be needed
      billing_cycle: subscriptionType === 'paid' ? 'monthly' : null, // Set billing cycle for paid tier
      next_billing_date: subscriptionType === 'paid' ? null : null, // No billing for free tier
      free_tier_usage: {
        status: subscriptionType === 'free' ? 'active' : 'inactive',
        request_limit: 100, // Default for free tier
        character_limit: 1000, // Default for free tier
        requests_made: 0,
        character_used: 0,
        monthly_reset_date: Date.now(), // This should be checked to reset usage monthly
      },
      paid_tier_usage: {
        status: subscriptionType === 'paid' ? 'active' : 'inactive',
        request_limit: subscriptionType === 'paid' ? 1000 : 0, // Set appropriate limits for paid tier
        character_limit: subscriptionType === 'paid' ? 10000 : 0, // Set appropriate limits for paid tier
        requests_made: 0,
        character_used: 0,
      }
    });

    // Save the subscription document
    const new_subscription_id = await new_subscription.save();

    // Update the user document with the new subscription ID
    await Users.findByIdAndUpdate(userId, { $set: { "ai_subscription_id": new_subscription_id._id } });

    return {
      status: 201,
      success: true,
      message: 'Subscription added successfully.',
      subscriptionId: new_subscription_id._id,
    };
  } catch (error) {
    console.error('Error adding subscription:', error);
    return {
      status: 500,
      success: false,
      message: error.message,
    };
  }
};

const addSubscriptionToAllUsers = async (subscriptionType) => {
    try {
        
      Connection(URL);
      // Fetch all users from the Users collection
      const users = await Users.find();
  
      // Iterate over each user and add a subscription
      const results = [];
      for (const user of users) {
        // Check if the user already has an ai_subscription
        if (!user.ai_subscription_id) { // Only add subscription if it doesn't exist
          const result = await addSubscriptionToExistingUser(user._id, subscriptionType);
          results.push(result);
        }
      }
      console.log('Subscriptions added to all users.');
      
      return {
        status: 200,
        success: true,
        message: 'Subscriptions added to all users.',
        results,
      };
    } catch (error) {
      console.error('Error adding subscriptions to all users:', error);
      return {
        status: 500,
        success: false,
        message: error.message,
      };
    }
  };

//   module.exports = {
//     addSubscriptionToExistingUser,
//     addSubscriptionToAllUsers,
//   };
  