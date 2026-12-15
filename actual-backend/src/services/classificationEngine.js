const { supabase } = require('./supabase');
const { callModelBatch } = require('./aiProviders');

const DB_FLUSH_INTERVAL_MS = Number(process.env.DB_FLUSH_INTERVAL_MS || 30000);
const RETRY_BACKOFF_MS = 3000;
const configuredBatchSize = Number.parseInt(process.env.CLASSIFICATION_BATCH_SIZE, 10);
const RECORDS_PER_MODEL_CALL = Number.isFinite(configuredBatchSize) && configuredBatchSize > 0
  ? Math.min(configuredBatchSize, 50)
  : 10;

function logInference(run, message, level = 'log') {
  const write = console[level] || console.log;
  write(`[inference ${new Date().toISOString()}] run=${run.id} ${message}`);
}

// In-memory registry: runId -> run state. Survives panel close because the
// run isn't tied to any HTTP request/socket - only cancellation looks it up.
const runs = new Map();

function getRun(runId) {
  return runs.get(runId);
}

function subscribe(runId, res) {
  const run = runs.get(runId);
  if (!run) return false;
  run.listeners.add(res);
  return true;
}

function unsubscribe(runId, res) {
  const run = runs.get(runId);
  if (run) run.listeners.delete(res);
}

function emit(run, event) {
  const payload = `data: ${JSON.stringify(event)}\n\n`;
  for (const res of run.listeners) {
    try { res.write(payload); } catch (_) { /* dead connection, ignore */ }
  }
}

function buildColumns(preset, config) {
  // config.models: [{ label, provider: 'openrouter'|'gemini', model }]
  // config.chain: same shape, used only for auto_fallback_chain
  if (preset === 'standard') {
    return [
      { label: 'claude', provider: 'openrouter', model: process.env.OPENROUTER_DEFAULT_CLAUDE_MODEL },
      { label: 'chatgpt', provider: 'openrouter', model: process.env.OPENROUTER_DEFAULT_OPENAI_MODEL },
      { label: 'gemini', provider: 'gemini', model: process.env.GEMINI_DEFAULT_MODEL }
    ];
  }
  if (preset === '2_model_pick' || preset === '3_model_pick' || preset === 'single_model_pick') {
    return (config.models || []).map((m, i) => ({ label: m.label || `model_${i + 1}`, provider: m.provider, model: m.model }));
  }
  if (preset === 'auto_fallback_chain') {
    return [{ label: 'fallback_chain', provider: 'chain', chain: config.chain || [] }];
  }
  throw new Error(`Unknown preset: ${preset}`);
}

async function callWithChain(run, batchNumber, columnLabel, chain, systemPrompt, records, isCancelled) {
  let i = 0;
  // Cycles through the chain indefinitely; a full lap just means "wait a bit, try again from the top"
  // since the spec says retrying only ever stops on explicit cancellation.
  while (!isCancelled()) {
    const step = chain[i % chain.length];
    const attempt = i + 1;
    const startedAt = Date.now();
    try {
      logInference(run, `batch=${batchNumber} column=${columnLabel} request_start attempt=${attempt} provider=${step.provider} model=${step.model} records=${records.length}`);
      const result = await callModelBatch(step.provider, step.model, systemPrompt, records);
      logInference(run, `batch=${batchNumber} column=${columnLabel} request_ok attempt=${attempt} model=${step.model} elapsed_ms=${Date.now() - startedAt}`);
      return { ...result, modelUsed: step.model };
    } catch (e) {
      i += 1;
      const permanentClientError = e.statusCode >= 400 && e.statusCode < 500 && ![408, 429].includes(e.statusCode);
      if (permanentClientError && i % chain.length === 0) {
        logInference(run, `batch=${batchNumber} column=${columnLabel} all_chain_options_failed last_status=${e.statusCode}; stopping retries`, 'error');
        throw e;
      }
      logInference(run, `batch=${batchNumber} column=${columnLabel} request_failed attempt=${attempt} provider=${step.provider} model=${step.model} error=${String(e.message).replace(/\s+/g, ' ').slice(0, 300)}`, 'warn');
      if (permanentClientError) {
        logInference(run, `batch=${batchNumber} column=${columnLabel} skipping_unusable_model=${step.provider}/${step.model}; trying_fallback=${chain[i % chain.length].provider}/${chain[i % chain.length].model}`);
      } else if (i % chain.length === 0) {
        logInference(run, `batch=${batchNumber} column=${columnLabel} retry_backoff_ms=${RETRY_BACKOFF_MS}`);
        await sleep(RETRY_BACKOFF_MS);
      } else {
        logInference(run, `batch=${batchNumber} column=${columnLabel} trying_fallback=${chain[i % chain.length].provider}/${chain[i % chain.length].model}`);
      }
    }
  }
  return null;
}

