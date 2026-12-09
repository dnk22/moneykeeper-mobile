"""Derive the proposed inventory and grouped edges. The approved source tree is read-only."""
import collections
import csv
from pathlib import Path
import re
import subprocess
import sys

out = Path(sys.argv[1])
base = sys.argv[2] if len(sys.argv) > 2 else 'origin/dev'
paths = subprocess.check_output(
    ['git', 'ls-tree', '-r', '-z', '--name-only', base], text=True
).strip('\0').split('\0')
sources = [p for p in paths if p.startswith('src/')]
edges = list(csv.DictReader((out / 'import-edges.tsv').open(), delimiter='\t'))
outgoing = collections.defaultdict(list)
incoming = collections.defaultdict(list)
for edge in edges:
    outgoing[edge['source']].append(edge)
    incoming[edge['tracked_ios_target']].append(edge)


def write(name, header, rows):
    with (out / name).open('w', newline='') as stream:
        writer = csv.writer(stream, delimiter='\t', lineterminator='\n')
        writer.writerow(header)
        writer.writerows(row[:-1] + [row[-1] if row[-1] != '' else '—'] for row in rows)


def module(owner, rest):
    return f'src/modules/{owner}/{rest}'


def slug(name):
    return re.sub(r'(?<=[a-z0-9])(?=[A-Z])', '-', name).lower()


# Longest matching screen folder wins. A root screen includes its own styles and validation.
screens = {
    'Auth/ForgotPassword': ('auth', 'forgot-password', 'ForgotPassword'),
    'Auth/SignIn': ('auth', 'sign-in', 'SignIn'),
    'Auth/SignUp': ('auth', 'sign-up', 'SignUp'),
    'Onboarding': ('onboarding', 'onboarding', 'Onboarding'),
    'Dashboard/WidgetSettings': ('dashboard', 'widget-settings', 'WidgetSettings'),
    'Dashboard': ('dashboard', 'dashboard', 'Dashboard'),
    'account/AccountDashboard': ('account', 'account-dashboard', 'AccountDashboard'),
    'account/AddAccount': ('account', 'add-account', 'AddAccount'),
    'account/Savings': ('account', 'savings', 'Savings'),
    'transaction/AddTransaction': ('transaction', 'add-transaction', 'AddTransaction'),
    'transaction/TransactionHistory/NormalAccount': ('transaction', 'transaction-history/normal-account', 'NormalAccountHistory'),
    'transaction/TransactionHistory/CreditCardAccount': ('transaction', 'transaction-history/credit-card-account', 'CreditCardAccountHistory'),
    'transaction/TransactionCategory/ExpenseIncomeTab': ('category', 'expense-income', 'ExpenseIncomeCategory'),
    'transaction/TransactionCategory/LendAndBorrowTab': ('category', 'lend-borrow', 'LendBorrowCategory'),
    'transaction/TransactionCategory/ParentList': ('category', 'parent-list', 'ParentCategoryList'),
    'transaction/TransactionCategory/IconSelect': ('category', 'icon-select', 'CategoryIconSelect'),
    'transaction/TransactionCategory/Update': ('category', 'update-category', 'UpdateCategory'),
    'Report/ExpenseIncome': ('report', 'expense-income', 'ExpenseIncomeReport'),
    'Report/FinancialStatement': ('report', 'financial-statement', 'FinancialStatement'),
    'Report/DebtLoan/Detail': ('report', 'debt-loan/detail', 'DebtLoanDetail'),
    'Report/DebtLoan': ('report', 'debt-loan/summary', 'DebtLoanSummary'),
    'Report': ('report', 'report-dashboard', 'ReportDashboard'),
    'Settings/Appearance': ('settings', 'appearance', 'Appearance'),
    'Settings': ('settings', 'settings', 'Settings'),
    'common/BankList': ('bank', 'bank-list', 'BankList'),
    'common/Contact': ('contact', 'contact-list', 'ContactList'),
    'common/Notifications': ('dashboard', 'notifications', 'Notifications'),
}
phase = dict(auth='3.6', onboarding='3.6', dashboard='3.5', report='3.5',
             account='3.4', transaction='3.4', balance='3.4',
             settings='3.3', bank='3.3', contact='3.3', category='3.3')
