const { createClient } = require('@supabase/supabase-js');

const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY,
  { auth: { persistSession: false } }
);

const BUCKET = process.env.SUPABASE_STORAGE_BUCKET || 'pdfs';
const STORAGE_LIMIT_BYTES = Number(process.env.SUPABASE_STORAGE_LIMIT_BYTES || 1073741824);

// Sums compressed_size_bytes across all non-deleted records to know current usage.
// (Supabase Storage doesn't expose bucket-total-size cheaply, so we track it ourselves.)
async function getStorageUsage() {
  const { data, error } = await supabase.rpc('sum_storage_usage').single();
  if (error || !data) {
    // Fallback if the RPC function hasn't been created: sum client-side.
    const { data: rows, error: e2 } = await supabase
      .from('pdf_records')
      .select('compressed_size_bytes')
      .eq('deleted', false);
    if (e2) throw e2;
    const used = rows.reduce((s, r) => s + Number(r.compressed_size_bytes || 0), 0);
    return { used, limit: STORAGE_LIMIT_BYTES };
  }
  return { used: Number(data.total || 0), limit: STORAGE_LIMIT_BYTES };
}

async function uploadBuffer(path, buffer) {
  const { error } = await supabase.storage.from(BUCKET).upload(path, buffer, {
    contentType: 'application/octet-stream',
    upsert: false
  });
  if (error) throw error;
}

async function deleteStorageObject(path) {
  const { error } = await supabase.storage.from(BUCKET).remove([path]);
  if (error) throw error;
}

async function downloadBuffer(path) {
  const { data, error } = await supabase.storage.from(BUCKET).download(path);
  if (error) throw error;
  return Buffer.from(await data.arrayBuffer());
}

module.exports = {
  supabase,
  BUCKET,
  STORAGE_LIMIT_BYTES,
  getStorageUsage,
  uploadBuffer,
  deleteStorageObject,
  downloadBuffer
};

/* Optional SQL for a cheap server-side sum (create in Supabase SQL editor):

create or replace function sum_storage_usage()
returns table(total bigint) as $$
  select coalesce(sum(compressed_size_bytes), 0)::bigint as total
  from pdf_records where deleted = false;
$$ language sql stable;

*/
