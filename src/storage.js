// localStorage that keeps working when it is blocked or full: a value that could not be saved lives in memory and
// wins over whatever older value is still stored. It lasts until the page is closed.

/** getStore returns localStorage; it is a function because just reading the property can throw. */
export function createStorage(getStore) {
  const unsaved = new Map();
  return {
    get(key) {
      if (unsaved.has(key)) return unsaved.get(key);
      try { return getStore().getItem(key) ?? ''; } catch { return ''; }
    },
    set(key, value) {
      try { getStore().setItem(key, value); unsaved.delete(key); } catch { unsaved.set(key, value); }
    },
  };
}