local = {'account.ts':'account', 'balance.ts':'balance', 'banks.ts':'bank',
         'categories.ts':'category', 'contacts.query.ts':'contact', 'report.ts':'report',
         'report.query.ts':'report', 'transactions.ts':'transaction'}
remote = {'accounts.ts':'account', 'transactions.ts':'transaction', 'appSettings.ts':'settings', 'categories.ts':'category'}
static = {
    'App.tsx': ('3.6', 'app/App.tsx', 'Composition and native AppRegistry entry'),
    'navigation/components/CategoryHeaderRight.tsx': ('3.3', 'modules/category/components/CategoryHeaderRight.tsx', 'Category stack action'),
    'services/auth/AuthProvider.tsx': ('3.6', 'app/providers/AuthProvider.tsx|app/contracts/auth-context.ts', 'Split context consumer contract from provider and workflow'),
    'services/auth/session.ts': ('3.6', 'app/workflows/auth-session.ts', 'Preserve serial identity, readiness, cleanup, toast and generation behavior'),
    'services/auth/session.test.ts': ('3.6', 'app/workflows/auth-session.test.ts', 'Move integration test and retarget mocks together'),
    'services/auth/index.ts': ('3.2', 'core/http/auth-token-storage.ts', 'Existing Keychain token helper for Axios, independent of Firebase session'),
    'services/firebase/appInit.ts': ('3.6', 'app/bootstrap/firebase-data-source.ts|modules/bank/repositories/remote/bank.repository.ts', 'Keep initializer assembly and extract default/user bank reads; reuse existing owner repositories'),
    'services/firebase/index.ts': ('3.2–3.6', 'core/firebase/index.ts|modules/auth/services/index.ts', 'Replace mixed barrel with controlled exports as coupled auth implementation is extracted'),
    'services/firebase/profile-onboarding.ts': ('3.6', 'modules/auth/utils/profile-onboarding.ts', 'Preserve profile normalization'),
    'services/firebase/profile-onboarding.test.ts': ('3.6', 'modules/auth/utils/profile-onboarding.test.ts', 'Preserve normalization tests'),
    'services/firebase/services/auth.ts': ('3.6', 'core/firebase/auth-client.ts|modules/auth/services/auth.service.ts', 'Split raw Firebase operations from profile/settings provisioning without reordering'),
    'services/firebase/services/database.ts': ('3.6', 'core/firebase/database-client.ts', 'Remove provisioning-service dependency by using technical auth UID'),
    'services/firebase/services/user.ts': ('3.6', 'modules/auth/repositories/remote/user-profile.repository.ts', 'Firebase profile paths and payloads'),
    'services/firebase/services/notification.ts': ('3.2', 'core/notifications/notification.remote.ts', 'Cloud notification helper retained separately'),
    'services/firebase/demo': ('3.2', 'core/firebase/demo', 'Extensionless examples retained; static non-use is not deletion evidence'),
    'services/axios/demo': ('3.2', 'core/http/demo', 'Extensionless examples retained; static non-use is not deletion evidence'),
    'services/api/accounts/index.ts': ('3.4', 'modules/account/services/account.service.ts|app/workflows/delete-account.workflow.ts', 'Keep account operations; extract only cross-module deletion after parity tests'),
    'services/api/accounts/docs.md': ('3.4', 'modules/account/services/docs.md', 'Move workflow notes with implementation and update path references'),
    'services/api/banks.ts': ('3.3', 'modules/bank/services/bank.service.ts', 'Bank business workflow'),
    'services/api/contacts.ts': ('3.3', 'modules/contact/services/contact.service.ts', 'Existing local contact orchestration'),
    'features/common/Contact/index.tsx': ('3.3', 'modules/contact/screens/contact-list/ContactListScreen.tsx|modules/contact/repositories/device/contact.repository.ts', 'Extract Contacts permission and device-list calls only; preserve picker/UI flow and local contact service'),
    'services/api/transactions/index.ts': ('3.4', 'modules/transaction/services/transaction.service.ts', 'Preserve public transaction operations; account deletion calls the distinct local repository'),
    'services/api/transactions/helpers.ts': ('3.4', 'modules/transaction/services/transaction.helpers.ts', 'Preserve helper call order and payloads'),
    'services/api/transactionsCategory/index.ts': ('3.3', 'modules/category/services/category.service.ts', 'Category business mutations'),
    'services/api/app.ts': ('3.3', 'modules/settings/services/onboarding-settings.service.ts', 'Existing settings update wrapper used by auth workflow'),
    'services/api/user.ts': ('3.6', 'modules/auth/services/user-profile.service.ts', 'Existing status wrapper, preserve result semantics'),
    'services/initialization/helper.ts': ('3.6', 'app/bootstrap/initialize-app-data.ts', 'Ownership and initializer coordination'),
    'services/initialization/helper.test.ts': ('3.6', 'app/bootstrap/initialize-app-data.test.ts', 'Retarget mocks to actual moved dependencies'),
    'services/initialization/index.ts': ('3.6', 'app/bootstrap/index.ts', 'Keep initialization service entry'),
    'services/initialization/initializer.ts': ('3.6', 'app/bootstrap/initializer.ts', 'Preserve banks, categories, accounts/transactions/balances and readiness sequence'),
    'services/initialization/stage.ts': ('3.6', 'app/bootstrap/initialization-stage.ts', 'Keep progress stage contract and messages'),
    'services/initialization/types.ts': ('3.6', 'app/bootstrap/initialization.types.ts', 'Bootstrap data-source contract'),
    'services/notifications/account.ts': ('3.4', 'modules/account/services/account-notifications.service.ts', 'Credit-card reminders, preserve current enablement and notification IDs'),
    'services/notifications/notifee.ts': ('3.2', 'core/notifications/notifee.service.ts', 'Class wrapper, preserve existing operations and notification semantics'),
    'share/notifee/index.ts': ('3.2', 'core/notifications/notifee-functions.ts', 'Function wrapper retained independently pending parity'),
    'share/requestPermission/index.ts': ('3.2', 'core/permissions/index.ts', 'Native runtime permissions wrapper'),
    'share/dimensions/index.ts': ('3.1', 'ui/utils/dimensions/index.ts|app/navigation/constants/bottom-bar.constants.ts|modules/transaction/constants/transaction-history.dimensions.ts', 'Split scaling and modal geometry, bottom-bar sizes and transaction history row geometry by consumers'),
    'store/state.test.ts': ('3.6', 'app/store/state.test.ts', 'Cross-store reset/persist integration, retarget MMKV mock and stores'),
    'database/querying/index.tsx': ('3.3–3.5', 'modules/account/repositories/index.ts|modules/balance/repositories/index.ts|modules/contact/repositories/index.ts|modules/report/repositories/index.ts|modules/transaction/repositories/index.ts|core/sync/index.ts', 'Replace mixed query barrel with owner exports and migrate consumers before removing it'),
    'database/querying/syncQueue.ts': ('3.2', 'core/sync/queue.repository.ts', 'Keep queue actions, serialized shape and query behavior'),
    'database/sync/index.ts': ('3.2', 'core/sync/sample-sync.ts', 'Retain sample behavior and document lack of active registration'),
    'database/types.ts': ('3.3–3.6', 'modules/account/types/account.types.ts|modules/transaction/types/transaction.types.ts|modules/category/types/category.types.ts|modules/bank/types/bank.types.ts|modules/contact/types/contact.types.ts|modules/balance/types/balance.types.ts|modules/auth/types/user.types.ts', 'Preserve exact data shapes and enum values; keep model-only technical types in Core if actual use emerges'),
    'utils/constants/account.ts': ('3.3–3.4', 'modules/account/constants/account.constants.ts|modules/bank/constants/bank.constants.ts', 'Account enum, type list, defaults and helper stay together; BANK_TYPE belongs to bank'),
    'utils/constants/index.ts': ('3.1–3.7', 'core/utils/calendar.constants.ts|core/utils/operation.constants.ts|core/http/base-url.constants.ts|ui/utils/palette.constants.ts|modules/category/constants/category.constants.ts|modules/transaction/constants/transaction-type.constants.ts|modules/report/constants/report-view.constants.ts', 'Split existing constants by symbol; review CREATE_MODE consumers before removing the legacy barrel'),
    'utils/constants/transactions.ts': ('3.4', 'modules/transaction/constants/transactions.constants.ts', 'Preserve transaction/menu constants and approved category public dependency'),
    'utils/constants/api.ts': ('3.2', 'core/http/api.constants.ts', 'Technical API/token keys'),
    'utils/constants/messages.ts': ('3.2', 'core/http/messages.constants.ts', 'HTTP/API messages retain existing values'),
    'utils/data/transactionCategory.default.ts': ('3.3', 'modules/category/data/transaction-category.default.ts', 'Preserve default IDs, order and classification'),
    'utils/algorithm/index.ts': ('3.1–3.5', 'core/utils/algorithm.ts|core/utils/firebase-payload.ts|modules/account/utils/account-grouping.ts|modules/transaction/utils/transaction-history.ts|modules/report/utils/report-totals.ts', 'Partition pure lookups/sort/normalize, payload conversion, account grouping, transaction/statement grouping and report totals'),
    'utils/system/index.ts': ('3.1', 'ui/utils/system.ts', 'Generic toast and haptics presentation'),
    'utils/types/index.ts': ('3.1–3.5', 'core/types/utility.types.ts|modules/transaction/types/history.types.ts|modules/report/types/debt-loan.types.ts', 'CustomOmit, grouped transaction and statement types, debt/loan result contracts'),
    'utils/types/request.type.ts': ('3.2–3.6', 'core/types/response.types.ts|modules/report/types/debt-loan-request.types.ts|modules/bank/types/bank-request.types.ts|modules/transaction/types/transaction-request.types.ts', 'Retain response, debt/person, bank search and transaction menu shapes'),
    'utils/types/auth.ts': ('3.6', 'modules/auth/types/auth.types.ts', 'Preserve login/signup input types'),
    'utils/types/env.d.ts': ('3.2', 'core/types/env.d.ts', 'Retarget tsconfig typeRoots and preserve @env declaration'),
}
phase_risk = {'3.1':'Metro/UI, assets and placement', '3.2':'native contracts, JSI and persisted keys',
              '3.3':'settings and picker parity', '3.4':'financial/queue parity',
              '3.5':'report/watch UI parity', '3.6':'session/bootstrap/navigation parity',
              '3.7':'boundary and alias cleanup'}


