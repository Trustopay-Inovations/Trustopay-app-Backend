const { Listings } = require("../model/listing.model");
const { extractUserIdAfterToken } = require("../middleware/config");

const createListing = async (req, res) => {
  try {
    const {
      listing_name,
      listing_description,
      listing_date,
      listing_quantity,
      listing_image_url,
      listing_poster_image_url,
      listing_category,
      listing_sub_category,
      pricing_plan_number,
      pricing_plans,
      seller_details,
      projects,
      project_type,
    } = req.body;

    // validation function
    const validateFields = (fields) => {
      for (const field of fields) {
        const {
          name,
          value,
          required,
          type,
          array,
          max,
          min,
          enumValues,
          custom,
        } = field;

        if (
          required &&
          (value === undefined || value === null || value === "")
        ) {
          return `${name} is required`;
        }

        if (type && value !== undefined && typeof value !== type) {
          return `${name} must be a ${type}`;
        }

        if (array && value !== undefined) {
          if (!Array.isArray(value)) return `${name} must be an array`;
          if (min && value.length < min)
            return `${name} must have at least ${min} items`;
          if (max && value.length > max)
            return `${name} can have at most ${max} items`;
        }

        if (enumValues && value && !enumValues.includes(value)) {
          return `${name} must be one of: ${enumValues.join(", ")}`;
        }

        if (custom === "date" && value && isNaN(Date.parse(value))) {
          return `${name} must be a valid date`;
        }
      }

      return null;
    };

    // validate inputs
    const validationError = validateFields([
      {
        name: "listing_name",
        value: listing_name,
        required: true,
        type: "string",
      },
      {
        name: "pricing_plans",
        value: pricing_plans,
        required: true,
        array: true,
        min: 1,
        max: 3,
      },
      {
        name: "seller_details",
        value: seller_details,
        required: true,
        type: "object",
      },
      { name: "projects", value: projects, array: true, max: 6 },
      {
        name: "project_type",
        value: project_type,
        enumValues: ["milestone", "oneShot"],
      },
      {
        name: "listing_description",
        value: listing_description,
        type: "string",
      },
      { name: "listing_date", value: listing_date, custom: "date" },
      { name: "listing_quantity", value: listing_quantity, type: "number" },
      { name: "listing_image_url", value: listing_image_url, array: true },
      {
        name: "listing_poster_image_url",
        value: listing_poster_image_url,
        type: "string",
      },
      { name: "listing_category", value: listing_category, type: "string" },
      {
        name: "listing_sub_category",
        value: listing_sub_category,
        type: "string",
      },
      {
        name: "pricing_plan_number",
        value: pricing_plan_number,
        type: "number",
      },
    ]);

    if (validationError) {
      return res
        .status(400)
        .json({ status: 400, success: false, message: validationError });
    }

    // generate unique id for listing
    const listing_unique_id = `${String.fromCharCode(
      65 + Math.floor(Math.random() * 26)
    )}${Math.floor(10000 + Math.random() * 90000)}`;

    // fetching seller id from the token
    const seller_id = extractUserIdAfterToken(req, res);
    if (!seller_id) {
      return res
        .status(401)
        .json({ error: "Unauthorized: seller ID missing from token." });
    }
    seller_details.seller_id = seller_id;

    // create listing
    const newListing = new Listings({
      listing_unique_id,
      listing_name,
      listing_description: listing_description || "",
      listing_date: listing_date ? new Date(listing_date) : undefined,
      listing_quantity: listing_quantity || 1,
      listing_image_url: listing_image_url || [],
      listing_poster_image_url: listing_poster_image_url || "",
      listing_category: listing_category || "",
      listing_sub_category: listing_sub_category || "",
      pricing_plan_number: pricing_plan_number || pricing_plans.length,
      pricing_plans,
      seller_id,
      seller_details,
      buyer_id: null,
      rating: [
        {
          stars: 0,
          comment: "",
          date: Date.now(),
        },
      ],
      projects: projects || [],
      project_type: project_type || "milestone",
    });

    await newListing.save();

    return res.status(201).json({
      message: "Listing created successfully",
      listing: newListing,
    });
  } catch (error) {
    if (error.name === "ValidationError") {
      return res.status(400).json({ error: error.message });
    }
    return res
      .status(500)
      .json({ error: "Internal server error", details: error.message });
  }
};

module.exports = { createListing };
