const { Connection, Disconnection } = require("../database/connect");
const URL = process.env.MONGO_CONN;
const { Users } = require("../model/user.model");
const { Contract } = require("../model/contract.model");
const {Milestone} = require('../model/milestone.model');
const {generateContractId} = require('../helpers/generate_random_id');



const createMilestone = async (req, res) => {
    const {
        trade_type,
        services,
        project_name,
        project_amount,
        project_deadline,
        sender,
        receiver,
      } = req.body;
    try{
        Connection(URL);
        const random_contract_id = generateContractId();
        const contract = new Contract({
          trade_type,
          services,
          project_name,
          project_amount,
          project_deadline,
          sender,
          receiver,
          contract_unique_id:random_contract_id
        });
        const milestone_create = new Milestone({
            contract_id: contract._id,
        });
        // Store the milestone ID in the contract
        // contract.milestone_id = contract.milestone_id || ''; // Ensure milestones is an array
        contract.milestone_id=(milestone_create._id) || ''; // Add the milestone ID
        
        console.log(`Contract : ${contract}`);
        console.log(`Milestone : ${milestone_create}`);
        
        // await contract.save();
        res.status(201).json({
          status: 201,
          success: true,
          message: "Milestone created successfully",
        });
    }catch(error){
        console.log(`Error in catch :${error}`);
        res.status(400).json({
            status: 400,
            success: false,
            error: `${error.message}`,
        });
        
    }
};
const getAllMilestone = async (req, res) => {
  const milestone_id = req.params.milestone_id;
  let query = {}; // Initialize an empty query object

  if (milestone_id) {
    // Prioritize Milestone ID if provided (specific document retrieval)
    query._id = milestone_id;
  }
  //  else if (contract_id) {
  //   // Filter by contract_id if contract ID is not provided
  //   query.contract_id = contract_id;
  // }
  try {
    Connection(URL);
    const milestone_data = await Milestone.find(query);
    if (!milestone_data.length && !milestone_id) {
      // Handle case where no milestone are found and no ID was provided (return all milestone)
      return res.status(200).json({
        status: 200,
        milestone: [],
        message: "No Milestone found. Please refine your search or use the /all-milestone-fetch endpoint to get all cars.",
      });
    }
    // res.status(200).send({ status: 200, milestone_data, message: "Car Fetched Successfully :)" });
    res.status(200).json({
      status: 200,
      milestone_data,
      message: milestone_id
        ? `milestone with respect to ID ${milestone_id} fetched successfully :)`
          : "All milestone fetched successfully :)",
    });
   
  } catch (error) {
    console.log("Error in catch block-->", error);
    res.status(400).json({
      status: 400,
      success: false,
      error: `${error.message}`,
    });
  }
};
const updateMilestone = async (req, res) => {
  const milestone_id = req.query.milestone_id;
  try {
    Connection(URL);
    const updated_milestone = await Milestone.findByIdAndUpdate(milestone_id, req.body, { new: true });
    console.log("Milestone updated successfully-->", updated_milestone);
    // await Disconnection(URL);
    res.status(201).json({
      status: 201,
      data: updated_milestone,
      message: "Milestone updated successfully :)"
    })
  } catch (err) {
    console.log(err);
    res.status(400).json({
      status: 400,
      success: false,
      error: `${err.message}`,
    });
  }
};
const deleteMilestone = async (req, res) => {
  const milestone_id = req.query.milestone_id;
  try {
    Connection(URL);
    const deleted_milestone = await Milestone.findByIdAndDelete(milestone_id);
      // await Disconnection(URL);
      if (deleted_milestone !== null) {
        console.log("Milestone deleted successfully-->", deleted_milestone);
        res.status(200).json({
          status: 200,
          deleted_data: deleted_milestone,
          message: "Milestone deleted successfully :)"
        })
      } else {
        console.log("Milestone not exist-->", deleted_milestone);
        res.status(204).json({
          status: 204,
          deleted_data: deleted_milestone,
          message: "Milestone not exist"
        })
      }
  } catch (err) {
    console.log(err);
    res.status(400).json({
      status: 400,
      success: false,
      error: `${err.message}`,
    });
  }
};


module.exports = {
createMilestone
}