async function callWithRetry(run, batchNumber, columnLabel, provider, model, systemPrompt, records, isCancelled) {
  let attempt = 0;
  while (!isCancelled()) {
    attempt += 1;
    const startedAt = Date.now();
    try {
      logInference(run, `batch=${batchNumber} column=${columnLabel} request_start attempt=${attempt} provider=${provider} model=${model} records=${records.length}`);
      const result = await callModelBatch(provider, model, systemPrompt, records);
      logInference(run, `batch=${batchNumber} column=${columnLabel} request_ok attempt=${attempt} model=${model} elapsed_ms=${Date.now() - startedAt}`);
      return { ...result, modelUsed: model };
    } catch (e) {
      const permanentClientError = e.statusCode >= 400 && e.statusCode < 500 && ![408, 429].includes(e.statusCode);
      logInference(run, `batch=${batchNumber} column=${columnLabel} request_failed attempt=${attempt} provider=${provider} model=${model} error=${String(e.message).replace(/\s+/g, ' ').slice(0, 300)} retry=${permanentClientError ? 'no (permanent client error)' : `in ${RETRY_BACKOFF_MS}ms`}`, permanentClientError ? 'error' : 'warn');
      if (permanentClientError) throw e;
      await sleep(RETRY_BACKOFF_MS);
    }
  }
  return null;
}

function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

function consensus(decisions) {
  // decisions: array of 'Include' | 'Exclude' | 'Uncertain'
  if (decisions.length === 1) return decisions[0];
  const counts = decisions.reduce((acc, d) => { acc[d] = (acc[d] || 0) + 1; return acc; }, {});
  const sorted = Object.entries(counts).sort((a, b) => b[1] - a[1]);
  if (sorted.length > 1 && sorted[0][1] === sorted[1][1]) return 'Uncertain'; // tie -> Uncertain
  return sorted[0][0];
}

async function startRun({ bulkId, preset, config, systemPrompt }) {
  const { data: runRow, error } = await supabase
    .from('classification_runs')
    .insert({ bulk_id: bulkId, preset, config, status: 'running' })
    .select()
    .single();
  if (error) throw error;

  const run = {
    id: runRow.id,
    bulkId,
    preset,
    config,
    cancelled: false,
    listeners: new Set(),
    pendingResults: [],   // buffered classification_results rows
    pendingStatuses: new Map(), // record_id -> { status, decided_by }
    flushTimer: null
  };
  runs.set(run.id, run);

  logInference(run, `started bulk=${bulkId} preset=${preset} records_per_model_call=${RECORDS_PER_MODEL_CALL}`);

  run.flushTimer = setInterval(() => flush(run), DB_FLUSH_INTERVAL_MS);

  // Fire and forget - this continues even if every SSE listener disconnects.
  runLoop(run, systemPrompt).catch(async err => {
    clearInterval(run.flushTimer);
    logInference(run, `run_error message=${String(err.message).replace(/\s+/g, ' ').slice(0, 500)}`, 'error');
    const { error: statusError } = await supabase
      .from('classification_runs')
      .update({ status: 'failed', finished_at: new Date().toISOString() })
      .eq('id', run.id);
    if (statusError) logInference(run, `failed_to_mark_run_failed error=${statusError.message}`, 'error');
    emit(run, { type: 'run_error', message: err.message });
  });

  return run.id;
}

