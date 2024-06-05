
const twilioAccountSid = process.env.TWILIO_ACCOUNTS_SID;
const twilioAuthToken = process.env.TWILIO_AUTH_TOKEN;
const twilio_phone_number = process.env.PHONE_NUMBER;
const twilio_messaging_service_sid = process.env.TWILIO_MESSAGING_SERVICE_SID;
const twilioClient = require('twilio')(twilioAccountSid, twilioAuthToken, {
  lazyLoading: false,
});
const sendOTPFromTwilio = async(phone_no,otp_no) =>{
   
    try{
        const send_otp_twilio =  await twilioClient.messages.create({
            to:phone_no,
            from:twilio_phone_number,
            body:`Your OTP is ${otp_no}`,
            messagingServiceSid:twilio_messaging_service_sid
          });
          if(send_otp_twilio) {
            return true ;
          }
          return false;
    }catch(err){
        console.log("err",err);
        res.status(500).json({
            status:500,
            success:false,
            err:`${err}`
        })
        return false;
    }
}

module.exports = {
    sendOTPFromTwilio
}