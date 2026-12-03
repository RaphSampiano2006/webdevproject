const express = require('express');
const router = express.Router();
const db = require('../config/db');
const requireUser = require('../middleware/requireUser');

const BOOKING_DAYS = 30; // hanggang ilang araw sa hinaharap pwedeng mag-book

// ---------- Mga helper sa petsa (UTC ang kalkulasyon, kaya hindi apektado ng timezone) ----------
function addDays(iso, n) {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
}
function weekday(iso) {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay(); // 0 = Sunday ... 6 = Saturday
}
function isValidDate(iso) {
  return typeof iso === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(iso) && addDays(iso, 0) === iso;
}

// Mga 1-oras na slot na kasya sa pagitan ng start at end. Hal. 08:00 hanggang 12:00 = 08:00, 09:00, 10:00, 11:00
function makeSlots(start, end) {
  const toMin = (t) => {
    const [h, m] = t.split(':');
    return Number(h) * 60 + Number(m);
  };
  const slots = [];
  for (let m = toMin(start); m + 60 <= toMin(end); m += 60) {
    slots.push(`${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`);
  }
  return slots;
}

async function getToday() {
  const [rows] = await db.execute(`SELECT DATE_FORMAT(CURDATE(), '%Y-%m-%d') AS today`);
  return rows[0].today;
}

// ---------- Mga serbisyo at petsang available sa health center ng resident ----------
router.get('/options', requireUser, async (req, res) => {
  try {
    if (!req.user.center_id) {
      return res.json({ success: true, center: null, services: [] });
    }

    const [centers] = await db.execute(
      'SELECT id, code, name FROM facilities WHERE id = ?',
      [req.user.center_id]
    );
    const [rows] = await db.execute(
      `SELECT ss.service_id, s.name, s.description, ss.day_of_week
       FROM service_schedule ss
       JOIN services s ON s.id = ss.service_id
       WHERE ss.facility_id = ?
       ORDER BY s.name`,
      [req.user.center_id]
    );

    // Pagsama-samahin ang mga araw kada serbisyo
    const byService = new Map();
    for (const r of rows) {
      if (!byService.has(r.service_id)) {
        byService.set(r.service_id, { id: r.service_id, name: r.name, description: r.description, days: [] });
      }
      byService.get(r.service_id).days.push(r.day_of_week);
    }

    // Gumawa ng listahan ng mga petsa mula bukas hanggang 30 araw
    const today = await getToday();
    const services = [...byService.values()].map((s) => {
      const dates = [];
      for (let i = 1; i <= BOOKING_DAYS; i++) {
        const iso = addDays(today, i);
        if (s.days.includes(weekday(iso))) dates.push(iso);
      }
      return { id: s.id, name: s.name, description: s.description, dates };
    });

    res.json({ success: true, center: centers[0], services });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Failed to load booking options' });
  }
});

// ---------- Mga oras sa isang petsa, at ilan pa ang bakante ----------
router.get('/slots', requireUser, async (req, res) => {
  try {
    const serviceId = Number(req.query.serviceId);
    const date = req.query.date;
    if (!Number.isInteger(serviceId) || !isValidDate(date)) {
      return res.status(400).json({ message: 'Invalid service or date' });
    }
    if (!req.user.center_id) {
      return res.status(400).json({ message: 'No health center is assigned to your barangay' });
    }

    const [sch] = await db.execute(
      `SELECT start_time, end_time, slot_limit FROM service_schedule
       WHERE facility_id = ? AND service_id = ? AND day_of_week = ?`,
      [req.user.center_id, serviceId, weekday(date)]
    );
    if (!sch.length) {
      return res.json({ success: true, slots: [] });
    }

    // Ilan na ang naka-book sa bawat oras (pending, approved, at completed ay nakakaubos ng slot)
    const [counts] = await db.execute(
      `SELECT TIME_FORMAT(time_slot, '%H:%i') AS t, COUNT(*) AS total
       FROM appointments
       WHERE facility_id = ? AND service_id = ? AND appointment_date = ?
         AND status IN ('pending', 'approved', 'completed')
       GROUP BY time_slot`,
      [req.user.center_id, serviceId, date]
    );
    const taken = {};
    counts.forEach((c) => { taken[c.t] = Number(c.total); });

    const slots = makeSlots(sch[0].start_time, sch[0].end_time).map((t) => ({
      time: t,
      remaining: Math.max(0, sch[0].slot_limit - (taken[t] || 0)),
    }));
    res.json({ success: true, slots });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Failed to load time slots' });
  }
});

