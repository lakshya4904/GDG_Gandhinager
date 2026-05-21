const express = require('express');
const cors = require('cors');
const mongoose = require('mongoose');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 5000;

// Middleware
app.use(cors());
app.use(express.json());

// MongoDB connection with fallback warning
const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/ipl_fan_engage';

mongoose.connect(MONGODB_URI)
  .then(() => {
    console.log('✅ Connected to MongoDB at:', MONGODB_URI);
  })
  .catch((err) => {
    console.warn('\n⚠️ WARNING: Could not connect to MongoDB.');
    console.warn('The Node backend will continue running in high-performance IN-MEMORY mode.');
    console.warn('All profiles and streak updates will persist in-memory during execution.\n');
  });

// Routes
const gamificationRouter = require('./routes/gamification');
app.use('/api/gamification', gamificationRouter);

// Health Check API
app.get('/api/health', (req, res) => {
  res.json({
    status: 'online',
    database: mongoose.connection.readyState === 1 ? 'mongodb' : 'in-memory-fallback',
    time: new Date()
  });
});

app.listen(PORT, () => {
  console.log(`⚡ Node Backend listening on http://localhost:${PORT}`);
});
