const express = require('express');
const router = express.Router();
const db = require('../config/db');

// Listahan ng barangay para sa dropdown, kasama ang designated health center
router.get('/', async (req, res) => {
  try {
    const [barangays] = await db.execute(
      `SELECT b.id, b.barangay_no, b.district, f.name AS center_name
       FROM barangays b
       LEFT JOIN facilities f ON f.id = b.center_id
       ORDER BY b.barangay_no`
    );
    res.json({ success: true, barangays });
  } catch (error) {
    console.error();
    res.status(500).json({ message: 'Failed to retrieve barangays' });
  }
});

module.exports = router;