// ---------- MAG-BOOK ----------
router.post('/', requireUser, async (req, res) => {
  const { serviceId, date, time } = req.body;

  if (!Number.isInteger(serviceId) || !isValidDate(date) ||
      typeof time !== 'string' || !/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) {
    return res.status(400).json({ message: 'Please choose a service, date, and time' });
  }
  if (!req.user.center_id) {
    return res.status(400).json({ message: 'No health center is assigned to your barangay' });
  }

  // Sadyang pagtigil na may mensahe para sa user
  const fail = (status, message) => {
    const e = new Error(message);
    e.status = status;
    throw e;
  };

  let conn;
  try {
    const today = await getToday();
    if (date < addDays(today, 1) || date > addDays(today, BOOKING_DAYS)) {
      return res.status(400).json({
        message: `You can book from tomorrow up to ${BOOKING_DAYS} days ahead`
      });
    }

    conn = await db.getConnection();
    await conn.beginTransaction();

    // I-lock ang health center habang nagbo-book para walang makasabay (iwas overbooking)
    const [centers] = await conn.execute(
      'SELECT id, code, name FROM facilities WHERE id = ? FOR UPDATE',
      [req.user.center_id]
    );
    const center = centers[0];

    const [sch] = await conn.execute(
      `SELECT ss.start_time, ss.end_time, ss.slot_limit, s.name AS service_name
       FROM service_schedule ss
       JOIN services s ON s.id = ss.service_id
       WHERE ss.facility_id = ? AND ss.service_id = ? AND ss.day_of_week = ?`,
      [center.id, serviceId, weekday(date)]
    );
    if (!sch.length) fail(400, 'This service is not offered on that day');
    if (!makeSlots(sch[0].start_time, sch[0].end_time).includes(time)) {
      fail(400, 'That time is not available for this service');
    }

    // Puno na ba ang oras na iyon?
    const [taken] = await conn.execute(
      `SELECT COUNT(*) AS total FROM appointments
       WHERE facility_id = ? AND service_id = ? AND appointment_date = ? AND time_slot = ?
         AND status IN ('pending', 'approved', 'completed')`,
      [center.id, serviceId, date, `${time}:00`]
    );
    if (Number(taken[0].total) >= sch[0].slot_limit) {
      fail(409, 'That time slot is already full. Please choose another.');
    }

    // Isang appointment lang kada serbisyo kada araw
    const [dup] = await conn.execute(
      `SELECT id FROM appointments
       WHERE user_id = ? AND service_id = ? AND appointment_date = ?
         AND status IN ('pending', 'approved')`,
      [req.user.id, serviceId, date]
    );
    if (dup.length) fail(409, 'You already have an appointment for this service on that date');

    // Susunod na queue number ng center sa araw na iyon
    const [q] = await conn.execute(
      `SELECT COALESCE(MAX(queue_no), 0) + 1 AS next_no FROM appointments
       WHERE facility_id = ? AND appointment_date = ?`,
      [center.id, date]
    );
    const queueNo = Number(q[0].next_no);
    // Hal. HC35-261124-001 (center code, taon-buwan-araw, queue number)
    const scheduleNo = `${center.code}-${date.slice(2, 4)}${date.slice(5, 7)}${date.slice(8, 10)}-${String(queueNo).padStart(3, '0')}`;

    const [result] = await conn.execute(
      `INSERT INTO appointments
         (user_id, facility_id, service_id, appointment_date, time_slot, queue_no, schedule_no)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [req.user.id, center.id, serviceId, date, `${time}:00`, queueNo, scheduleNo]
    );

    await conn.commit();

    res.status(201).json({
      success: true,
      appointment: {
        id: result.insertId,
        scheduleNo,
        queueNo,
        date,
        time,
        status: 'pending',
        serviceName: sch[0].service_name,
        centerName: center.name,
      },
    });
  } catch (error) {
    if (conn) await conn.rollback();
    if (error.status) {
      return res.status(error.status).json({ message: error.message });
    }
    if (error.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ message: 'Someone just booked at the same time. Please try again.' });
    }
    console.error(error);
    res.status(500).json({ message: 'Failed to book appointment' });
  } finally {
    if (conn) conn.release();
  }
});

// ---------- Mga appointment ko ----------
router.get('/mine', requireUser, async (req, res) => {
  try {
    const [appointments] = await db.execute(
      `SELECT a.id, a.schedule_no, a.queue_no, a.status,
              DATE_FORMAT(a.appointment_date, '%Y-%m-%d') AS appointment_date,
              TIME_FORMAT(a.time_slot, '%H:%i') AS time_slot,
              s.name AS service_name, f.name AS center_name,
              (a.status IN ('pending', 'approved') AND a.appointment_date >= CURDATE()) AS can_cancel
       FROM appointments a
       JOIN services s ON s.id = a.service_id
       JOIN facilities f ON f.id = a.facility_id
       WHERE a.user_id = ?
       ORDER BY a.appointment_date DESC, a.time_slot DESC, a.id DESC`,
      [req.user.id]
    );
    res.json({ success: true, appointments });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Failed to load your appointments' });
  }
});

// ---------- I-cancel ----------
router.post('/:id/cancel', requireUser, async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) {
      return res.status(400).json({ message: 'Invalid appointment' });
    }

    // Ang "user_id = ?" ang pumipigil sa pag-cancel ng appointment ng ibang tao
    const [result] = await db.execute(
      `UPDATE appointments SET status = 'cancelled'
       WHERE id = ? AND user_id = ?
         AND status IN ('pending', 'approved')
         AND appointment_date >= CURDATE()`,
      [id, req.user.id]
    );
    if (result.affectedRows === 0) {
      return res.status(404).json({ message: 'Appointment not found, or it can no longer be cancelled' });
    }
    res.json({ success: true });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Failed to cancel appointment' });
  }
});

module.exports = router;