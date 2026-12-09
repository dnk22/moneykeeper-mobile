"""Normalize generated IDs from two independent synthetic fixture runs."""
import json
import sys
from pathlib import Path

state = json.loads(Path(sys.argv[1]).read_text())
data = state['data']
account_names = {row[0]: row[1] for row in data['accounts']}
transaction_labels = {row[0]: (row[8], row[3], row[9]) for row in data['transactions']}
assert len(set(transaction_labels.values())) == len(transaction_labels)
account = account_names.get
transaction = transaction_labels.get
data['accounts'] = sorted(row[1:] for row in data['accounts'])
data['transactions'] = sorted([
    transaction(row[0]), account(row[1]), account(row[2]), *row[3:],
] for row in data['transactions'])
data['balances'] = sorted([
    row[2] and account(row[2]), row[7], transaction(row[1]), *row[3:7], row[8],
] for row in data['balances'])
data['categories'] = [[row[0], row[1], bool(row[2]), row[3]] for row in data['categories']]
data['queue'] = sorted([
    transaction(row[1]), row[2], json.loads(row[3]), row[4],
] for row in data['queue'])
print(json.dumps(state, sort_keys=True, indent=2))