async function runLoop(run, systemPrompt) {
  const columns = buildColumns(run.preset, run.config);
  const isCancelled = () => run.cancelled;

  const { data: records, error } = await supabase
    .from('pdf_records')
    .select('*')
    .eq('bulk_id', run.bulkId)
    .eq('deleted', false)
    .in('status', ['pending', 'unsure']);
  if (error) throw error;

  const totalBatches = Math.ceil(records.length / RECORDS_PER_MODEL_CALL);
  logInference(run, `records_loaded count=${records.length} model_columns=${columns.map(c => c.label).join(',') || 'none'} batches=${totalBatches}`);
  if (records.length === 0) logInference(run, 'nothing_to_classify eligible_records=0');

  for (let offset = 0; offset < records.length; offset += RECORDS_PER_MODEL_CALL) {
    if (isCancelled()) break;
    const batchNumber = Math.floor(offset / RECORDS_PER_MODEL_CALL) + 1;
    const recordBatch = records.slice(offset, offset + RECORDS_PER_MODEL_CALL);
    const decisionsByRecord = new Map(recordBatch.map(record => [record.id, []]));
    logInference(run, `batch_start batch=${batchNumber}/${totalBatches} records=${recordBatch.map(r => r.file_name).join(' | ')}`);

    for (const col of columns) {
      if (isCancelled()) break;

      let result;
      if (col.provider === 'chain') {
        result = await callWithChain(run, batchNumber, col.label, col.chain, systemPrompt, recordBatch, isCancelled);
      } else {
        result = await callWithRetry(run, batchNumber, col.label, col.provider, col.model, systemPrompt, recordBatch, isCancelled);
      }
      if (!result) break; // cancelled mid-call

      for (const record of recordBatch) {
        const decision = result.decisions.get(record.id);
        decisionsByRecord.get(record.id).push(decision);
        logInference(run, `decision batch=${batchNumber} file=${record.file_name} column=${col.label} model=${result.modelUsed} result=${decision}`);
        run.pendingResults.push({
          run_id: run.id,
          record_id: record.id,
          column_label: col.label,
          model_used: result.modelUsed,
          decision,
          raw_response: (result.raw || '').slice(0, 4000)
        });

        emit(run, {
          type: 'classification',
          recordId: record.id,
          fileName: record.file_name,
          column: col.label,
          model: result.modelUsed,
          decision
        });
      }
    }

    for (const record of recordBatch) {
      const decisions = decisionsByRecord.get(record.id);
      if (decisions.length === columns.length) {
        const finalStatus = consensus(decisions).toLowerCase();
        run.pendingStatuses.set(record.id, {
          status: finalStatus,
          decided_by: `${run.preset}:${columns.map(c => c.label).join('+')}`
        });
        emit(run, { type: 'record_done', recordId: record.id, status: finalStatus });
        logInference(run, `record_complete file=${record.file_name} final_status=${finalStatus}`);
      }
    }
  }

  await flush(run);
  clearInterval(run.flushTimer);

  await supabase
    .from('classification_runs')
    .update({ status: isCancelled() ? 'cancelled' : 'completed', finished_at: new Date().toISOString() })
    .eq('id', run.id);

  logInference(run, `completed status=${isCancelled() ? 'cancelled' : 'completed'}`);
  emit(run, { type: isCancelled() ? 'run_cancelled' : 'run_completed' });
  // Keep the run object around briefly so late SSE subscribers get the final event, then drop it.
  setTimeout(() => runs.delete(run.id), 60000);
}

async function flush(run) {
  if (run.pendingResults.length > 0) {
    const batch = run.pendingResults.splice(0, run.pendingResults.length);
    const { error } = await supabase.from('classification_results').insert(batch);
    if (error) {
      logInference(run, `database_write_failed table=classification_results rows=${batch.length} error=${String(error.message).replace(/\s+/g, ' ').slice(0, 300)}`, 'error');
      emit(run, { type: 'flush_error', message: error.message });
    }
  }
  if (run.pendingStatuses.size > 0) {
    const entries = Array.from(run.pendingStatuses.entries());
    run.pendingStatuses.clear();
    for (const [recordId, { status, decided_by }] of entries) {
      const { error } = await supabase
        .from('pdf_records')
        .update({ status, decided_by, classified_at: new Date().toISOString() })
        .eq('id', recordId);
      if (error) {
        logInference(run, `database_write_failed table=pdf_records record_id=${recordId} error=${String(error.message).replace(/\s+/g, ' ').slice(0, 300)}`, 'error');
        emit(run, { type: 'flush_error', message: error.message });
      }
    }
  }
}

function cancelRun(runId) {
  const run = runs.get(runId);
  if (!run) return false;
  run.cancelled = true;
  return true;
}

module.exports = { startRun, cancelRun, subscribe, unsubscribe, getRun };
