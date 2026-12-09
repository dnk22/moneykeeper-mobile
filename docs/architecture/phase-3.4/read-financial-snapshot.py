import csv
import json
import sqlite3
import sys
from pathlib import Path

db, output = map(Path, sys.argv[1:])
con = sqlite3.connect(db.resolve().as_uri() + '?mode=ro', uri=True)
with open('docs/architecture/phase-3.0/database-contract.tsv') as f:
    contract = list(csv.DictReader(f, delimiter='\t'))
tables = sorted({entry['table'] for entry in contract})
schema = {table: list(con.execute(f'PRAGMA table_info("{table}")')) for table in tables}
columns = {(table, row[1]) for table, rows in schema.items() for row in rows
           if row[1] not in ('id', '_changed', '_status')}
assert columns == {(item['table'], item['column']) for item in contract}
assert len(columns) == 81
integrity = con.execute('PRAGMA integrity_check').fetchone()[0]
version = con.execute('PRAGMA user_version').fetchone()[0]
assert integrity == 'ok' and version == 1
statements = {
    'accounts': 'SELECT id, accountName, initialAmount, currency, isActive, sortOrder, _status FROM account ORDER BY id',
    'transactions': 'SELECT id, accountId, toAccountId, amount, toAmount, fee, categoryId, transactionType, recordAt, _status FROM finance_transaction ORDER BY id',
    'balances': 'SELECT id, transactionId, accountId, openAmount, movementAmount, closingAmount, dateRecord, _id, _status FROM balance ORDER BY id',
    'categories': 'SELECT id, useCount, lastUseAt, _status FROM transaction_category ORDER BY id',
    'queue': 'SELECT id, recordId, tableName, payload, action FROM sync_queue ORDER BY id',
}
data = {name: list(con.execute(sql)) for name, sql in statements.items()}
state = {
    'integrity': integrity,
    'version': version,
    'app_columns': len(columns),
    'schema': schema,
    'create_sql': list(con.execute("SELECT type, name, tbl_name, sql FROM sqlite_master ORDER BY type, name")),
    'counts': {table: con.execute(f'SELECT count(*) FROM "{table}"').fetchone()[0] for table in tables},
    'data': data,
}
output.write_text(json.dumps(state, indent=2, sort_keys=True) + '\n')
print(json.dumps({key: value for key, value in state.items() if key not in ('schema', 'create_sql')}, sort_keys=True))
