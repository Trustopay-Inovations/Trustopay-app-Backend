const initializeSocketContract = (io) => {
  const contractNamespace = io.of("/contract/");

  contractNamespace.on("connection", (socket) => {
    console.log(
      "Socket-Contract----------------->New client connected:",
      socket.id
    );

    socket.on("joinRoom", async ({ contractId }) => {
      if (!contractId) {
        console.error("Socket-Contract----------------->contractId is missing");
        return;
      }

      try {
        socket.join(contractId);
        console.log(
          `Socket-Contract----------------->User joined room contract ${contractId} `
        );
      } catch (err) {
        console.error(
          "Socket-Contract----------------->Error joining room:",
          err
        );
        socket.emit("error", {
          message:
            "Socket-Contract----------------->Failed to join room. Please try again.",
        });
      }
    });

    socket.on("leaveRoom", ({ contractId }) => {
      if (!contractId) {
        console.error(
          "Socket-Contract----------------->Room ID or User ID is missing"
        );
        return;
      }
      socket.leave(contractId);
      console.log(
        `Socket-Contract----------------->User left contract room  ${contractId}`
      );
    });

    socket.on("rejoinRoom", ({ contractId }) => {
      if (!contractId) {
        console.error("Socket-Contract----------------->contractId is missing");
        return;
      }
      socket.join(contractId);
      console.log(
        `Socket-Contract----------------->User rejoined room: ${contractId}`
      );
    });

    socket.on("eventTriggered", async ({ contractId }) => {
      if (!contractId) {
        console.error(
          "Socket-Contract----------------->Incomplete message data:"
        );
        return;
      }
      try {
        contractNamespace.to(contractId).emit("refreshContract");
        console.log(
          "Socket-Contract----------------->event sent to " + contractId
        );
      } catch (err) {
        console.error(
          "Socket-Contract----------------->Error to database:",
          err
        );
        socket.emit("error", {
          message: "Failed. Please try again.",
        });
      }
    });

    socket.on("disconnect", () => {
      console.log(
        "Socket-Contract---------------->Client disconnected:",
        socket.id
      );
    });
  });
};

module.exports = initializeSocketContract;
