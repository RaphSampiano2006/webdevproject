
const express = require('express');
const router = express.Router();
const db = require('../config/db');

// GET /api/facilities?barangayId=662
router.get('/', async (req, res) => {
  try {
    const raw = req.query.barangayId;
    let barangayId = null;

    if (raw !== undefined) {
      barangayId = Number(raw);
      if (!Number.isInteger(barangayId) || barangayId < 1) {
        return res.status(400).json({ message: 'Invalid barangay' });
      }
    }

    let center = null;        // designated health center
    let schedule = [];       
    let otherCenters = [];    // ibang health center sa parehong district

    if (barangayId !== null) {
      // Hanapin ang designated center ng barangay na ito
      const [centerRows] = await db.execute(
        `SELECT f.id, f.name, f.address, f.contact_no, f.hours
         FROM barangays b
         JOIN facilities f ON f.id = b.center_id
         WHERE b.id = ?`,
        [barangayId]            // ang ? sa itaas ay napapalitan ng barangayId
      );
      // Kunin ang unang row. Kung walang nahanap, ang resulta ay null (hindi error)
      center = centerRows[0] || null;

      // Kung may center, kunin ang mga serbisyo at schedule niya
      if (center) {
        const [scheduleRows] = await db.execute(
          `SELECT s.name AS service_name, ss.day_of_week, ss.start_time, ss.end_time
           FROM service_schedule ss
           JOIN services s ON s.id = ss.service_id
           WHERE ss.facility_id = ?
           ORDER BY s.name, (ss.day_of_week + 6) % 7`,
          [center.id]           // ang id ng center na nakuha natin sa itaas
        );
        // (day_of_week + 6) % 7 ay para Lunes ang una at Linggo ang huli sa pagkakasunod
        schedule = scheduleRows;
      }

      // Ibang health center sa parehong district ng barangay na ito
      const [otherRows] = await db.execute(
        `SELECT DISTINCT f.id, f.name, f.address, f.contact_no, f.hours
         FROM barangays me
         JOIN barangays b ON b.district = me.district AND b.center_id IS NOT NULL
         JOIN facilities f ON f.id = b.center_id
         WHERE me.id = ?
           AND (me.center_id IS NULL OR f.id <> me.center_id)
         ORDER BY f.name`,
        [barangayId]
      );
      
      otherCenters = otherRows;
    }

    // Public hospitals: kinukuha palagi, naka-login man o hindi
    const [hospitals] = await db.execute(
      `SELECT id, name, address, contact_no, hours
       FROM facilities
       WHERE type = 'public_hospital'
       ORDER BY name`
    );

    // Ipadala ang lahat pabalik sa browser bilang JSON
    res.json({ success: true, center, schedule, otherCenters, hospitals });
  } catch (error) {
    // Ipi-print sa terminal ng server ang totoong error
    console.error(error);
    // Sasagot ng 500 (error sa server) para hindi mabitin ang browser
    res.status(500).json({ message: 'Failed to retrieve facilities' });
  }
});

// Ilalabas ang router para magamit sa app.js
module.exports = router;