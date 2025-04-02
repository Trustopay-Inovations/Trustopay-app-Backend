const { Connection, Disconnection } = require("../database/connect");
const { FormModel } = require("../model/form.model");
const URL = process.env.MONGO_CONN;

const createForm = async (req, res) => {
  
  console.log("Creating Form");
  const {
    } = req.body;
    try {
      Connection(URL);
      const new_form = new FormModel(req.body,{});
      await new_form.save();
      res
        .status(201)
        .json({
          status: 201,
          success: true,
          message: "Form created successfully",
        });
    } catch (err) {
      console.log(err);
      res.status(400).json({
        status: 400,
        success: false,
        error: `${err.message}`,
      });
    }
  };

  const getForm = async (req, res) => {
    console.log("Fetching Forms");
    const service_name = req.params.service_name;
    try {
        Connection(URL);
        const get_form = await FormModel.findOne({project_domain:service_name})
      res.status(200).json({
        status: 200,
        success: true,
        message: "form field fetched successfully",
        data: get_form,
      });
    } catch (err) {
      console.log(err);
      res.status(200).json({
        status: 200,
        success: false,
        error: `${err.message}`,
      });
    }
  };

  module.exports = {
    createForm,
    getForm
  }