def classify(src):
    rel = src.removeprefix('src/')
    if rel in static:
        return static[rel]
    if rel.startswith('resources/'):
        return '3.1–3.7', rel, 'Retain resources path; update imports only when the dependency owner moves'
    if rel.startswith('database/querying/'):
        name = Path(rel).name
        owner = local[name]
        dest = 'report.query.ts' if name == 'report.query.ts' else f'{owner}.repository.ts'
        return phase[owner], f'modules/{owner}/repositories/local/{dest}', 'Preserve query contracts, SQL, result shape and Watermelon model use'
    if rel.startswith('services/firebase/db/'):
        owner = remote[Path(rel).name]
        return phase[owner], f'modules/{owner}/repositories/remote/{owner}.repository.ts', 'Existing Firebase access; preserve paths and payloads'
    if rel.startswith('features/'):
        inside = rel.removeprefix('features/')
        if inside.startswith(('common/AppLoading/', 'common/BlurScreen/')):
            return '3.6', inside.replace('common/', 'app/components/', 1), 'Application shell overlay'
        owner_stores = {'Auth':'auth', 'account':'account', 'transaction':'transaction', 'transaction/TransactionCategory':'category', 'Report/FinancialStatement':'report', 'Settings':'settings'}
        for prefix, owner in owner_stores.items():
            if inside.startswith(prefix + '/store/'):
                return phase[owner], f'modules/{owner}/store/' + inside.split('/store/', 1)[1], 'Preserve exact store API, hydration and persistence'
        if inside.startswith('Dashboard/Widgets/'):
            return '3.5', inside.replace('Dashboard/Widgets/', 'modules/dashboard/components/widgets/', 1), 'Dashboard widgets and local composition'
        if inside.startswith('transaction/TransactionCategory/'):
            remain = inside.split('TransactionCategory/', 1)[1]
            if '/' not in remain:
                return '3.3', f'modules/category/constants/{remain}', 'Category configuration'
        if inside.startswith('transaction/TransactionHistory/HeaderBarConfig/'):
            return '3.4', inside.replace('transaction/TransactionHistory/', 'modules/transaction/components/', 1), 'Shared transaction history presentation'
        if inside in ('Report/Card.tsx', 'Dashboard/constants.ts', 'Settings/constants.ts'):
            owner = inside.split('/')[0].lower()
            return phase[owner], f'modules/{owner}/' + ('components/' if inside.endswith('Card.tsx') else 'constants/') + Path(inside).name, 'Module-level component or registry'
        for prefix in sorted(screens, key=len, reverse=True):
            if inside.startswith(prefix + '/'):
                owner, folder, component = screens[prefix]
                rest = inside[len(prefix) + 1:]
                if rest == 'index.tsx':
                    rest = component + 'Screen.tsx'
                if inside == 'account/AddAccount/hooks.tsx':
                    rest = 'hooks/useAccountForm.tsx'
                return phase[owner], f'modules/{owner}/screens/{folder}/{rest}', 'Screen implementation or colocated support; preserve routes, internal imports and test mocks'
        raise ValueError(src)
    for prefix, (placement, stage, reason) in {
        'components/': ('ui/components/', '3.1', 'Reusable presentation; verify business imports as listed in graph'),
        'libs/custom-keyboard/': ('ui/keyboard/', '3.1', 'Custom keyboard provider/portal/hooks'),
        'navigation/': ('app/navigation/', '3.6', 'Application navigation, contracts or registry; preserve names, parameters and deep links'),
        'database/': ('core/database/', '3.2', 'Physical database registration, schema and migrations; preserve the Babel legacy-decorator override'),
        'services/storage/': ('core/storage/', '3.2', 'Existing MMKV singleton, stored keys and Zustand adapter'),
        'services/axios/': ('core/http/', '3.2', 'Technical HTTP implementation'),
        'services/firebase/': ('core/firebase/', '3.2', 'Technical Firebase configuration or error/timeout contract'),
        'store/': ('app/store/', '3.6', 'Application store and reset orchestration'),
        'utils/': ('core/utils/', '3.1', 'Pure generic utility'),
    }.items():
        if not rel.startswith(prefix):
            continue
        rest = rel[len(prefix):]
        if rel.startswith('navigation/components/') and not rest.startswith('components/MainBottomBar/'):
            if rest.count('/') == 1:
                return '3.1', 'ui/navigation/' + Path(rest).name, 'Reusable navigation visual component'
        if rel.startswith('navigation/stacks/SharedStacks/') and Path(rel).name != 'index.tsx':
            return '3.6', 'app/navigation/registry/' + Path(rel).name, reason
        return stage, placement + rest, reason
    raise ValueError(src)


