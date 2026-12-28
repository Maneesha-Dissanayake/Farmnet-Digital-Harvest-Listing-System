const express = require('express');

console.log("SUBSCRIBER ROUTES LOADED");

const router = express.Router();

const { subscribeEmail } = require('../Controllers/subscriberController');

router.post('/', subscribeEmail);

module.exports = router;