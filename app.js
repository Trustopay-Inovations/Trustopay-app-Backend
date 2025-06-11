const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const cron = require("node-cron");
const { createServer } = require("http");
const chatRoutes = require("./routes/chat.js");
const { Connection } = require("./database/connect");
const URL = process.env.MONGO_CONN;
const PORT = process.env.PORT || 8081;
const { Server: SocketIO } = require("socket.io");
const {
  createAndFetchAuthTokenOfSubspace,
} = require("./controller/auth_controller");
const initializeSocket = require("./socket/socket.js");
const initializeSocketChatList = require("./socket/chatListSocket.js");
const initializeSocketContract = require("./socket/contractSocket.js");

console.log("Server Created Successfully..............................");
const app = express();
app.use(express.json());
app.set("trust proxy", true);
app.use(cors({ origin: "*" }));
app.use(helmet());

const publicRoutesV1 = require("./routes/v1/publicRoutesV1");
const privateRoutesV1 = require("./routes/v1/privateRoutesV1");
const s3Routes = require("./routes/v1/s3Routes.js");

app.use("/api/public/v1", publicRoutesV1);
app.use("/api/private/v1", privateRoutesV1);
app.use("/api/private/s3", s3Routes);
app.use("/chat", chatRoutes);

// Initial token creation
createAndFetchAuthTokenOfSubspace().catch((error) =>
  console.error("Initial auth token creation failed:", error.message)
);

// Refresh token every 12 hours using async/await
cron.schedule(
  "0 */12 * * *",
  () => {
    createAndFetchAuthTokenOfSubspace()
      .then(() => console.log("Auth token refreshed successfully"))
      .catch((error) =>
        console.error("Failed to refresh auth token:", error.message)
      );
  },
  {
    scheduled: true,
    timezone: "UTC",
  }
);

// Connect to database
Connection(URL);

// Create HTTP server
const server = createServer(app);

// Create Socket.IO server
const io = new SocketIO(server, {
  cors: {
    origin: "*",
    methods: ["GET", "POST"],
  },
});

// Initialize socket handlers
initializeSocket(io);
initializeSocketChatList(io);
initializeSocketContract(io);

server.listen(PORT, () => {
  console.log(`Server is running on port ${PORT}`);
});
