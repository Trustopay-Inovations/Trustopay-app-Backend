const payingCommisionToTrustopay=(amount) => {
    return amount + amount * 0.005;
};
const payoutCommisionFromTrustopay=(amount) => {
    return amount - amount * 0.005;
}
module.exports={
    payingCommisionToTrustopay,
    payoutCommisionFromTrustopay
}