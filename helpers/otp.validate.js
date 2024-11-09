const otpVerification = async(otpTime) =>{
    const otp_expired_limit_time = 10;
    try{
        console.log("Milliseconds is: ",otpTime);

        const current_date_time = new Date();
        let difference_value = (otpTime - current_date_time.getTime())/1000;
        difference_value /=60;

        const otp_minutes = Math.abs(difference_value)

        console.log("Expired Minutes",otp_minutes);

        if(otp_minutes>otp_expired_limit_time){
            return true;
            
        }

        return false;
    }catch(err){
        console.log(err.message);
    }
}

module.exports = {
    otpVerification
}