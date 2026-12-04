'use strict';
const router = require('express').Router();
router.use('/dispositivos', require('./dispositivos.routes'));
router.use('/alertas', require('./alertas.routes'));
module.exports = router;