def kind(file):
    if file.endswith('.d.ts'):
        return 'declaration'
    if re.search(r'\.test\.[jt]sx?$|/__tests__/', file):
        return 'test'
    if file.endswith('.md'):
        return 'documentation'
    if file.endswith('/demo'):
        return 'extensionless example'
    if '/Notifications/' in file and '/common/' in file:
        return 'registered placeholder'
    if Path(file).name.startswith('index.'):
        return 'entry/barrel'
    return 'source'


def owner(target):
    segments = target.split('/')
    if segments[1] == 'modules':
        return segments[2]
    return segments[1]


def current(file):
    parts = file.split('/')
    if parts[0] != 'src':
        return '@entry/config'
    if len(parts) == 2:
        return 'src entry'
    if parts[1] == 'features':
        return '/'.join(parts[1:4] if parts[2] == 'common' or parts[2:4] == ['transaction', 'TransactionCategory'] else parts[1:3])
    if parts[1] in ('services', 'database', 'share', 'utils'):
        return '/'.join(parts[1:3])
    return parts[1]


nonassets = [p for p in sources if not p.startswith('src/assets/')]
mapped, forward, collisions = [], {}, collections.defaultdict(list)
for src in nonassets:
    stage, dest, reason = classify(src)
    targets = ['src/' + item for item in dest.split('|')]
    forward[src] = targets
    for target in targets:
        collisions[target.casefold()].append((src, target))
    action = ('KEEP' if targets == [src] else 'MOVE_SPLIT' if len(targets) > 1
              else 'REVIEW_RETAIN' if kind(src) in ('extensionless example', 'registered placeholder') or src.endswith('/database/sync/index.ts')
              else 'MOVE_RENAME' if Path(src).name != Path(targets[0]).name else 'MOVE')
    imports = sorted({e['tracked_ios_target'] or e['specifier'] for e in outgoing[src]})
    consumers = sorted({e['source'] + ':' + e['line'] for e in incoming[src]})
    context = ('Needs symbol-level cutover and explicit overlap review' if len(targets) > 1
               else 'Explicit screen entry; preserve route, style and test exports' if targets[0].endswith('Screen.tsx')
               else phase_risk.get(stage, 'Cross-phase legacy callers and alias lifetime'))
    mapped.append([src, kind(src), ' | '.join(targets), ' | '.join(sorted({owner(t) for t in targets})),
                   stage, action, reason, ' | '.join(consumers), ' | '.join(imports), context])
