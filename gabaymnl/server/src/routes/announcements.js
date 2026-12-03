const express = require('express');
const router = express.Router();
const db = require('../config/db');

// types:
const TYPES = ['announcement', 'advisory'];

// PUBLIC: GET /api/announcements?type=announcement  (o ?type=advisory)
router.get('/', async (req, res) => {
  try {
    // Kung walang ?type= sa URL, 'announcement' ang gagamitin
    const type = req.query.type === undefined ? 'announcement' : req.query.type;
    if (!TYPES.includes(type)) {
      return res.status(400).json({ message: 'Invalid type' });
    }

    const [announcements] = await db.execute(
      `SELECT a.id, a.title, a.content, a.created_at,
              f.id AS facility_id, f.name AS facility_name,
              (SELECT GROUP_CONCAT(DISTINCT b.district)
               FROM barangays b WHERE b.center_id = f.id) AS districts
       FROM announcements a
       JOIN facilities f ON f.id = a.facility_id
       WHERE a.type = ?
       ORDER BY a.created_at DESC, a.id DESC
       LIMIT 200`,
      [type]
    );
    res.json({ success: true, announcements });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Failed to retrieve announcements' });
  }
});

module.exports = router;