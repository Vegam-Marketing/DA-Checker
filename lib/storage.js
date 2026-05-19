const STORAGE_KEY = 'da_pa_history_v1';

function isBrowser() {
  return typeof window !== 'undefined' && typeof localStorage !== 'undefined';
}

export function getHistory() {
  if (!isBrowser()) return [];
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export function saveHistory(items) {
  if (!isBrowser()) return;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
  } catch (e) {
    console.error('Failed to save history', e);
  }
}

// Merge new items into history, keyed by domain (latest wins).
export function addToHistory(newItems) {
  const existing = getHistory();
  const byDomain = new Map(existing.map((item) => [item.domain, item]));
  for (const item of newItems) {
    if (!item.domain) continue;
    byDomain.set(item.domain, item);
  }
  const merged = Array.from(byDomain.values());
  saveHistory(merged);
  return merged;
}

export function getKnownDomains() {
  return new Set(getHistory().map((h) => h.domain));
}

export function clearHistory() {
  if (!isBrowser()) return;
  localStorage.removeItem(STORAGE_KEY);
}
