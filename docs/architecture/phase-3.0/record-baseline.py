"""Convert raw tsc output to a sanitized inventory and extract the WatermelonDB column contract."""
import csv
from pathlib import Path
import re
import sys

log = Path(sys.argv[1])
out = Path(sys.argv[2])
root = str(Path.cwd())


def clean(value):
    value = value.replace(root + '/', '')
    value = re.sub(r'https?://[^\s\'"]+', '<url>', value)
    value = re.sub(r'[\w.+-]+@[\w.-]+\.[A-Za-z]{2,}', '<email>', value)
    value = re.sub(r'\b[A-Za-z0-9_=-]{40,}\b', '<opaque>', value)
    return ' '.join(value.split())


def write(name, headings, rows):
    with (out / name).open('w', newline='') as stream:
        writer = csv.writer(stream, delimiter='\t', lineterminator='\n')
        writer.writerow(headings)
        writer.writerows(rows)


records = []
for line in log.read_text().splitlines():
    diagnostic = re.match(r'^(.*?)\((\d+),(\d+)\): error (TS\d+): (.*)$', line)
    if diagnostic:
        file, number, column, code, message = diagnostic.groups()
        context = ''
        if file.startswith('src/') and Path(file).is_file():
            context = Path(file).read_text().splitlines()[int(number) - 1].strip()
            context = re.sub(r"""(['"`])[^'"\x60]*\1""", '<literal>', context)
        records.append([clean(file), number, column, code, clean(message), clean(context) or '—'])
    elif records and line.startswith(' '):
        records[-1][4] += ' | ' + clean(line)
write('typescript-baseline.tsv', ['file', 'line', 'column', 'code', 'diagnostic', 'source_context'], records)

constants = dict(re.findall(r"export const (\w+) = '([^']+)';", Path('src/database/constants.ts').read_text()))
schema = Path('src/database/schema/index.ts')
table = None
columns = []
for number, line in enumerate(schema.read_text().splitlines(), 1):
    symbol = re.search(r'name: ([A-Z_]+),', line)
    if symbol:
        table = symbol[1]
    for match in re.finditer(r"\{\s*name: '([^']+)', type: '([^']+)'([^}]*)\}", line):
        name, kind, flags = match.groups()
        columns.append([constants[table], table, name, kind, 'isOptional: true' in flags,
                        'isIndexed: true' in flags, str(schema), number])
write('database-contract.tsv', ['table', 'constant', 'column', 'type', 'optional', 'indexed', 'source', 'line'], columns)
print(f'{len(records)} TypeScript diagnostics; {len(columns)} WatermelonDB application columns')
