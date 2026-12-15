const express = require('express');
const multer = require('multer');
const AdmZip = require('adm-zip');
const { supabase, uploadBuffer, getStorageUsage } = require('../services/supabase');
const { compressPdf } = require('../services/compression');
const { hashBuffer, buildFallbackKey } = require('../services/hashing');
const { extractMeta } = require('../services/pdfMeta');

const router = express.Router();
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 200 * 1024 * 1024 } });

function extractPdfBuffers(files) {
  const pdfs = [];
  for (const file of files) {
    if (file.mimetype === 'application/zip' || file.originalname.toLowerCase().endsWith('.zip')) {
      const zip = new AdmZip(file.buffer);
      for (const entry of zip.getEntries()) {
        if (!entry.isDirectory && entry.entryName.toLowerCase().endsWith('.pdf')) {
          pdfs.push({ name: entry.entryName.split('/').pop(), buffer: entry.getData() });
        }
      }
    } else if (file.originalname.toLowerCase().endsWith('.pdf')) {
      pdfs.push({ name: file.originalname, buffer: file.buffer });
    }
  }
  return pdfs;
}

// POST /api/upload  (multipart field name: "files", can be multiple pdfs and/or one zip)
router.post('/', upload.array('files'), async (req, res) => {
  try {
    const pdfs = extractPdfBuffers(req.files || []);
    if (pdfs.length === 0) return res.status(400).json({ error: 'No PDFs found in upload' });

    const { used, limit } = await getStorageUsage();
    let remaining = limit - used;

    const { data: bulkRow, error: bulkErr } = await supabase
      .from('bulk_uploads')
      .insert({ submitted_count: pdfs.length, file_count: 0 })
      .select()
      .single();
    if (bulkErr) throw bulkErr;

    let accepted = 0;
    const results = [];

    for (const pdf of pdfs) {
      const fileHash = hashBuffer(pdf.buffer);

      // Dedup check #1: exact file content already present (hash = primary key).
      const { data: existingByHash } = await supabase
        .from('pdf_records').select('id').eq('file_hash', fileHash).eq('deleted', false).maybeSingle();
      if (existingByHash) {
        results.push({ name: pdf.name, status: 'duplicate', reason: 'identical file already uploaded' });
        continue;
      }

      const meta = await extractMeta(pdf.buffer);
      const fallbackKey = meta.doi ? null : buildFallbackKey({
        title: meta.title, authors: meta.authors, publishedDate: meta.publishedDate
      });

      // Dedup check #2: same DOI (or, if no DOI, same normalized title+author+year).
      if (meta.doi) {
        const { data: byDoi } = await supabase
          .from('pdf_records').select('id').eq('doi', meta.doi).eq('deleted', false).maybeSingle();
        if (byDoi) {
          results.push({ name: pdf.name, status: 'duplicate', reason: `DOI already uploaded (${meta.doi})` });
          continue;
        }
      } else if (fallbackKey) {
        const { data: byFallback } = await supabase
          .from('pdf_records').select('id').eq('fallback_key', fallbackKey).eq('deleted', false).maybeSingle();
        if (byFallback) {
          results.push({ name: pdf.name, status: 'duplicate', reason: 'same title/author/year already uploaded' });
          continue;
        }
      }

      const compressed = await compressPdf(pdf.buffer);
      if (compressed.length > remaining) {
        results.push({ name: pdf.name, status: 'rejected', reason: 'storage limit reached' });
        continue;
      }

      const storagePath = `${bulkRow.id}/${fileHash}.pdf.br`;
      await uploadBuffer(storagePath, compressed);
      remaining -= compressed.length;

      const { error: insertErr } = await supabase.from('pdf_records').insert({
        bulk_id: bulkRow.id,
        file_hash: fileHash,
        doi: meta.doi,
        fallback_key: fallbackKey,
        file_name: pdf.name,
        title: meta.title,
        authors: meta.authors,
        published_date: meta.publishedDate,
        abstract: meta.abstract,
        storage_path: storagePath,
        original_size_bytes: pdf.buffer.length,
        compressed_size_bytes: compressed.length,
        status: 'pending'
      });
      if (insertErr) throw insertErr;

      accepted += 1;
      results.push({ name: pdf.name, status: 'accepted' });
    }

    await supabase.from('bulk_uploads').update({ file_count: accepted }).eq('id', bulkRow.id);

    res.json({ bulkId: bulkRow.id, accepted, total: pdfs.length, results });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

module.exports = router;
