'use strict';
const router = require('express').Router();
router.use('/dispositivos', require('./dispositivos.routes'));
router.use(require('./descoberta.routes'));
router.use('/alertas', require('./alertas.routes'));
router.use(require('./relatorios.routes'));
router.use('/sistema', require('./configuracoes.routes'));
module.exports = router;
