const express = require("express");
const cors = require("cors");
const cron = require("node-cron");
const { createServer } = require("http");
const chatRoutes = require('./routes/chat.js');
const { Connection } = require("./database/connect");
const URL = process.env.MONGO_CONN;
const PORT = process.env.PORT || 8081;
const {
  createAndFetchAuthTokenOfSubspace,
} = require("./controller/auth_controller");
const initializeSocket = require('./socket');

console.log("Server Created Successfully..............................");
const app = express();
app.use(express.json());
app.set('trust proxy', true);
app.use(cors({
  origin: '*',
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
}));
// Handle preflight requests for all routes
app.options('*', cors({
  origin: '*',
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
}));

const publicRoutesV1 = require("./routes/v1/publicRoutesV1");
const privateRoutesV1 = require("./routes/v1/privateRoutesV1");

app.use("/api/public/v1", publicRoutesV1);
app.use("/api/private/v1", privateRoutesV1);
app.use('/chat', chatRoutes);
// Initial token creation
createAndFetchAuthTokenOfSubspace().catch(error => 
  console.error('Initial auth token creation failed:', error.message)
);

// Refresh token every 12 hours using async/await
cron.schedule("0 */12 * * *", () => {
  createAndFetchAuthTokenOfSubspace()
    .then(() => console.log('Auth token refreshed successfully'))
    .catch(error => console.error('Failed to refresh auth token:', error.message));
}, {
  scheduled: true,
  timezone: "UTC"
});

Connection(URL);
const server = createServer(app);
initializeSocket(server);

server.listen(PORT, () => {
  console.log(`Server is running on port ${PORT}`);
});