assertlen = len(set(row[0] for row in mapped))
assert assertlen == len(nonassets) == len(mapped)
assert all(Path(src).exists() for src in nonassets)
write('file-mapping.tsv', ['source', 'kind', 'destinations', 'owners', 'phase', 'action', 'rationale',
                           'consumers_with_lines', 'imports_and_assets', 'risk'], mapped)
write('retained-assets.tsv', ['path', 'kind', 'action', 'observed_consumers'],
      [[src, 'registry' if re.search(r'\.[jt]sx?$', src) else 'asset', 'KEEP', ' | '.join(sorted({e['source'] + ':' + e['line'] for e in incoming[src]}))]
       for src in sources if src.startswith('src/assets/')])
write('destination-overlaps.tsv', ['casefold_destination', 'original_source', 'proposed_destination'],
      [[key, source, target] for key, entries in sorted(collisions.items()) if len(entries) > 1
       for source, target in entries])
write('inventory-counts.tsv', ['scope', 'group', 'count'],
      [['repository', 'tracked', len(paths)], ['src', 'all', len(sources)], ['src', 'assets', len(sources)-len(nonassets)],
       ['src', 'mapped', len(nonassets)]] +
      [[scope, group, count] for scope, grouping in (
          ('repository tree', [p.split('/')[0] for p in paths]),
          ('src group', [current(p) for p in sources]),
          ('kind', [r[1] for r in mapped]),
          ('phase/action', [r[4] + ' ' + r[5] for r in mapped]),
          ('target owner (primary)', [owner(forward[r[0]][0]) for r in mapped]))
       for group, count in sorted(collections.Counter(grouping).items())])

