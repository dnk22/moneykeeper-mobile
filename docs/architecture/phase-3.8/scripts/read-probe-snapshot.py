"""Read-only SQLite snapshot for the fenced Phase 3.8 synthetic probe."""
import csv
import json
import sqlite3
import sys
from pathlib import Path

database = Path(sys.argv[1]).resolve(strict=True)
output = Path(sys.argv[2])
audit = Path(__file__).resolve().parents[2] / 'phase-3.0/database-contract.tsv'
with audit.open() as stream:
    contract = {(item['table'], item['column']) for item in csv.DictReader(stream, delimiter='\t')}

tables = sorted({table for table, _ in contract})
with sqlite3.connect(database.as_uri() + '?mode=ro', uri=True) as connection:
    connection.execute('PRAGMA query_only=ON')
    accounts = connection.execute('SELECT id, accountName, initialAmount, currency FROM account ORDER BY id').fetchall()
    assert accounts == [
        ('p30-account-a', 'p30-account-a', 125, 'VND'),
        ('p30-account-b', 'p30-account-b', 275, 'VND'),
    ], 'Refusing to snapshot data outside QA-PROBE'
    integrity = connection.execute('PRAGMA integrity_check').fetchall()
    version = connection.execute('PRAGMA user_version').fetchone()[0]
    schema = {table: connection.execute(f'PRAGMA table_info("{table}")').fetchall() for table in tables}
    columns = {(table, row[1]) for table, rows in schema.items() for row in rows
               if row[1] not in ('id', '_changed', '_status')}
    assert integrity == [('ok',)] and version == 1 and columns == contract and len(columns) == 81
    data = {table: connection.execute(f'SELECT * FROM "{table}" ORDER BY id').fetchall() for table in tables}
    counts = {table: len(rows) for table, rows in data.items()}
    assert counts == {'account': 2, 'balance': 9, 'bank': 0, 'contact': 0,
                      'finance_transaction': 6, 'sync_queue': 1, 'transaction_category': 3}
    payload = connection.execute('SELECT recordId, tableName, action, payload FROM sync_queue').fetchone()
    assert payload[:3] == ('p38-transfer', 'finance_transaction', 0)
    assert json.loads(payload[3]) == {'accountId': 'p30-account-a', 'toAccountId': 'p30-account-b',
                                     'amount': -20, 'toAmount': 20, 'fee': 2}
    sql = connection.execute('SELECT type, name, tbl_name, sql FROM sqlite_master ORDER BY type, name').fetchall()
    result = {'integrity': integrity, 'version': version, 'app_columns': len(columns),
              'schema': schema, 'schema_sql': sql, 'counts': counts, 'data': data}
output.write_text(json.dumps(result, sort_keys=True, indent=2) + '\n')
print(json.dumps({key: result[key] for key in ('integrity', 'version', 'app_columns', 'counts')}, sort_keys=True))
