const express = require('express');
const cors = require('cors');
const path= require('path');
const  helmet  = require('helmet');
require('dotenv').config();
const port = process.env.PORT;
const URL = process.env.MONGO_CONN;
const PORT = process.env.PORT || 8080;


const app = express();
app.use(express.json());
app.use(cors());
app.use(helmet());
const body_parser=  require('body-parser');

const publicRoutesV1 = require('./routes/v1/publicRoutesV1');
const privateRoutesV1 = require('./routes/v1/privateRoutesV1');

const publicRoutesV2 = require('./routes/v2/publicRoutesV2');
const privateRoutesV2 = require('./routes/v2/privateRoutesV2');


app.use('/api/public/v1',publicRoutesV1);
app.use('/api/private/v1',privateRoutesV1)

app.use('/api/public/v2',publicRoutesV2);
app.use('/api/private/v2',privateRoutesV2)

app.listen(PORT,()=>{
    console.log(`Server is listening at port ${port}`);
})
