const payingCommisionToTrustopay=(amount) => {
    return Math.ceil(amount + amount * 0.005);
};
const payoutCommisionFromTrustopay=(amount) => {
    return Math.ceil(amount - amount * 0.005);
}
module.exports={
    payingCommisionToTrustopay,
    payoutCommisionFromTrustopay
}