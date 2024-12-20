const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const cron = require("node-cron");
const { createServer } = require("http");
const initializeSocket = require("./sockets/main.socket.js");
const chatRoutes = require("./routes/chat.js");
const logging = require("./utils/logging.config");
const { connectToDatabase } = require("./database/connect");

const publicRoutesV1 = require("./routes/v1/publicRoutesV1");
const privateRoutesV1 = require("./routes/v1/privateRoutesV1");
const publicRoutesV2 = require("./routes/v2/publicRoutesV2");
const privateRoutesV2 = require("./routes/v2/privateRoutesV2");

const userRoutes = require("./routes/v1/user.routes.js");
const contractRoutes = require("./routes/v1/contract.routes.js");
const formRoutes = require("./routes/v1/form.routes.js");
const authRoutes = require("./routes/v1/auth.routes.js");
const kycRoutes = require("./routes/v1/kyc.routes.js");

const {
  createAndFetchAuthTokenOfSubspace,
  getAuthToken,
} = require("./controller/auth_controller");
const responseFormatter = require("./middleware/responseFormatter");

const URL = process.env.MONGO_CONN;
const PORT = process.env.PORT || 8081;
const URL = process.env.MONGO_CONN;
const PORT = process.env.PORT || 8081;
const app = express();
logging();
connectToDatabase(URL);
logging();
connectToDatabase(URL);
app.use(express.json());
app.use(
  cors({
    origin: "*",
  })
);

app.use(responseFormatter);
app.use(helmet());

app.get("/", (req, res) => {
  res.send("server is up and running");
});
app.get("/", (req, res) => {
  res.send("server is up and running");
});
app.use("/api/public/v1", publicRoutesV1);
app.use("/api/private/v1", privateRoutesV1);

app.use("/api/public/v2", publicRoutesV2);
app.use("/api/private/v2", privateRoutesV2);
app.use("/chat", chatRoutes);

createAndFetchAuthTokenOfSubspace();

// Schedule token refresh every 12 hours
cron.schedule("0 */12 * * *", async () => {
  const gg = await getAuthToken();
  createAndFetchAuthTokenOfSubspace();
});

const server = createServer(app);
server.listen(PORT, () => {
  console.info(`Server is listening at port ${PORT}`);
  console.info(`Server is listening at port ${PORT}`);
});

initializeSocket(server);
