const express = require('express');
const crypto = require('crypto');
const router = express.Router();
const db = require('../config/db');
const { verifyPassword } = require('../utils/password');
const requireStaff = require('../middleware/requireStaff');

// Listahan ng health centers para sa dropdown ng login (public)
router.get('/centers', async (req, res) => {
  try {
    const [centers] = await db.execute(
      `SELECT id, name FROM facilities WHERE type = 'health_center' ORDER BY name`
    );
    res.json({ success: true, centers });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Failed to retrieve health centers' });
  }
});

// LOGIN ng health center account
router.post('/login', async (req, res) => {
  try {
    const { facilityId, password } = req.body;
    if (!Number.isInteger(Number(facilityId)) || typeof password !== 'string' || !password) {
      return res.status(400).json({ message: 'Select a health center and enter the password' });
    }

    const [rows] = await db.execute(
      `SELECT id, password_hash FROM users WHERE role = 'staff' AND facility_id = ?`,
      [facilityId]
    );

    // Pareho ang mensahe kung walang account o mali ang password
    if (!rows.length || !verifyPassword(password, rows[0].password_hash)) {
      return res.status(401).json({ message: 'Incorrect health center or password' });
    }

    // Gumawa ng random na token, valid ng 8 oras
    const token = crypto.randomBytes(32).toString('hex');
    await db.execute(
      `INSERT INTO sessions (token, user_id, expires_at)
       VALUES (?, ?, DATE_ADD(NOW(), INTERVAL 8 HOUR))`,
      [token, rows[0].id]
    );

    res.json({ success: true, token });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Login failed' });
  }
});

// Sino ang naka-login (para sa pangalan ng center sa admin page)
router.get('/me', requireStaff, (req, res) => {
  res.json({
    success: true,
    facility: { id: req.staff.facility_id, name: req.staff.facility_name },
  });
});

// LOGOUT
router.post('/logout', requireStaff, async (req, res) => {
  try {
    await db.execute('DELETE FROM sessions WHERE token = ?', [req.token]);
    res.json({ success: true });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Logout failed' });
  }
});

// ============ SERVICES ============

// Buong catalog ng serbisyo (para sa dropdown)
router.get('/services', requireStaff, async (req, res) => {
  try {
    const [services] = await db.execute(
      'SELECT id, name, description FROM services ORDER BY name'
    );
    res.json({ success: true, services });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Failed to retrieve services' });
  }
});

// Magdagdag ng bagong serbisyo sa catalog
router.post('/services', requireStaff, async (req, res) => {
  try {
    const name = typeof req.body.name === 'string' ? req.body.name.trim().replace(/\s+/g, ' ') : '';
    const description = typeof req.body.description === 'string' ? req.body.description.trim() : '';

    if (name.length < 2 || name.length > 100 || description.length > 500) {
      return res.status(400).json({
        message: 'Service name must be 2-100 characters, and the description at most 500'
      });
    }

    const [result] = await db.execute(
      'INSERT INTO services (name, description) VALUES (?, ?)',
      [name, description || null]
    );
    res.status(201).json({ success: true, id: result.insertId });
  } catch (error) {
    if (error.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ message: 'This service already exists. Select it from the list.' });
    }
    console.error(error);
    res.status(500).json({ message: 'Failed to add service' });
  }
});

// ============ SERVICE SCHEDULE (para sa center ng naka-login lang) ============

router.get('/schedule', requireStaff, async (req, res) => {
  try {
    const [schedule] = await db.execute(
      `SELECT ss.id, ss.service_id, s.name AS service_name, ss.day_of_week,
              ss.start_time, ss.end_time, ss.slot_limit
       FROM service_schedule ss
       JOIN services s ON s.id = ss.service_id
       WHERE ss.facility_id = ?
       ORDER BY s.name, (ss.day_of_week + 6) % 7`,
      [req.staff.facility_id]
    );
    res.json({ success: true, schedule });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Failed to retrieve schedule' });
  }
});

