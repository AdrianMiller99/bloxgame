require('dotenv').config();
const express = require('express');
const cors = require('cors');

const app = express();

// Middleware
app.use(cors()); // Allows requests from frontend
app.use(express.json()); // Parses JSON request bodies

// Test Route
app.get('/', (req, res) => {
    res.json({ message: "Tetris Backend is Running!" });
});

// Start the Server
const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
});
