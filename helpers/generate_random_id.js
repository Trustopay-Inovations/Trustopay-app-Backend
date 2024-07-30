
function generateContractId() {
    // Generate a random uppercase letter
    const letter = String.fromCharCode(Math.floor(Math.random() * 26) + 65);

    // Generate a random number (you can adjust the number of digits as needed)
    const digits = Math.floor(Math.random() * 90000) + 10000; // Generates a 5-digit number

    // Combine the letter and the number
    return `${letter}${digits}`;
}
module.exports= {
generateContractId
}