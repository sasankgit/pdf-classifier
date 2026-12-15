const express = require('express');
const { supabase, getStorageUsage } = require('../services/supabase');

const router = express.Router();

// GET /api/bulks - recent bulk uploads with counts/time, for the Classification page list.
router.get('/', async (req, res) => {
  try {
    const { data, error } = await supabase
      .from('bulk_uploads')
      .select('*')
      .order('uploaded_at', { ascending: false })
      .limit(100);
    if (error) throw error;
    res.json(data);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// GET /api/bulks/:id/records - rows (one per pdf) for a chosen bulk upload.
router.get('/:id/records', async (req, res) => {
  try {
    const { data, error } = await supabase
      .from('pdf_records')
      .select('*')
      .eq('bulk_id', req.params.id)
      .eq('deleted', false)
      .order('uploaded_at', { ascending: true });
    if (error) throw error;
    res.json(data);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// GET /api/storage - 1GB limit + current usage, for the home page meter.
router.get('/storage/usage', async (req, res) => {
  try {
    const usage = await getStorageUsage();
    res.json(usage);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

module.exports = router;
