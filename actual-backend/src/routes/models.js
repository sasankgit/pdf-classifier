const express = require('express');
const { listOpenRouterModels, listGeminiFreeModels } = require('../services/aiProviders');

const router = express.Router();

router.get('/openrouter', async (req, res) => {
  try {
    res.json(await listOpenRouterModels());
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

router.get('/gemini', (req, res) => {
  res.json(listGeminiFreeModels());
});

module.exports = router;
