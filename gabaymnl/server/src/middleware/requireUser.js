const db = require('../config/db');

// Tinitingnan kung may valid na token ang request at kung resident ito
async function requireUser(req, res, next) {
  try {
    const header = req.headers.authorization || '';
    const token = header.startsWith('Bearer ') ? header.slice(7) : '';
    if (!token) {
      return res.status(401).json({ message: 'Not logged in' });
    }

    const [rows] = await db.execute(
      `SELECT u.id, u.full_name, b.center_id
       FROM sessions s
       JOIN users u ON u.id = s.user_id
       LEFT JOIN barangays b ON b.id = u.barangay_id
       WHERE s.token = ? AND s.expires_at > NOW() AND u.role = 'resident'`,
      [token]
    );
    if (!rows.length) {
      return res.status(401).json({ message: 'Session expired. Please log in again.' });
    }

    req.user = rows[0]; // may id at center_id (health center ng barangay niya)
    next();
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
}

module.exports = requireUser;