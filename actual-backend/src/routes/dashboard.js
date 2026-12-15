const express = require('express');
const ExcelJS = require('exceljs');
const { supabase, deleteStorageObject } = require('../services/supabase');
const { requireSession } = require('../middleware/auth');

const router = express.Router();

const SORT_COLUMNS = {
  upload_date: 'uploaded_at',
  size: 'compressed_size_bytes',
  classification: 'status'
};

// GET /api/dashboard/records?sortBy=upload_date&dir=desc&page=1&pageSize=25&status=include
router.get('/records', async (req, res) => {
  try {
    const sortBy = SORT_COLUMNS[req.query.sortBy] || 'uploaded_at';
    const dir = req.query.dir === 'asc';
    const page = Math.max(1, Number(req.query.page) || 1);
    const pageSize = Math.min(200, Number(req.query.pageSize) || 25);
    const from = (page - 1) * pageSize;
    const to = from + pageSize - 1;

    let query = supabase
      .from('pdf_records')
      .select('*', { count: 'exact' })
      .eq('deleted', false)
      .order(sortBy, { ascending: dir })
      .range(from, to);

    if (req.query.status) query = query.eq('status', req.query.status);

    const { data, error, count } = await query;
    if (error) throw error;

    res.json({ records: data, total: count, page, pageSize });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// PATCH /api/dashboard/records/:id  { status }  - requires dashboard session
router.patch('/records/:id', requireSession, async (req, res) => {
  try {
    const { status } = req.body;
    if (!['include', 'exclude', 'unsure', 'pending'].includes(status)) {
      return res.status(400).json({ error: 'Invalid status' });
    }
    const { error } = await supabase
      .from('pdf_records')
      .update({ status, decided_by: 'manual_override', classified_at: new Date().toISOString() })
      .eq('id', req.params.id);
    if (error) throw error;
    res.json({ ok: true });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// DELETE /api/dashboard/records/:id - removes from storage + db entirely, allowing re-upload later.
router.delete('/records/:id', requireSession, async (req, res) => {
  try {
    const { data: record, error: fetchErr } = await supabase
      .from('pdf_records').select('storage_path').eq('id', req.params.id).single();
    if (fetchErr) throw fetchErr;

    await deleteStorageObject(record.storage_path);

    const { error: delErr } = await supabase.from('pdf_records').delete().eq('id', req.params.id);
    if (delErr) throw delErr;

    res.json({ ok: true });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// GET /api/dashboard/export.xlsx - full dataset, for download button.
router.get('/export.xlsx', async (req, res) => {
  try {
    const { data, error } = await supabase
      .from('pdf_records')
      .select('file_name, title, authors, doi, published_date, abstract, status, uploaded_at, classified_at')
      .eq('deleted', false)
      .order('uploaded_at', { ascending: true });
    if (error) throw error;

    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet('Classification Results');
    sheet.columns = [
      { header: 'File Name', key: 'file_name', width: 30 },
      { header: 'Title', key: 'title', width: 40 },
      { header: 'Author(s)', key: 'authors', width: 25 },
      { header: 'DOI', key: 'doi', width: 25 },
      { header: 'Published Date', key: 'published_date', width: 15 },
      { header: 'Abstract', key: 'abstract', width: 60 },
      { header: 'Classification', key: 'status', width: 15 },
      { header: 'Uploaded At', key: 'uploaded_at', width: 20 },
      { header: 'Classified At', key: 'classified_at', width: 20 }
    ];
    sheet.addRows(data);

    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', 'attachment; filename="classification_export.xlsx"');
    await workbook.xlsx.write(res);
    res.end();
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

module.exports = router;
