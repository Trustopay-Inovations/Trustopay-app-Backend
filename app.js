const express = require("express");
const cors = require("cors");
const path = require("path");
const helmet = require("helmet");
const body_parser = require("body-parser");
const fs = require("fs");
const cron = require("node-cron");
const { createServer } = require("http");
const chatRoutes = require('./routes/chat.js');
const { Connection } = require("./database/connect");
const google_application_credential = process.env.GOOGLE_APPLICATION_CREDENTIALS
const URL = process.env.MONGO_CONN;
const PORT = process.env.PORT || 8081;
const {
  createAndFetchAuthTokenOfSubspace,
  getAuthToken,
} = require("./controller/auth_controller");
const initializeSocket = require('./socket');

const app = express();
app.use(express.json());
app.use(cors({ origin: '*' }));
app.use(helmet());

const publicRoutesV1 = require("./routes/v1/publicRoutesV1");
const privateRoutesV1 = require("./routes/v1/privateRoutesV1");
const publicRoutesV2 = require("./routes/v2/publicRoutesV2");
const privateRoutesV2 = require("./routes/v2/privateRoutesV2");

app.use("/api/public/v1", publicRoutesV1);
app.use("/api/private/v1", privateRoutesV1);
app.use("/api/public/v2", publicRoutesV2);
app.use("/api/private/v2", privateRoutesV2);
app.use('/chat', chatRoutes);

createAndFetchAuthTokenOfSubspace();
cron.schedule("0 */12 * * *", async () => {
  createAndFetchAuthTokenOfSubspace();
});

Connection(URL);
const server = createServer(app);
initializeSocket(server);

server.listen(PORT, () => {
  console.log(`Server is running on port ${PORT}`);
});