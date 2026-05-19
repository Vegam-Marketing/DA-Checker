'use client';

import { useState, useRef, useMemo } from 'react';
import Link from 'next/link';
import {
  Upload,
  Play,
  Loader2,
  AlertCircle,
  CheckCircle2,
  FileText,
  Trash2,
  ArrowRight,
  RotateCw,
} from 'lucide-react';
import { normalizeDomain, detectUrlColumn, parseCSVFile } from '@/lib/csv';
import { addToHistory, getKnownDomains } from '@/lib/storage';

const BATCH_SIZE = 30;

export default function UploadPage() {
  const [csvData, setCsvData] = useState(null);
  const [urlColumn, setUrlColumn] = useState('');
  const [forceRefresh, setForceRefresh] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [batches, setBatches] = useState([]);
  const [error, setError] = useState('');
  const [summary, setSummary] = useState(null);
  const [currentBatch, setCurrentBatch] = useState(-1);
  const fileInputRef = useRef(null);

  // Deduplicate within the uploaded CSV — unique domains only.
  const uniqueDomains = useMemo(() => {
    if (!csvData || !urlColumn) return [];
    const seen = new Set();
    const out = [];
    for (const row of csvData.rows) {
      const raw = row[urlColumn];
      const domain = normalizeDomain(raw);
      if (!domain || seen.has(domain)) continue;
      seen.add(domain);
      out.push({ raw, domain });
    }
    return out;
  }, [csvData, urlColumn]);

  // Filter out domains already in history (unless force-refresh enabled).
  const known = useMemo(() => {
    if (forceRefresh) return new Set();
    return getKnownDomains();
  }, [forceRefresh, csvData, summary]);

  const toCheck = useMemo(() => {
    return uniqueDomains.filter((u) => !known.has(u.domain));
  }, [uniqueDomains, known]);

  const skippedCount = uniqueDomains.length - toCheck.length;

  // Plan batches of 30.
  const batchPlan = useMemo(() => {
    const plan = [];
    for (let i = 0; i < toCheck.length; i += BATCH_SIZE) {
      plan.push(toCheck.slice(i, i + BATCH_SIZE));
    }
    return plan;
  }, [toCheck]);

  async function handleFile(e) {
    const file = e.target.files?.[0];
    if (!file) return;

    setError('');
    setSummary(null);
    setBatches([]);
    setCurrentBatch(-1);

    try {
      const { headers, rows } = await parseCSVFile(file);
      if (!headers.length || !rows.length) {
        setError('CSV appears empty or missing a header row.');
        return;
      }
      setCsvData({ headers, rows, filename: file.name });
      setUrlColumn(detectUrlColumn(headers));
    } catch (err) {
      setError(`CSV parse error: ${err.message || err}`);
    }
  }

  async function callApi(urls) {
    const res = await fetch('/api/check', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ urls }),
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data?.error || `HTTP ${res.status}`);
    }
    return data.data || [];
  }

  async function handleRun() {
    if (toCheck.length === 0) {
      setError('No new URLs to check.');
      return;
    }

    setProcessing(true);
    setError('');
    setSummary(null);

    const initialBatches = batchPlan.map((items, i) => ({
      index: i,
      count: items.length,
      status: 'pending',
      error: null,
    }));
    setBatches(initialBatches);

    let totalChecked = 0;
    let totalFailed = 0;
    const allResults = [];

    for (let i = 0; i < batchPlan.length; i++) {
      setCurrentBatch(i);
      setBatches((prev) => prev.map((b, idx) => (idx === i ? { ...b, status: 'processing' } : b)));

      const batch = batchPlan[i];
      const urlList = batch.map((b) => b.raw);

      try {
        const data = await callApi(urlList);
        const items = data.map((item) => ({
          domain: normalizeDomain(item.domain),
          da: Number(item.site_da) || 0,
          pa: Number(item.site_pa) || 0,
          mr: Number(item.site_mr) || 0,
          spam: Number(item.spam_score) || 0,
          checkedAt: new Date().toISOString(),
        }));
        allResults.push(...items);
        totalChecked += items.length;
        setBatches((prev) =>
          prev.map((b, idx) => (idx === i ? { ...b, status: 'done', returned: items.length } : b))
        );
      } catch (err) {
        totalFailed += batch.length;
        setBatches((prev) =>
          prev.map((b, idx) => (idx === i ? { ...b, status: 'failed', error: err.message } : b))
        );
      }
    }

    if (allResults.length > 0) {
      addToHistory(allResults);
    }

    setCurrentBatch(-1);
    setSummary({
      totalInFile: uniqueDomains.length,
      checked: totalChecked,
      skipped: skippedCount,
      failed: totalFailed,
    });
    setProcessing(false);
  }

  function reset() {
    setCsvData(null);
    setUrlColumn('');
    setBatches([]);
    setSummary(null);
    setError('');
    setCurrentBatch(-1);
    if (fileInputRef.current) fileInputRef.current.value = '';
  }

  return (
    <div className="max-w-4xl mx-auto px-6 py-10">
      <h1 className="text-3xl font-semibold mb-2">Bulk DA PA Audit</h1>
      <p className="text-gray-600 mb-10 text-sm">
        Upload a CSV. URLs are deduplicated, batched in groups of {BATCH_SIZE}, and saved to your
        results history.
      </p>

      {!csvData ? (
        <label className="block border-2 border-dashed border-gray-300 rounded-lg p-12 text-center cursor-pointer hover:border-gray-400 hover:bg-gray-50 transition-colors">
          <input
            ref={fileInputRef}
            type="file"
            accept=".csv,text/csv"
            onChange={handleFile}
            className="hidden"
          />
          <Upload className="w-8 h-8 mx-auto text-gray-400 mb-3" />
          <div className="text-base font-medium mb-1">Click to upload CSV</div>
          <div className="text-sm text-gray-500">
            Any column with URLs is auto-detected · header row required
          </div>
        </label>
      ) : (
        <div className="space-y-6">
          {/* File info */}
          <div className="flex items-center justify-between p-4 bg-gray-50 rounded-lg border border-gray-200 flex-wrap gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <FileText className="w-5 h-5 text-gray-600 flex-shrink-0" />
              <div className="min-w-0">
                <div className="text-sm font-medium truncate">{csvData.filename}</div>
                <div className="text-xs text-gray-500 mt-0.5">
                  {csvData.rows.length} rows · {csvData.headers.length} columns
                </div>
              </div>
            </div>
            {!processing && (
              <button
                onClick={reset}
                className="text-sm text-gray-600 hover:text-black flex items-center gap-1.5 px-3 py-1.5 rounded-md hover:bg-white"
              >
                <Trash2 className="w-4 h-4" /> Remove
              </button>
            )}
          </div>

          {/* Config */}
          {!processing && !summary && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 p-5 border border-gray-200 rounded-lg">
              <div>
                <label className="block text-sm font-medium mb-2 text-gray-900">URL column</label>
                <select
                  value={urlColumn}
                  onChange={(e) => setUrlColumn(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm bg-white focus:outline-none focus:ring-2 focus:ring-black focus:border-transparent"
                >
                  {csvData.headers.map((h) => (
                    <option key={h} value={h}>
                      {h}
                    </option>
                  ))}
                </select>
                <div className="text-xs text-gray-500 mt-2 leading-relaxed">
                  {uniqueDomains.length} unique domain{uniqueDomains.length !== 1 ? 's' : ''} in file
                  {skippedCount > 0 && (
                    <span className="block">
                      {skippedCount} already in history (will be skipped)
                    </span>
                  )}
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium mb-2 text-gray-900">Options</label>
                <label className="flex items-start gap-2 text-sm cursor-pointer">
                  <input
                    type="checkbox"
                    checked={forceRefresh}
                    onChange={(e) => setForceRefresh(e.target.checked)}
                    className="mt-0.5 rounded border-gray-300"
                  />
                  <span>
                    Re-check URLs already in history
                    <span className="block text-xs text-gray-500 mt-0.5">
                      Off by default — saves API quota
                    </span>
                  </span>
                </label>
              </div>
            </div>
          )}

          {error && (
            <div className="flex items-start gap-3 p-4 bg-red-50 border border-red-200 rounded-lg">
              <AlertCircle className="w-5 h-5 text-red-600 mt-0.5 flex-shrink-0" />
              <div className="text-sm text-red-900">{error}</div>
            </div>
          )}

          {/* Run */}
          {!summary && (
            <button
              onClick={handleRun}
              disabled={processing || toCheck.length === 0}
              className="w-full py-3 bg-black text-white rounded-lg font-medium hover:bg-gray-800 disabled:bg-gray-300 disabled:cursor-not-allowed flex items-center justify-center gap-2 transition-colors"
            >
              {processing ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Processing batch {currentBatch + 1} of {batches.length}
                </>
              ) : (
                <>
                  <Play className="w-4 h-4" />
                  {toCheck.length === 0
                    ? 'No new URLs to check'
                    : `Start check — ${toCheck.length} URLs in ${batchPlan.length} batch${batchPlan.length !== 1 ? 'es' : ''}`}
                </>
              )}
            </button>
          )}

          {/* Per-batch progress */}
          {batches.length > 0 && (
            <div>
              <div className="text-sm font-medium mb-3 text-gray-900">Batch progress</div>
              <div className="space-y-1.5">
                {batches.map((b, i) => (
                  <div
                    key={i}
                    className="flex items-center justify-between px-4 py-2.5 bg-white border border-gray-200 rounded-md text-sm"
                  >
                    <div className="flex items-center gap-3">
                      <span className="text-gray-400 font-mono text-xs w-8">
                        #{String(i + 1).padStart(2, '0')}
                      </span>
                      <span className="text-gray-700">{b.count} URLs</span>
                    </div>
                    <div>
                      {b.status === 'pending' && <span className="text-gray-400 text-xs">Pending</span>}
                      {b.status === 'processing' && (
                        <span className="text-blue-600 flex items-center gap-2 text-xs">
                          <Loader2 className="w-3 h-3 animate-spin" /> Processing
                        </span>
                      )}
                      {b.status === 'done' && (
                        <span className="text-green-700 flex items-center gap-1.5 text-xs">
                          <CheckCircle2 className="w-3.5 h-3.5" /> {b.returned} returned
                        </span>
                      )}
                      {b.status === 'failed' && (
                        <span
                          className="text-red-600 text-xs max-w-[200px] truncate"
                          title={b.error}
                        >
                          Failed: {b.error}
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Summary */}
          {summary && (
            <div className="p-6 bg-green-50 border border-green-200 rounded-lg">
              <div className="flex items-center gap-2 text-green-900 font-medium mb-4">
                <CheckCircle2 className="w-5 h-5" /> Audit complete
              </div>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm mb-5">
                <StatBox label="Unique in file" value={summary.totalInFile} />
                <StatBox label="Newly checked" value={summary.checked} color="text-green-700" />
                <StatBox label="Skipped" value={summary.skipped} color="text-gray-700" />
                <StatBox
                  label="Failed"
                  value={summary.failed}
                  color={summary.failed > 0 ? 'text-red-600' : 'text-gray-500'}
                />
              </div>
              <div className="flex flex-wrap gap-3">
                <Link
                  href="/results"
                  className="px-4 py-2 bg-black text-white rounded-md font-medium hover:bg-gray-800 flex items-center gap-2 text-sm"
                >
                  View all results <ArrowRight className="w-4 h-4" />
                </Link>
                <button
                  onClick={reset}
                  className="px-4 py-2 border border-gray-300 bg-white rounded-md font-medium hover:bg-gray-50 flex items-center gap-2 text-sm"
                >
                  <RotateCw className="w-4 h-4" /> Upload another
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function StatBox({ label, value, color = 'text-gray-900' }) {
  return (
    <div>
      <div className="text-xs text-gray-600 mb-1">{label}</div>
      <div className={`text-2xl font-semibold ${color}`}>{value}</div>
    </div>
  );
}
