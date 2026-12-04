'use strict';
const router = require('express').Router();
router.use('/dispositivos', require('./dispositivos.routes'));
router.use('/alertas', require('./alertas.routes'));
router.use(require('./relatorios.routes'));
module.exports = router;
