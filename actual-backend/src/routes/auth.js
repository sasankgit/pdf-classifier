const express = require('express');
const { verifyPassword, createSession } = require('../middleware/auth');

const router = express.Router();

router.post('/verify', (req, res) => {
  const { password } = req.body;
  if (!verifyPassword(password)) {
    return res.status(401).json({ error: 'Incorrect password' });
  }
  const token = createSession();
  res.json({ token });
});

module.exports = router;
