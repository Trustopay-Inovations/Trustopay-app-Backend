const {getAuthToken} = require('../controller/auth_controller')
const axios = require('axios');
const { validationResult, body } = require("express-validator");

const API_URL_FOR_PAYMENT_REQUEST_OF_SUBSPACE = process.env.API_URL_FOR_PAYMENT_REQUEST_OF_SUBSPACE;


// Function to send UPI payment request
const sendUPIPaymentRequestOfSubspace= async(req,res)=> {
    const errors = validationResult(req);
    const {phone,email,vpa,pan,purpose,amount,metadata} = req.body;

    if (!errors.isEmpty()) {
        res.status(400).json({
          status: 400,
          message: "Something went wrong!",
          error: errors,
        });
      } else {
    try {
        const payload = {
           phone,email,vpa,pan,purpose,amount,metadata
        };
        const get_auth_token_of_subspace = await getAuthToken();
        console.log(get_auth_token_of_subspace,payload);
        const headers = {
            'Authorization': `Bearer ${get_auth_token_of_subspace}`,
            'Content-Type': 'application/json'
        };

        const response = await axios.post(API_URL_FOR_PAYMENT_REQUEST_OF_SUBSPACE, payload,{headers});
        // if(response.response.status === 400){
        //     return res.status(400).json({
        //         status:400,
        //         message:response.data.message
        //     })
        // }
        console.log(response?.data);
        console.log('Payment request sent successfully:', response?.data);
        
        if(response?.status === 200){
             return res.status(200).json({
                status:200,
                success:true,
                message:`UPI-Payment request send successfully`,
                data:response.data
            })
        }
        // return response.data; // Optionally return the response data
    } catch (error) {
        console.error('Error sending payment request:', error.response);
        return res.status(400).json({
            error:`${error}`
        })
        // throw error; // Propagate the error to handle it in the caller function
    }
}
}

module.exports = {
    sendUPIPaymentRequestOfSubspace
}