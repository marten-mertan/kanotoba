// Minimal D1-compatible adapter over node:sqlite (Node 22.5+), used to run the Worker against a real
// SQLite database in tests. Mirrors the parts of the D1 API the Worker uses: prepare/bind/first/all.
export async function loadSqlite() {
  try {
    const { DatabaseSync } = await import("node:sqlite");
    return DatabaseSync;
  } catch {
    return null;
  }
}

export function createD1(db) {
  return {
    prepare(sql) {
      let params = [];
      return {
        bind(...values) { params = values; return this; },
        async first() {
          const row = db.prepare(sql).get(...params);
          return row ? { ...row } : null;
        },
        async all() {
          return { results: db.prepare(sql).all(...params).map((row) => ({ ...row })) };
        },
      };
    },
  };
}
