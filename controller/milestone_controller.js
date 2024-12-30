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
}


module.exports = {
createMilestone
}