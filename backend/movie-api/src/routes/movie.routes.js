const express = require('express');
const { pool } = require('../config/database');
const auth = require('../middleware/auth');
const router = express.Router();

// Get featured and categorized movies
router.get('/home', async (req, res) => {
  try {
    const featuredMovie = await pool.query(
      'SELECT * FROM movies WHERE is_featured = true LIMIT 1'
    );

    const trending = await pool.query(
      'SELECT * FROM movies ORDER BY views DESC LIMIT 6'
    );

    const tanzanian = await pool.query(
      'SELECT * FROM movies WHERE country = $1 LIMIT 6',
      ['Tanzania']
    );

    const african = await pool.query(
      'SELECT * FROM movies WHERE continent = $1 LIMIT 6',
      ['Africa']
    );

    const european = await pool.query(
      'SELECT * FROM movies WHERE continent = $1 LIMIT 6',
      ['Europe']
    );

    res.json({
      featuredMovie: featuredMovie.rows[0],
      trending: trending.rows,
      tanzanian: tanzanian.rows,
      african: african.rows,
      european: european.rows
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get movie details
router.get('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    
    const movie = await pool.query(
      'SELECT * FROM movies WHERE id = $1',
      [id]
    );

    if (movie.rows.length === 0) {
      return res.status(404).json({ error: 'Movie not found' });
    }

    // Get related movies
    const related = await pool.query(
      'SELECT * FROM movies WHERE genre = $1 AND id != $2 LIMIT 4',
      [movie.rows[0].genre, id]
    );

    res.json({
      ...movie.rows[0],
      relatedMovies: related.rows
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Search movies
router.get('/search', async (req, res) => {
  try {
    const { query, genre } = req.query;
    
    let sqlQuery = 'SELECT * FROM movies WHERE title ILIKE $1';
    let params = [`%${query}%`];

    if (genre) {
      sqlQuery += ' AND genre = $2';
      params.push(genre);
    }

    const results = await pool.query(sqlQuery, params);
    res.json(results.rows);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Add movie (admin/uploader only)
router.post('/', auth, async (req, res) => {
  try {
    if (req.user.role !== 'admin' && req.user.role !== 'uploader') {
      return res.status(403).json({ error: 'Not authorized' });
    }

    const {
      title,
      description,
      thumbnailUrl,
      videoUrl,
      duration,
      genre,
      isFree
    } = req.body;

    const result = await pool.query(
      `INSERT INTO movies (
        title, description, thumbnail_url, video_url,
        duration, genre, is_free, uploaded_by
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING *`,
      [title, description, thumbnailUrl, videoUrl, duration, genre, isFree, req.user.id]
    );

    res.status(201).json(result.rows[0]);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;