const mongoose = require("mongoose");

// pricing plan schema
const pricingplan_schema = new mongoose.Schema(
  {
    pricing_plan_title: {
      type: String,
      required: true,
    },
    pricing_plan_description: {
      type: String,
      default: "",
    },
    pricing_plan_price: {
      type: Number,
      required: true,
    },
    pricing_plan_delivery_time: {
      type: Number,
      required: true,
    },
    pricing_plan_revisions: {
      type: Number,
      required: true,
    },
    pricing_plan_includes: {
      type: [String],
      default: [],
    },
  },
  { _id: false }
);

// seller schema schema
const sellerdetails_schema = new mongoose.Schema(
  {
    seller_name: {
      type: String,
      required: true,
    },
    seller_description: {
      type: String,
      default: "",
    },
    seller_phone: {
      type: String,
      required: true,
    },
    seller_email: {
      type: String,
      required: true,
    },
    seller_id: {
      type: String,
      required: true,
    },
  },
  { _id: false }
);

// project schema
const project_schema = new mongoose.Schema(
  {
    project_name: {
      type: String,
      required: true,
    },
    project_image: {
      type: String,
      required: true,
    },
    project_description: {
      type: String,
      default: "",
    },
    project_link: {
      type: String,
      default: "",
    },
  },
  { _id: false }
);

// listing schema
const listing_schema = new mongoose.Schema(
  {
    listing_unique_id: {
      type: String,
      required: [true, "Is Required"],
    },

    listing_name: {
      type: String,
      required: [true, "Is Required"],
    },

    listing_description: {
      type: String,
      default: "",
    },

    listing_date: {
      type: Date,
      default: Date.now,
      get: (date) => date.getTime(),
      set: (date) => new Date(date),
    },

    listing_quantity: {
      type: Number,
      default: 1,
    },

    listing_image_url: {
      type: Array,
      default: [],
    },

    listing_poster_image_url: {
      type: String,
      default: "",
    },

    listing_category: {
      type: String,
      default: "",
    },

    listing_sub_category: {
      type: String,
      default: "",
    },

    pricing_plan_number: {
      type: Number,
      default: 1,
      min: [1, "Minimum pricing price is 1"],
      max: [3, "Maximum pricing price is 3"],
    },

    pricing_plans: {
      type: [pricingplan_schema],
      default: [],
      validate: {
        validator: function (arr) {
          return arr.length >= 1 && arr.length <= 3;
        },
        message: "You must provide between 1 and 3 pricing plans.",
      },
    },

    seller_id: {
      type: mongoose.Schema.Types.ObjectId,
      required: [true, "Is Required"],
    },

    seller_details: {
      type: sellerdetails_schema,
      required: true,
    },

    buyer_id: {
      type: mongoose.Schema.Types.ObjectId,
      default: null,
    },

    rating: {
      type: Array,
      default: [
        {
          stars: 0,
          comment: "",
          date: Date.now(),
        },
      ],
    },

    projects: {
      type: [project_schema],
      default: [],
      validate: {
        validator: function (arr) {
          return arr.length <= 6;
        },
        message: "You can add a maximum of 6 projects.",
      },
    },

    project_type: {
      type: String,
      enum: ["milestone", "oneShot"],
      default: "milestone",
    },
  },
  { versionKey: false }
);

const Listings = mongoose.model("listing", listing_schema);

module.exports = { Listings };