counts = collections.Counter()
witnesses = {}
for edge in edges:
    source, target, mode = edge['source'], edge['tracked_ios_target'], edge['mode']
    if not target or edge['scope'] != 'production' or edge['resolution'] not in ('local', 'case-mismatch', 'asset'):
        continue
    actual = ('actual', current(source), current(target), mode)
    if actual[1] != actual[2]:
        counts[actual] += 1
        witnesses.setdefault(actual, f"{source}:{edge['line']} → {target}")
    projected_source = forward.get(source, [source])
    projected_target = forward.get(target, [target])
    # Preserve every possible owner on a split. This is an upper bound, not a measured edge.
    certainty = 'projected-split-candidate' if len(projected_source) > 1 or len(projected_target) > 1 else 'projected'
    for left in sorted({owner(item) if item.startswith('src/') else '@entry/config' for item in projected_source}):
        for right in sorted({owner(item) if item.startswith('src/') else '@entry/config' for item in projected_target}):
            if left == right:
                continue
            key = certainty, left, right, mode
            counts[key] += 1
            witnesses.setdefault(key, f"{source}:{edge['line']} → {target}")
write('group-edges.tsv', ['graph', 'from', 'to', 'mode', 'edge_count', 'representative_current_edge'],
      [list(key) + [counts[key], witnesses[key]] for key in sorted(counts)])
print(f'{len(paths)} repository files, {len(sources)} src files, {len(mapped)} mapped, {sum(len(v)>1 for v in collisions.values())} shared destinations')
