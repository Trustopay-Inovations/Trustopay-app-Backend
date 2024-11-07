function getLastFourCharacters(input) {
    // Check if the input string is null, undefined, or has fewer than 2 characters
    if (!input || input.length < 2) {
        return ''; // or handle this case as needed
    }

    // Get the last four characters
    return input.slice(-4);
}

module.exports ={
    getLastFourCharacters
}