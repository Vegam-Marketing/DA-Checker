'use client';

import { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import {
  Download,
  Search,
  Trash2,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  Inbox,
} from 'lucide-react';
import { getHistory, clearHistory } from '@/lib/storage';
import { exportToCSV } from '@/lib/csv';

const FILTERS = [
  { id: 'all', label: 'All', test: () => true },
  { id: 'spam_lt_5', label: 'Spam Score below 5', test: (r) => r.spam < 5 },
  { id: 'spam_gte_5', label: 'Spam Score 5 or above', test: (r) => r.spam >= 5 },
  { id: 'da_gte_15', label: 'DA 15 or above', test: (r) => r.da >= 15 },
  { id: 'da_gte_50', label: 'DA 50 or above', test: (r) => r.da >= 50 },
  { id: 'da_gte_80', label: 'DA 80 or above', test: (r) => r.da >= 80 },
];

export default function ResultsPage() {
  const [history, setHistory] = useState([]);
  const [activeFilter, setActiveFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState('da');
  const [sortDir, setSortDir] = useState('desc');
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    setHistory(getHistory());
    setLoaded(true);
  }, []);

  const filtered = useMemo(() => {
    const filterFn = FILTERS.find((f) => f.id === activeFilter)?.test || (() => true);
    let result = history.filter(filterFn);

    if (search.trim()) {
      const q = search.trim().toLowerCase();
      result = result.filter((r) => r.domain.includes(q));
    }

    result = [...result].sort((a, b) => {
      let va = a[sortBy];
      let vb = b[sortBy];
      if (va === undefined || va === null) va = '';
      if (vb === undefined || vb === null) vb = '';
      if (typeof va === 'string') {
        va = va.toLowerCase();
        vb = vb.toLowerCase();
      }
      if (va < vb) return sortDir === 'asc' ? -1 : 1;
      if (va > vb) return sortDir === 'asc' ? 1 : -1;
      return 0;
    });

    return result;
  }, [history, activeFilter, search, sortBy, sortDir]);

  const counts = useMemo(() => {
    return FILTERS.reduce((acc, f) => {
      acc[f.id] = history.filter(f.test).length;
      return acc;
    }, {});
  }, [history]);

  function toggleSort(col) {
    if (sortBy === col) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortBy(col);
      setSortDir(col === 'domain' || col === 'checkedAt' ? 'asc' : 'desc');
    }
  }

  function handleExport() {
    const rows = filtered.map((r) => ({
      Domain: r.domain,
      DA: r.da,
      PA: r.pa,
      MozRank: r.mr,
      'Spam Score': r.spam,
      'Checked At': r.checkedAt,
    }));
    const filterId = activeFilter;
    const datePart = new Date().toISOString().split('T')[0];
    exportToCSV(rows, `da_results_${filterId}_${datePart}.csv`);
  }

  function handleClear() {
    if (
      window.confirm('Delete all stored audit results? This cannot be undone.')
    ) {
      clearHistory();
      setHistory([]);
    }
  }

  if (!loaded) return null;

  if (history.length === 0) {
    return (
      <div className="max-w-4xl mx-auto px-6 py-20 text-center">
        <Inbox className="w-12 h-12 text-gray-300 mx-auto mb-4" />
        <h1 className="text-2xl font-semibold mb-2">No results yet</h1>
        <p className="text-gray-600 mb-6 text-sm">Upload a CSV to start auditing domains.</p>
        <Link
          href="/"
          className="inline-block px-5 py-2.5 bg-black text-white rounded-md font-medium text-sm"
        >
          Go to upload
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto px-6 py-10">
      <div className="flex items-start justify-between mb-2 flex-wrap gap-4">
        <div>
          <h1 className="text-3xl font-semibold mb-1">Results</h1>
          <p className="text-gray-600 text-sm">
            {history.length} unique domain{history.length !== 1 ? 's' : ''} audited · showing{' '}
            <span className="font-medium text-gray-900">{filtered.length}</span>
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={handleExport}
            disabled={filtered.length === 0}
            className="px-4 py-2 bg-black text-white rounded-md font-medium hover:bg-gray-800 disabled:bg-gray-300 flex items-center gap-2 text-sm"
          >
            <Download className="w-4 h-4" /> Export ({filtered.length})
          </button>
          <button
            onClick={handleClear}
            className="px-3 py-2 border border-gray-300 text-gray-700 rounded-md font-medium hover:bg-gray-50 flex items-center gap-1.5 text-sm"
            title="Clear all history"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Filter chips */}
      <div className="mt-6 mb-4">
        <div className="text-xs font-medium text-gray-500 uppercase tracking-wide mb-2">
          Filter
        </div>
        <div className="flex flex-wrap gap-2">
          {FILTERS.map((f) => {
            const isActive = activeFilter === f.id;
            return (
              <button
                key={f.id}
                onClick={() => setActiveFilter(f.id)}
                className={`px-3 py-1.5 rounded-full text-sm border transition-colors ${
                  isActive
                    ? 'bg-black text-white border-black'
                    : 'bg-white text-gray-700 border-gray-300 hover:border-gray-500'
                }`}
              >
                {f.label}{' '}
                <span className={isActive ? 'opacity-70' : 'text-gray-400'}>
                  ({counts[f.id]})
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Search */}
      <div className="relative mb-6">
        <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search domain..."
          className="w-full pl-10 pr-4 py-2.5 border border-gray-300 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-black focus:border-transparent"
        />
      </div>

      {/* Table */}
      <div className="border border-gray-200 rounded-lg overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 border-b border-gray-200">
              <tr>
                <Th col="domain" sortBy={sortBy} sortDir={sortDir} onSort={toggleSort}>
                  Domain
                </Th>
                <Th col="da" sortBy={sortBy} sortDir={sortDir} onSort={toggleSort} align="right">
                  DA
                </Th>
                <Th col="pa" sortBy={sortBy} sortDir={sortDir} onSort={toggleSort} align="right">
                  PA
                </Th>
                <Th col="mr" sortBy={sortBy} sortDir={sortDir} onSort={toggleSort} align="right">
                  MR
                </Th>
                <Th col="spam" sortBy={sortBy} sortDir={sortDir} onSort={toggleSort} align="right">
                  Spam
                </Th>
                <Th col="checkedAt" sortBy={sortBy} sortDir={sortDir} onSort={toggleSort} align="right">
                  Checked
                </Th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((r, i) => (
                <tr
                  key={r.domain}
                  className={`${i % 2 === 0 ? 'bg-white' : 'bg-gray-50/40'} border-t border-gray-100`}
                >
                  <td className="px-4 py-2.5 text-gray-900">{r.domain}</td>
                  <td className="px-4 py-2.5 text-right">
                    <Score value={r.da} type="da" />
                  </td>
                  <td className="px-4 py-2.5 text-right">
                    <Score value={r.pa} type="pa" />
                  </td>
                  <td className="px-4 py-2.5 text-right text-gray-600">{r.mr}</td>
                  <td className="px-4 py-2.5 text-right">
                    <Score value={r.spam} type="spam" />
                  </td>
                  <td className="px-4 py-2.5 text-right text-gray-500 text-xs whitespace-nowrap">
                    {formatDate(r.checkedAt)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {filtered.length === 0 && (
          <div className="p-12 text-center text-gray-500 text-sm">
            No domains match the current filter
            {search.trim() && <> and search "{search}"</>}.
          </div>
        )}
      </div>
    </div>
  );
}

function Th({ children, col, sortBy, sortDir, onSort, align }) {
  const isActive = sortBy === col;
  return (
    <th
      onClick={() => onSort(col)}
      className={`px-4 py-3 font-medium text-gray-700 cursor-pointer hover:bg-gray-100 select-none ${
        align === 'right' ? 'text-right' : 'text-left'
      }`}
    >
      <span
        className={`inline-flex items-center gap-1.5 ${
          align === 'right' ? 'flex-row-reverse' : ''
        }`}
      >
        {children}
        {isActive ? (
          sortDir === 'asc' ? (
            <ArrowUp className="w-3 h-3" />
          ) : (
            <ArrowDown className="w-3 h-3" />
          )
        ) : (
          <ArrowUpDown className="w-3 h-3 opacity-30" />
        )}
      </span>
    </th>
  );
}

function Score({ value, type }) {
  if (value === null || value === undefined || value === '') {
    return <span className="text-gray-400">—</span>;
  }
  let className = 'text-gray-700';
  if (type === 'da' || type === 'pa') {
    if (value >= 70) className = 'text-green-700 font-semibold';
    else if (value >= 40) className = 'text-blue-700 font-medium';
    else if (value >= 20) className = 'text-amber-700';
    else className = 'text-red-700';
  } else if (type === 'spam') {
    if (value < 5) className = 'text-green-700';
    else if (value < 8) className = 'text-amber-700';
    else className = 'text-red-700 font-semibold';
  }
  return <span className={className}>{value}</span>;
}

function formatDate(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (isNaN(d.getTime())) return '';
  return (
    d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) +
    ' ' +
    d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
  );
}
