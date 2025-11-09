// server.js - minimal Express API
const express = require('express');
const cors = require('cors');

const app = express();
app.use(express.json());

// Allow requests from your frontend domain (replace with your Vercel/Netlify URL)
const FRONTEND_ORIGIN = process.env.FRONTEND_ORIGIN || '*';
app.use(cors({ origin: FRONTEND_ORIGIN }));

// Simple health route
app.get('/', (req, res) => {
  res.json({ status: 'ok', message: 'Backend is running' });
});

// Example API route
app.get('/api/ping', (req, res) => {
  res.json({ pong: true, ts: Date.now() });
});

// Example POST route
app.post('/api/echo', (req, res) => {
  res.json({ youSent: req.body });
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`Server listening on port ${PORT}`);
});
