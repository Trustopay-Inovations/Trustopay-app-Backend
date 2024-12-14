const { Contract } = require("../model/contract.model");
const { Users } = require("../model/user.model");

const updateUserFinancialTotals = async (userId) => {
  let totals = await Contract.aggregate([
    {
      $match: {
        $or: [{ buyer: userId }, { seller: userId }],
      },
    },
    {
      $group: {
        _id: null,
        totalSpent: {
          $sum: {
            $cond: [
              {
                $and: [
                  { $eq: ["$buyer", userId] },
                  {
                    $eq: [
                      "$project_milestone_timeline.payment_made_to_trustopay",
                      true,
                    ],
                  },
                ],
              },
              "$project_amount",
              0, // Else, add 0
            ],
          },
        },
        totalEarned: {
          $sum: {
            $cond: [
              {
                $and: [
                  { $eq: ["$seller", userId] },
                  {
                    $eq: ["$project_milestone_timeline.payment_released", true],
                  },
                ],
              },
              "$project_amount",
              0, // Else, add 0
            ],
          },
        },
        totalPayble: {
          $sum: {
            $cond: [
              {
                $and: [
                  { $eq: ["$buyer", userId] },
                  {
                    $eq: [
                      "$project_milestone_timeline.seller_started_working",
                      true,
                    ],
                  },
                  {
                    $eq: [
                      "$project_milestone_timeline.invitation_accept_by_user",
                      true,
                    ],
                  },
                  { $eq: ["$project_completed_status", false] },
                  {
                    $eq: [
                      "$project_milestone_timeline.payment_made_to_trustopay",
                      false,
                    ],
                  },
                ],
              },
              "$project_amount",
              0, // Else, add 0
            ],
          },
        },
        totalRecivable: {
          $sum: {
            $cond: [
              {
                $and: [
                  { $eq: ["$seller", userId] },
                  { $eq: ["$project_completed_status", false] },
                  {
                    $eq: [
                      "$project_milestone_timeline.invitation_accept_by_user",
                      true,
                    ],
                  },
                ],
              },
              "$project_amount",
              0, // Else, add 0
            ],
          },
        },
      },
    },
  ]);

  await Users.updateOne(
    { _id: userId },
    {
      $set: {
        totalSpent: totals[0].totalSpent,
        totalEarned: totals[0].totalEarned,
        totalPayable: totals[0].totalPayble,
        totalReceivable: totals[0].totalRecivable,
      },
    }
  );
  console.log(totals);
};

module.exports = updateUserFinancialTotals;
