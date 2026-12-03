const express = require('express');
const crypto = require('crypto');
const router = express.Router();
const db = require('../config/db');
const { hashPassword, verifyPassword } = require('../utils/password');

// SIGN UP
router.post('/register', async (req, res) => {
  try {
    const { fullName, email, password, barangayId, consent } = req.body;

    // 1. Validate the input (never trust the frontend)
    if (typeof fullName !== 'string' || !fullName.trim() ||
        typeof email !== 'string' || !email.includes('@') ||
        typeof password !== 'string' || password.length < 8 ||
        !Number.isInteger(Number(barangayId))) {
      return res.status(400).json({
        message: 'Full name, a valid email, a password of at least 8 characters, and a barangay are required'
      });
    }
    if (consent !== true) {
      return res.status(400).json({ message: 'Consent is required' });
    }

    // 2. Make sure the barangay exists
    const [brgy] = await db.execute('SELECT id FROM barangays WHERE id = ?', [barangayId]);
    if (!brgy.length) {
      return res.status(400).json({ message: 'Invalid barangay' });
    }

    // 3. Hash the password, then save. The role is always 'resident'.
    const passwordHash = hashPassword(password);
    const [result] = await db.execute(
      `INSERT INTO users (full_name, email, password_hash, role, barangay_id, consent_at)
       VALUES (?, ?, ?, 'resident', ?, NOW())`,
      [fullName.trim(), email.trim().toLowerCase(), passwordHash, barangayId]
    );

    res.status(201).json({ success: true, message: 'Account created', id: result.insertId });
  } catch (error) {
    if (error.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ message: 'This email is already registered' });
    }
    console.error(error);
    res.status(500).json({ message: 'Failed to create account' });
  }
});

// LOG IN (resident)
router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    if (typeof email !== 'string' || !email.trim() || typeof password !== 'string' || !password) {
      return res.status(400).json({ message: 'Please enter your email and password' });
    }

    const [rows] = await db.execute(
      `SELECT u.id, u.full_name, u.email, u.password_hash, u.barangay_id,
              b.barangay_no, b.district, b.center_id, f.name AS center_name
       FROM users u
       LEFT JOIN barangays b ON b.id = u.barangay_id
       LEFT JOIN facilities f ON f.id = b.center_id
       WHERE u.email = ? AND u.role = 'resident'`,
      [email.trim().toLowerCase()]
    );

    // Same message whether the account doesn't exist or the password is wrong
    if (!rows.length || !verifyPassword(password, rows[0].password_hash)) {
      return res.status(401).json({ message: 'Incorrect email or password' });
    }
    const u = rows[0];

    // Create a random token, valid for 8 hours
    const token = crypto.randomBytes(32).toString('hex');
    await db.execute(
      `INSERT INTO sessions (token, user_id, expires_at)
       VALUES (?, ?, DATE_ADD(NOW(), INTERVAL 8 HOUR))`,
      [token, u.id]
    );

    res.json({
      success: true,
      token,
      user: {
        id: u.id,
        fullName: u.full_name,
        email: u.email,
        barangayId: u.barangay_id,
        barangayNo: u.barangay_no,
        district: u.district,
        centerId: u.center_id,
        centerName: u.center_name,
      },
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Login failed' });
  }
});

// LOG OUT: delete the token
router.post('/logout', async (req, res) => {
  try {
    const header = req.headers.authorization || '';
    const token = header.startsWith('Bearer ') ? header.slice(7) : '';
    if (token) {
      await db.execute('DELETE FROM sessions WHERE token = ?', [token]);
    }
    res.json({ success: true });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Logout failed' });
  }
});

module.exports = router;