// Test-only bridge: run the published Drizzle adapter against Node SQLite.
// Matching OP's JS result contracts does not exercise React Native/JSI or iOS.
import { DatabaseSync } from 'node:sqlite';

const asBinding = (value) => {
  if (value instanceof ArrayBuffer) {
    return new Uint8Array(value);
  }
  if (typeof value === 'boolean') {
    return value ? 1 : 0;
  }
  // Node, OP-SQLite 19 and the legacy iOS JSI adapter bind JS numbers
  // through sqlite3_bind_double; SQLite applies the real column affinity.
  return value ?? null;
};

const asScalar = (value) => {
  if (typeof value === 'bigint') {
    return Number(value);
  }
  if (
    typeof value === 'number' ||
    typeof value === 'string' ||
    value === null ||
    value instanceof Uint8Array
  ) {
    return value;
  }
  throw new Error('Unexpected value from synthetic SQLite fixture');
};

export const createNodeSQLiteDriver = (
  fileName,
  beforeExecute = () => undefined,
  beforeClose = () => undefined,
) => {
  const connection = new DatabaseSync(fileName);
  return {
    execute: async (statement, params = []) => {
      beforeExecute(statement);
      const prepared = connection.prepare(statement);
      const values = params.map(asBinding);
      const returnsRows =
        typeof prepared.columns === 'function'
          ? prepared.columns().length > 0
          : /^\s*(?:select|pragma|explain|with)\b/i.test(statement) ||
            /\breturning\b/i.test(statement);
      if (returnsRows) {
        return {
          rowsAffected: 0,
          rows: prepared
            .all(...values)
            .map((row) =>
              Object.fromEntries(
                Object.entries(row).map(([name, value]) => [name, asScalar(value)]),
              ),
            ),
        };
      }
      const result = prepared.run(...values);
      return {
        rowsAffected: Number(result.changes),
        rows: [],
        insertId: Number(result.lastInsertRowid),
      };
    },
    executeRaw: async (statement, params = []) => {
      beforeExecute(statement);
      const prepared = connection.prepare(statement);
      // Node <=22.15 lacks positional result mode. The synthetic bridge's
      // typed CRUD projections have unique column names on that fallback.
      if (typeof prepared.setReturnArrays === 'function') {
        prepared.setReturnArrays(true);
      }
      const rows = prepared.all(...params.map(asBinding));
      return {
        rowsAffected: 0,
        columnNames:
          typeof prepared.columns === 'function'
            ? prepared.columns().map((entry) => entry.name)
            : Object.keys(rows[0] ?? {}),
        rawRows: rows.map((row) => Object.values(row).map(asScalar)),
      };
    },
    closeAsync: async () => {
      beforeClose();
      connection.close();
    },
  };
};
