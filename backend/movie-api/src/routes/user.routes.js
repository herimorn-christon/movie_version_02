const express = require('express');
const { pool } = require('../config/database');
const auth = require('../middleware/auth');
const router = express.Router();

// Get user library (watchlist/history)
router.get('/library/:type', auth, async (req, res) => {
  try {
    const { type } = req.params;
    const userId = req.user.id;

    let query;
    if (type === 'watchlist') {
      query = `
        SELECT m.* FROM movies m
        JOIN user_watchlist w ON m.id = w.movie_id
        WHERE w.user_id = $1
      `;
    } else if (type === 'history') {
      query = `
        SELECT m.* FROM movies m
        JOIN user_history h ON m.id = h.movie_id
        WHERE h.user_id = $1
        ORDER BY h.watched_at DESC
      `;
    } else {
      return res.status(400).json({ error: 'Invalid library type' });
    }

    const result = await pool.query(query, [userId]);
    res.json(result.rows);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get user uploads
router.get('/uploads', auth, async (req, res) => {
  try {
    if (req.user.role !== 'uploader' && req.user.role !== 'admin') {
      return res.status(403).json({ error: 'Not authorized' });
    }

    const result = await pool.query(
      'SELECT * FROM movies WHERE uploaded_by = $1',
      [req.user.id]
    );

    res.json(result.rows);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Update user profile
router.patch('/profile', auth, async (req, res) => {
  try {
    const updates = Object.keys(req.body);
    const allowedUpdates = ['name', 'email'];
    const isValidOperation = updates.every(update => allowedUpdates.includes(update));

    if (!isValidOperation) {
      return res.status(400).json({ error: 'Invalid updates' });
    }

    const result = await pool.query(
      'UPDATE users SET name = $1, email = $2 WHERE id = $3 RETURNING *',
      [req.body.name, req.body.email, req.user.id]
    );

    res.json(result.rows[0]);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Apply for uploader status
router.post('/apply-uploader', auth, async (req, res) => {
  try {
    const { experience, contentType, portfolio, motivation } = req.body;

    const result = await pool.query(
      `INSERT INTO uploader_applications (
        user_id, experience, content_type, portfolio, motivation, status
      ) VALUES ($1, $2, $3, $4, $5, $6) RETURNING *`,
      [req.user.id, experience, contentType, portfolio, motivation, 'pending']
    );

    res.status(201).json(result.rows[0]);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;