// Magdagdag o mag-update ng schedule (isang row kada araw)
router.post('/schedule', requireStaff, async (req, res) => {
  try {
    const { serviceId, days, startTime, endTime, slotLimit } = req.body;
    const timeOk = (t) => typeof t === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(t);

    if (!Number.isInteger(serviceId) ||
        !Array.isArray(days) || days.length === 0 ||
        !days.every((d) => Number.isInteger(d) && d >= 0 && d <= 6) ||
        !timeOk(startTime) || !timeOk(endTime) ||
        !Number.isInteger(slotLimit) || slotLimit < 1 || slotLimit > 50) {
      return res.status(400).json({ message: 'Please complete all fields correctly' });
    }
    if (endTime <= startTime) {
      return res.status(400).json({ message: 'End time must be later than start time' });
    }

    const [svc] = await db.execute('SELECT id FROM services WHERE id = ?', [serviceId]);
    if (!svc.length) {
      return res.status(400).json({ message: 'Invalid service' });
    }

    // facility_id ay galing sa token, hindi sa browser
    for (const day of [...new Set(days)]) {
      await db.execute(
        `INSERT INTO service_schedule
           (facility_id, service_id, day_of_week, start_time, end_time, slot_limit)
         VALUES (?, ?, ?, ?, ?, ?) AS new_row
         ON DUPLICATE KEY UPDATE
           start_time = new_row.start_time,
           end_time   = new_row.end_time,
           slot_limit = new_row.slot_limit`,
        [req.staff.facility_id, serviceId, day, startTime, endTime, slotLimit]
      );
    }

    res.json({ success: true });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Failed to save schedule' });
  }
});

// Burahin ang isang schedule row
router.delete('/schedule/:id', requireStaff, async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) {
      return res.status(400).json({ message: 'Invalid schedule' });
    }

    // Siguraduhing sa center ng naka-login ang row
    const [rows] = await db.execute(
      'SELECT service_id, day_of_week FROM service_schedule WHERE id = ? AND facility_id = ?',
      [id, req.staff.facility_id]
    );
    if (!rows.length) {
      return res.status(404).json({ message: 'Schedule not found' });
    }

    // Bawal burahin kung may nakabinbing appointment pa
    const [counts] = await db.execute(
      `SELECT COUNT(*) AS total FROM appointments
       WHERE facility_id = ? AND service_id = ?
         AND appointment_date >= CURDATE()
         AND status IN ('pending', 'approved')
         AND DAYOFWEEK(appointment_date) - 1 = ?`,
      [req.staff.facility_id, rows[0].service_id, rows[0].day_of_week]
    );
    if (Number(counts[0].total) > 0) {
      return res.status(409).json({
        message: `Cannot delete: ${counts[0].total} upcoming appointment(s) still use this schedule. Approve, decline, or complete them first.`
      });
    }

    await db.execute(
      'DELETE FROM service_schedule WHERE id = ? AND facility_id = ?',
      [id, req.staff.facility_id]
    );
    res.json({ success: true });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Failed to delete schedule' });
  }
});

// ============ ANNOUNCEMENTS (para sa center ng naka-login lang) ============

router.get('/announcements', requireStaff, async (req, res) => {
  try {
    const [announcements] = await db.execute(
      `SELECT id, type, title, content, created_at
       FROM announcements
       WHERE facility_id = ?
       ORDER BY created_at DESC, id DESC`,
      [req.staff.facility_id]
    );
    res.json({ success: true, announcements });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Failed to retrieve announcements' });
  }
});

router.post('/announcements', requireStaff, async (req, res) => {
  try {
    const title = typeof req.body.title === 'string' ? req.body.title.trim() : '';
    const content = typeof req.body.content === 'string' ? req.body.content.trim() : '';

    // 'announcement' ang default kung walang ipinadalang type
    const type = req.body.type === undefined ? 'announcement' : req.body.type;
    if (!['announcement', 'advisory'].includes(type)) {
      return res.status(400).json({ message: 'Invalid post type' });
    }

    if (title.length < 3 || title.length > 200 || content.length < 1 || content.length > 2000) {
      return res.status(400).json({
        message: 'Title must be 3-200 characters and the message 1-2000 characters'
      });
    }

    // facility_id ay galing sa token, hindi sa browser
    const [result] = await db.execute(
      'INSERT INTO announcements (facility_id, type, title, content) VALUES (?, ?, ?, ?)',
      [req.staff.facility_id, type, title, content]
    );
    res.status(201).json({ success: true, id: result.insertId });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Failed to post announcement' });
  }
});

