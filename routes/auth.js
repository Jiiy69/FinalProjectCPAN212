const express = require('express');
const router = express.Router();
const { body, validationResult } = require('express-validator');
const bcrypt = require('bcryptjs');
const User = require('../models/User');

// Registration form
router.get('/register', (req, res) => {
  res.render('auth/register', { title: 'Register', errors: null, data: {} });
});

// Handle registration
router.post('/register',
  body('username').trim().notEmpty().withMessage('Username required'),
  body('email').isEmail().withMessage('Valid email required'),
  body('password').isLength({ min: 6 }).withMessage('Password must be 6+ chars'),
  async (req, res) => {
    const errors = validationResult(req);
    const data = { username: req.body.username, email: req.body.email };
    if (!errors.isEmpty()) {
      return res.status(400).render('auth/register', { title: 'Register', errors: errors.array(), data });
    }
    try {
      let existing = await User.findOne({ $or: [{ email: req.body.email }, { username: req.body.username }] });
      if (existing) {
        return res.status(400).render('auth/register', { title: 'Register', errors: [{ msg: 'User already exists' }], data });
      }
      const salt = await bcrypt.genSalt(10);
      const hash = await bcrypt.hash(req.body.password, salt);
      const user = new User({ username: req.body.username, email: req.body.email, passwordHash: hash });
      await user.save();
      req.session.user = { id: user._id, username: user.username };
      return res.redirect('/');
    } catch (err) {
      console.error(err);
      return res.status(500).send('Server error');
    }
  });

// Login form
router.get('/login', (req, res) => {
  res.render('auth/login', { title: 'Login', errors: null, data: {} });
});

// Handle login
router.post('/login',
  body('email').isEmail().withMessage('Valid email required'),
  body('password').notEmpty().withMessage('Password required'),
  async (req, res) => {
    const errors = validationResult(req);
    const data = { email: req.body.email };
    if (!errors.isEmpty()) {
      return res.status(400).render('auth/login', { title: 'Login', errors: errors.array(), data });
    }
    try {
      const user = await User.findOne({ email: req.body.email });
      if (!user) {
        return res.status(400).render('auth/login', { title: 'Login', errors: [{ msg: 'Invalid credentials' }], data });
      }
      const match = await bcrypt.compare(req.body.password, user.passwordHash);
      if (!match) {
        return res.status(400).render('auth/login', { title: 'Login', errors: [{ msg: 'Invalid credentials' }], data });
      }
      req.session.user = { id: user._id, username: user.username };
      return res.redirect('/');
    } catch (err) {
      console.error(err);
      return res.status(500).send('Server error');
    }
  });

// Logout
router.post('/logout', (req, res) => {
  req.session.destroy(err => {
    if (err) console.error(err);
    res.redirect('/');
  });
});

module.exports = router;
