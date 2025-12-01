const express = require('express');
const router = express.Router();
const { body, validationResult } = require('express-validator');
const Movie = require('../models/Movie');

// Middleware require login
function ensureLoggedIn(req, res, next) {
  if (req.session && req.session.user) return next();
  return res.status(401).redirect('/login');
}

// Middleware check movie owner
async function ensureOwner(req, res, next) {
  try {
    const movie = await Movie.findById(req.params.id);
    if (!movie) return res.status(404).send('Movie not found');
    if (!req.session.user || movie.userId?.toString() !== req.session.user.id.toString()) {
      return res.status(403).send('Forbidden - not owner');
    }
    req.movie = movie;
    return next();
  } catch (err) {
    console.error(err);
    return res.status(500).send('Server error');
  }
}

// List movies
router.get('/', async (req, res) => {
  const movies = await Movie.find().limit(50).lean();
  res.render('movies/index', { title: 'Movies', movies });
});

// Add form
router.get('/add', ensureLoggedIn, (req, res) => {
  res.render('movies/add', { title: 'Add Movie', errors: null, data: {} });
});

// Add action
router.post('/add', ensureLoggedIn,
  body('name').trim().notEmpty().withMessage('Name required'),
  body('year').optional({ checkFalsy: true }).isInt({ min: 1800, max: 2100 }).withMessage('Year must be a number'),
  body('rating').optional({ checkFalsy: true }).isFloat({ min: 0, max: 10 }).withMessage('Rating 0-10'),
  async (req, res) => {
    const errors = validationResult(req);
    const data = { name: req.body.name, description: req.body.description, year: req.body.year, genres: req.body.genres, rating: req.body.rating };
    if (!errors.isEmpty()) {
      return res.status(400).render('movies/add', { title: 'Add Movie', errors: errors.array(), data });
    }
    try {
      const genres = req.body.genres ? req.body.genres.split(',').map(g => g.trim()).filter(Boolean) : [];
      const movie = new Movie({
        name: req.body.name,
        description: req.body.description,
        year: req.body.year || null,
        genres,
        rating: req.body.rating || null,
        userId: req.session.user.id
      });
      await movie.save();
      return res.redirect(`/movies/${movie._id}`);
    } catch (err) {
      console.error(err);
      return res.status(500).send('Server error');
    }
  });

// Show movie
router.get('/:id', async (req, res) => {
  try {
    const movie = await Movie.findById(req.params.id).populate('userId', 'username').lean();
    if (!movie) return res.status(404).send('Not found');
    res.render('movies/show', { title: movie.name, movie, currentUser: req.session.user || null });
  } catch (err) {
    console.error(err);
    res.status(500).send('Server error');
  }
});

// Edit form
router.get('/:id/edit', ensureLoggedIn, ensureOwner, (req, res) => {
  res.render('movies/edit', { title: 'Edit Movie', errors: null, data: req.movie });
});

// Edit action
router.post('/:id/edit', ensureLoggedIn, ensureOwner,
  body('name').trim().notEmpty().withMessage('Name required'),
  body('year').optional({ checkFalsy: true }).isInt({ min: 1800, max: 2100 }).withMessage('Year must be a number'),
  body('rating').optional({ checkFalsy: true }).isFloat({ min: 0, max: 10 }).withMessage('Rating 0-10'),
  async (req, res) => {
    const errors = validationResult(req);
    const data = { name: req.body.name, description: req.body.description, year: req.body.year, genres: req.body.genres, rating: req.body.rating };
    if (!errors.isEmpty()) {
      return res.status(400).render('movies/edit', { title: 'Edit Movie', errors: errors.array(), data });
    }
    try {
      const genres = req.body.genres ? req.body.genres.split(',').map(g => g.trim()).filter(Boolean) : [];
      req.movie.name = req.body.name;
      req.movie.description = req.body.description;
      req.movie.year = req.body.year || null;
      req.movie.genres = genres;
      req.movie.rating = req.body.rating || null;
      await req.movie.save();
      return res.redirect(`/movies/${req.movie._id}`);
    } catch (err) {
      console.error(err);
      return res.status(500).send('Server error');
    }
  });

// Delete
router.post('/:id/delete', ensureLoggedIn, ensureOwner, async (req, res) => {
  try {
    await Movie.deleteOne({ _id: req.movie._id });
    return res.redirect('/movies');
  } catch (err) {
    console.error(err);
    return res.status(500).send('Server error');
  }
});

module.exports = router;
