function convertRupeesToPaise(rupees) {
    if (typeof rupees !== 'number' || isNaN(rupees)) {
        throw new Error('Invalid input. Please provide a valid number.');
        
    }

    // Convert rupees to paise
    return rupees * 100;
}
module.exports={
    convertRupeesToPaise
}