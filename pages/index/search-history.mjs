const SEARCH_HISTORY_RETENTION_MONTHS = 3;
export const SEARCH_HISTORY_STORAGE_KEY = 'searchHistory';
export const HOT_SEARCH_CONFIG_KEY = 'shopro.search.hotKeywords';

export function getSearchHistoryCutoff(now = Date.now()) {
  const cutoff = new Date(now);
  const day = cutoff.getDate();
  cutoff.setDate(1);
  cutoff.setMonth(cutoff.getMonth() - SEARCH_HISTORY_RETENTION_MONTHS);
  const lastDayOfMonth = new Date(cutoff.getFullYear(), cutoff.getMonth() + 1, 0).getDate();
  cutoff.setDate(Math.min(day, lastDayOfMonth));
  return cutoff.getTime();
}

export function normalizeSearchHistory(history, now = Date.now()) {
  if (!Array.isArray(history)) {
    return [];
  }

  const cutoff = getSearchHistoryCutoff(now);
  const entries = history
    .filter((item) => item && typeof item === 'object' && !Array.isArray(item))
    .map((item) => ({
      keyword: String(item.keyword || '').trim(),
      searchedAt: Number(item.searchedAt),
    }))
    .filter(
      (item) =>
        item.keyword &&
        Number.isFinite(item.searchedAt) &&
        item.searchedAt >= cutoff &&
        item.searchedAt <= now,
    )
    .sort((left, right) => right.searchedAt - left.searchedAt);

  const seenKeywords = new Set();
  return entries.filter((item) => {
    if (seenKeywords.has(item.keyword)) {
      return false;
    }
    seenKeywords.add(item.keyword);
    return true;
  });
}

export function addSearchHistory(history, keyword, now = Date.now()) {
  const normalizedKeyword = String(keyword || '').trim();
  if (!normalizedKeyword) {
    return normalizeSearchHistory(history, now);
  }

  return [
    { keyword: normalizedKeyword, searchedAt: now },
    ...normalizeSearchHistory(history, now).filter((item) => item.keyword !== normalizedKeyword),
  ];
}

export function saveSearchHistory(storage, keyword, now = Date.now()) {
  if (
    !storage ||
    typeof storage.getStorageSync !== 'function' ||
    typeof storage.setStorageSync !== 'function'
  ) {
    return [];
  }

  const history = addSearchHistory(
    storage.getStorageSync(SEARCH_HISTORY_STORAGE_KEY),
    keyword,
    now,
  );
  storage.setStorageSync(SEARCH_HISTORY_STORAGE_KEY, history);
  return history;
}

export function normalizeHotSearchKeywords(value) {
  let entries = value;
  if (typeof value === 'string') {
    const configValue = value.trim();
    if (!configValue) {
      return [];
    }
    try {
      entries = JSON.parse(configValue);
    } catch {
      entries = configValue.split(/[,，\n]/);
    }
  }
  if (!Array.isArray(entries)) {
    return [];
  }

  const seenKeywords = new Set();
  return entries
    .map((item) => String(item || '').trim())
    .filter((keyword) => {
      if (!keyword || seenKeywords.has(keyword)) {
        return false;
      }
      seenKeywords.add(keyword);
      return true;
    });
}
