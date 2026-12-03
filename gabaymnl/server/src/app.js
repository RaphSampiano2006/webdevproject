require('dotenv').config();
const express = require('express');
const cors = require('cors');
const db = require('./config/db');
const app = express();
app.use(cors({ origin: 'http://localhost:5173' }));
app.use(express.json());
app.use('/api/admin', require('./routes/admin'));
app.use('/api/announcements', require('./routes/announcements'));
app.use('/api/appointments', require('./routes/appointments'));
app.use('/api/facilities', require('./routes/facilities'));


app.get('/api/health', async (req, res) => {
 try {
 await db.query('SELECT 1');
 res.json({ success: true, message: 'API and database connected' });
 } catch (error) {
 console.error(error);
 res.status(500).json({
 success: false, message: 'Database connection failed'
 });
 }
});
app.use('/api/barangays', require('./routes/barangays'));
app.use('/api/auth', require('./routes/auth'));
const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
 console.log(`Server running on http://localhost:${PORT}`);
});