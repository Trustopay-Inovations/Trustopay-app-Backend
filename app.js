const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const cron = require("node-cron");
const https = require("https"); // Import the https module
const fs = require("fs"); // Import the fs module to read SSL files
const chatRoutes = require('./routes/chat.js');
const { Connection } = require("./database/connect");
const URL = process.env.MONGO_CONN;
const PORT = process.env.PORT || 8081;
const {
  createAndFetchAuthTokenOfSubspace,
} = require("./controller/auth_controller");
const initializeSocket = require('./socket');

const app = express();
app.use(express.json());
app.use(cors({ origin: '*' }));
app.use(helmet());

const publicRoutesV1 = require("./routes/v1/publicRoutesV1");
const privateRoutesV1 = require("./routes/v1/privateRoutesV1");

app.use("/api/public/v1", publicRoutesV1);
app.use("/api/private/v1", privateRoutesV1);
app.use('/chat', chatRoutes);

createAndFetchAuthTokenOfSubspace();
cron.schedule("0 */12 * * *", async () => {
  createAndFetchAuthTokenOfSubspace();
});

Connection(URL);

// SSL options
const options = {
  key: fs.readFileSync('/etc/letsencrypt/live/testapp.trustopay.com/privkey.pem'),
  cert: fs.readFileSync('/etc/letsencrypt/live/testapp.trustopay.com/fullchain.pem')
};

// Create an HTTPS server
const server = https.createServer(options, app);
initializeSocket(server);

server.listen(PORT, () => {
  console.log(`HTTPS Server is running on port ${PORT}`);
});
