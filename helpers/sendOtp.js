const { hashSync } = require('bcrypt');

const twilioAccountSid = process.env.TWILIO_ACCOUNTS_SID;
const twilioAuthToken = process.env.TWILIO_AUTH_TOKEN;
const twilio_phone_number = process.env.PHONE_NUMBER;
const twilio_messaging_service_sid = process.env.TWILIO_MESSAGING_SERVICE_SID;
const twilioClient = require('twilio')(twilioAccountSid, twilioAuthToken, {
  lazyLoading: false,
});
const sendOTPFromTwilio = async(phone_no,otp_no) =>{
    console.log(phone_no.length);
    const phone_number_min_length = 10;
    const phone_number_max_length = 13;
    let res_obj ;
    try{
      if(phone_no.length >=phone_number_min_length  && phone_no.length <= phone_number_max_length ){
        console.log("here");
        const send_otp_twilio =  await twilioClient.messages.create({
          to:phone_no,
          from:twilio_phone_number,
          body:`Your OTP is ${otp_no}`,
          messagingServiceSid:twilio_messaging_service_sid
        });
        if(send_otp_twilio) {

          res_obj = {
            res_status: 200,
            res_success : true,
            res_msg : "otp is sended successfully"
          }
          return res_obj ;
        }
        res_obj = {
          res_status : 404,
          res_success : false,
          res_msg : "otp sending failed from twilio server endpoint :("
        }
       
        return res_obj;
      }else{
        res_obj = {
          res_status : 400,
          res_success : false,
          res_msg : "phone no is not more greater than 12 digits and not less than 10 digits :(",
        }
       
        return res_obj
      }
     
    }catch(err){
        console.log("err in send-otp file-->",err);
      res_obj = {
            res_status:500,
            res_success:false,
            res_msg:`${err}`
        }
        return res_obj;
    }
}

module.exports = {
    sendOTPFromTwilio
}