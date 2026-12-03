const db = require('../config/db');

// Tinitingnan kung may valid na token ang request at kung staff ito
async function requireStaff(req, res, next) {
  try {
    const header = req.headers.authorization || '';
    const token = header.startsWith('Bearer ') ? header.slice(7) : '';
    if (!token) {
      return res.status(401).json({ message: 'Not logged in' });
    }

    const [rows] = await db.execute(
      `SELECT u.id, u.facility_id, f.name AS facility_name
       FROM sessions s
       JOIN users u ON u.id = s.user_id
       JOIN facilities f ON f.id = u.facility_id
       WHERE s.token = ? AND s.expires_at > NOW() AND u.role = 'staff'`,
      [token]
    );
    if (!rows.length) {
      return res.status(401).json({ message: 'Session expired. Please log in again.' });
    }

    req.staff = rows[0]; // dito nakaimbak ang facility_id ng naka-login
    req.token = token;
    next();
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
}

module.exports = requireStaff;