router.delete('/announcements/:id', requireStaff, async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) {
      return res.status(400).json({ message: 'Invalid announcement' });
    }

    // Ang "AND facility_id = ?" ang pumipigil sa pagbura ng announcement ng ibang center
    const [result] = await db.execute(
      'DELETE FROM announcements WHERE id = ? AND facility_id = ?',
      [id, req.staff.facility_id]
    );
    if (result.affectedRows === 0) {
      return res.status(404).json({ message: 'Announcement not found' });
    }
    res.json({ success: true });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Failed to delete announcement' });
  }
});

// ============ DASHBOARD ============

function isValidDate(iso) {
  if (typeof iso !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return false;
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d)).toISOString().slice(0, 10) === iso;
}

router.get('/dashboard', requireStaff, async (req, res) => {
  try {
    const facilityId = req.staff.facility_id;

    // Mga bilang (para sa center ng naka-login lang)
    const [stats] = await db.execute(
      `SELECT
         COALESCE(SUM(status = 'pending' AND appointment_date >= CURDATE()), 0) AS pending,
         COALESCE(SUM(appointment_date = CURDATE()
                      AND status IN ('pending', 'approved', 'completed')), 0) AS today,
         COALESCE(SUM(appointment_date = CURDATE() AND status = 'completed'), 0) AS completed_today,
         COALESCE(SUM(appointment_date > CURDATE()
                      AND appointment_date <= DATE_ADD(CURDATE(), INTERVAL 7 DAY)
                      AND status IN ('pending', 'approved')), 0) AS next7
       FROM appointments
       WHERE facility_id = ?`,
      [facilityId]
    );

    // Ilang resident ang nakatira sa mga barangay na sakop ng center na ito
    const [residents] = await db.execute(
      `SELECT COUNT(*) AS total
       FROM users u
       JOIN barangays b ON b.id = u.barangay_id
       WHERE u.role = 'resident' AND b.center_id = ?`,
      [facilityId]
    );

    const [todayRows] = await db.execute(
      `SELECT DATE_FORMAT(CURDATE(), '%Y-%m-%d') AS today`
    );

    // Pila ngayong araw
    const [todayList] = await db.execute(
      `SELECT a.id, a.schedule_no, a.queue_no, a.status,
              TIME_FORMAT(a.time_slot, '%H:%i') AS time_slot,
              s.name AS service_name, u.full_name
       FROM appointments a
       JOIN services s ON s.id = a.service_id
       JOIN users u ON u.id = a.user_id
       WHERE a.facility_id = ? AND a.appointment_date = CURDATE()
         AND a.status IN ('pending', 'approved', 'completed')
       ORDER BY a.time_slot, a.queue_no`,
      [facilityId]
    );

    res.json({
      success: true,
      today: todayRows[0].today,
      stats: {
        pending: Number(stats[0].pending),
        today: Number(stats[0].today),
        completedToday: Number(stats[0].completed_today),
        next7: Number(stats[0].next7),
        residents: Number(residents[0].total),
      },
      todayList,
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Failed to load dashboard' });
  }
});

// ============ APPOINTMENTS (para sa center ng naka-login lang) ============

const APPT_STATUSES = ['pending', 'approved', 'completed', 'cancelled', 'declined'];

router.get('/appointments', requireStaff, async (req, res) => {
  try {
    const { status = 'all', when = 'upcoming', date = '' } = req.query;

    // Buuin ang WHERE gamit ang mga ligtas na piraso lang
    const where = ['a.facility_id = ?'];
    const params = [req.staff.facility_id];

    if (status !== 'all') {
      if (!APPT_STATUSES.includes(status)) {
        return res.status(400).json({ message: 'Invalid status' });
      }
      where.push('a.status = ?');
      params.push(status);
    }

    let order = 'a.appointment_date ASC, a.time_slot ASC, a.queue_no ASC';
    if (date) {
      if (!isValidDate(date)) {
        return res.status(400).json({ message: 'Invalid date' });
      }
      where.push('a.appointment_date = ?');
      params.push(date);
    } else if (when === 'upcoming') {
      where.push('a.appointment_date >= CURDATE()');
    } else if (when === 'past') {
      where.push('a.appointment_date < CURDATE()');
      order = 'a.appointment_date DESC, a.time_slot DESC, a.queue_no DESC';
    } else if (when === 'all') {
      order = 'a.appointment_date DESC, a.time_slot DESC, a.queue_no DESC';
    } else {
      return res.status(400).json({ message: 'Invalid filter' });
    }

    const [appointments] = await db.execute(
      `SELECT a.id, a.schedule_no, a.queue_no, a.status,
              DATE_FORMAT(a.appointment_date, '%Y-%m-%d') AS appointment_date,
              TIME_FORMAT(a.time_slot, '%H:%i') AS time_slot,
              s.name AS service_name, u.full_name, b.barangay_no,
              (a.appointment_date < CURDATE()) AS is_past,
              (a.appointment_date > CURDATE()) AS is_future
       FROM appointments a
       JOIN services s ON s.id = a.service_id
       JOIN users u ON u.id = a.user_id
       LEFT JOIN barangays b ON b.id = u.barangay_id
       WHERE ${where.join(' AND ')}
       ORDER BY ${order}
       LIMIT 200`,
      params
    );

    res.json({ success: true, appointments });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Failed to load appointments' });
  }
});

// Anong status ang pwedeng baguhin, at mula saan
const TRANSITIONS = {
  approved: ['pending'],
  declined: ['pending'],
  completed: ['approved'],
  cancelled: ['approved'],
};

router.post('/appointments/:id/status', requireStaff, async (req, res) => {
  try {
    const id = Number(req.params.id);
    const newStatus = req.body.status;
    if (!Number.isInteger(id) || !TRANSITIONS[newStatus]) {
      return res.status(400).json({ message: 'Invalid request' });
    }

    // Siguraduhing sa center ng naka-login ang appointment
    const [rows] = await db.execute(
      `SELECT status,
              DATE_FORMAT(appointment_date, '%Y-%m-%d') AS appointment_date,
              DATE_FORMAT(CURDATE(), '%Y-%m-%d') AS today
       FROM appointments
       WHERE id = ? AND facility_id = ?`,
      [id, req.staff.facility_id]
    );
    if (!rows.length) {
      return res.status(404).json({ message: 'Appointment not found' });
    }
    const appt = rows[0];

    if (!TRANSITIONS[newStatus].includes(appt.status)) {
      let message = `Cannot change a ${appt.status} appointment to ${newStatus}.`;
      if (appt.status === newStatus) {
        message = `This appointment is already ${appt.status}.`;
      } else if (newStatus === 'completed' && appt.status === 'pending') {
        message = 'Approve this appointment first.';
      } else if (newStatus === 'declined' && appt.status === 'approved') {
        message = 'An approved appointment can only be cancelled, not declined.';
      }
      return res.status(409).json({ message });
    }
    if (newStatus === 'approved' && appt.appointment_date < appt.today) {
      return res.status(409).json({ message: 'The date of this appointment has already passed.' });
    }
    if (newStatus === 'completed' && appt.appointment_date > appt.today) {
      return res.status(409).json({ message: 'You can only mark it as completed on or after the appointment date.' });
    }

    // Ang "AND status = ?" ay proteksyon kung may nagbago na habang tinitingnan mo
    const [result] = await db.execute(
      `UPDATE appointments SET status = ?
       WHERE id = ? AND facility_id = ? AND status = ?`,
      [newStatus, id, req.staff.facility_id, appt.status]
    );
    if (result.affectedRows === 0) {
      return res.status(409).json({ message: 'This appointment was just changed. Please refresh the list.' });
    }

    res.json({ success: true });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Failed to update appointment' });
  }
});

module.exports = router;