'use strict';
const router = require('express').Router();
router.use('/dispositivos', require('./dispositivos.routes'));
module.exports = router;
