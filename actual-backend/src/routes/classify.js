const express = require('express');
const { startRun, cancelRun, subscribe, unsubscribe } = require('../services/classificationEngine');
const systemPrompt = require('../config/systemPrompt');

const router = express.Router();

// POST /api/classify/start  { bulkId, preset, config }
// preset: 'standard' | '2_model_pick' | '3_model_pick' | 'single_model_pick' | 'auto_fallback_chain'
// config.models: [{ label, provider, model }]   (for *_model_pick presets)
// config.chain:  [{ provider, model }]           (for auto_fallback_chain, length 1-3)
router.post('/start', async (req, res) => {
  try {
    const { bulkId, preset, config } = req.body;
    const runId = await startRun({ bulkId, preset, config: config || {}, systemPrompt });
    res.json({ runId });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// POST /api/classify/cancel/:runId - the only thing that stops a run.
router.post('/cancel/:runId', (req, res) => {
  const ok = cancelRun(req.params.runId);
  res.json({ cancelled: ok });
});

// GET /api/classify/stream/:runId - SSE feed of live per-model decisions.
router.get('/stream/:runId', (req, res) => {
  res.writeHead(200, {
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache',
    Connection: 'keep-alive'
  });
  res.write('\n');

  const ok = subscribe(req.params.runId, res);
  if (!ok) {
    res.write(`data: ${JSON.stringify({ type: 'run_not_found' })}\n\n`);
    return res.end();
  }

  req.on('close', () => unsubscribe(req.params.runId, res));
});

module.exports = router;
