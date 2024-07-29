
// Function to generate a random character from a specific set
function getRandomCharacter(set) {
    const index = Math.floor(Math.random() * set.length);
    return set[index];
}

// Function to generate a unique contract number
function generateUniqueContractNumber(existingNumbers) {
    const alphabets = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
    const specialChars = '@#$';
    const numbers = '0123456789';

    // Combined character sets
    const allChars = alphabets + specialChars + numbers;
    
    // Ensure the number contains at least one alphabet, one special character, and one digit
    let contractNumber;
    do {
        // Generate a random string of length 5
        let tempContractNumber = '';
        tempContractNumber += getRandomCharacter(alphabets); // Ensure at least one alphabet
        tempContractNumber += getRandomCharacter(specialChars); // Ensure at least one special character
        tempContractNumber += getRandomCharacter(numbers); // Ensure at least one number
        
        // Fill the remaining length with random characters from allChars
        for (let i = 3; i < 5; i++) {
            tempContractNumber += getRandomCharacter(allChars);
        }

        // Shuffle the characters to ensure randomness
        contractNumber = tempContractNumber.split('').sort(() => Math.random() - 0.5).join('');
        
    } while (existingNumbers.has(contractNumber)); // Check uniqueness

    // Add the generated contract number to the set of existing numbers
    existingNumbers.add(contractNumber);

    return contractNumber;
}

// Usage
const existingNumbers = new Set(); // This should be populated with existing contract numbers in a real application
const newContractNumber = generateUniqueContractNumber(existingNumbers);

return newContractNumber
module.exports= {

}