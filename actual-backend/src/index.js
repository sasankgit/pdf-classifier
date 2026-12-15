const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });
const express = require('express');
const cors = require('cors');

const uploadRoutes = require('./routes/upload');
const bulkRoutes = require('./routes/bulks');
const classifyRoutes = require('./routes/classify');
const dashboardRoutes = require('./routes/dashboard');
const authRoutes = require('./routes/auth');
const modelRoutes = require('./routes/models');

const app = express();
app.use(cors());
app.use(express.json());

app.use('/api/upload', uploadRoutes);
app.use('/api/bulks', bulkRoutes);
app.use('/api/classify', classifyRoutes);
app.use('/api/dashboard', dashboardRoutes);
app.use('/api/auth', authRoutes);
app.use('/api/models', modelRoutes);

const PORT = process.env.PORT || 4000;
app.listen(PORT, () => console.log(`Server listening on :${PORT}`));
