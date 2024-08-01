
function generateContractId() {
    // Generate a random uppercase letter
    const letter = String.fromCharCode(Math.floor(Math.random() * 26) + 65);

    // Generate a random number (you can adjust the number of digits as needed)
    const digits = Math.floor(Math.random() * 90000) + 10000; // Generates a 5-digit number

    // Combine the letter and the number
    return `${letter}${digits}`;
};
function generateBankId() {
    const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
    const numbers = '0123456789';
    const specialChars = '@#$';
  
    // Generate a random index for each character type
    const letterIndex = Math.floor(Math.random() * letters.length);
    const numberIndex1 = Math.floor(Math.random() * numbers.length);
    const numberIndex2 = Math.floor(Math.random() * numbers.length);
    const numberIndex3 = Math.floor(Math.random() * numbers.length);
    const numberIndex4 = Math.floor(Math.random() * numbers.length);
    const specialCharIndex = Math.floor(Math.random() * specialChars.length);
  
    // Construct the contract ID
    const bankId = letters[letterIndex] +
                       numbers[numberIndex1] +
                       numbers[numberIndex2] +
                       numbers[numberIndex3] +
                       numbers[numberIndex4] + 
                       numbers[numberIndex1] +
                       specialChars[specialCharIndex] 
                       ; // Repeat the first number for 7 digits
  
    return bankId;
  };

module.exports= {
generateContractId,
generateBankId
}