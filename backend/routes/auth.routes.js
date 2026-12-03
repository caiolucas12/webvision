'use strict';

// auth.routes.js — montado em backend/app.js: app.use('/api/auth', authRoutes)
const express = require('express');
const authController = require('../controllers/auth.controller');
const { requireAuth } = require('../middlewares/auth.middleware');

const router = express.Router();

router.post('/register', authController.register); // POST /api/auth/register
router.post('/login', authController.login);       // POST /api/auth/login
router.get('/me', requireAuth, authController.me); // GET  /api/auth/me

module.exports = router;
