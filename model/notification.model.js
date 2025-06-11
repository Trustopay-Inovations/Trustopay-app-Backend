const mongoose = require("mongoose");

const notificationSchema = new mongoose.Schema(
  {
    contract_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Contract",
      required: true,
    },
    user_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: false,
    },

    message: {
      type: String,
      default: "",
    },
    contract_name: {
      type: String,
      default: "",
    },
    time: {
      type: Date,
      default: Date.now,
      get: function (dateValue) {
        if (dateValue instanceof Date) {
          return dateValue.getTime();
        }
        return dateValue;
      },
    },
  },
  {
    timestamps: true,
  }
);
const Notification = mongoose.model("Notification", notificationSchema);

module.exports = { Notification };
