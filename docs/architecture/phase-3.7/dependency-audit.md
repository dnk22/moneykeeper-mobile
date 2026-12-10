# Phase 3.7 dependency audit

Run from the repository root after staging the source and configuration snapshot. The scanner verifies that relevant working files match the Git index and writes only to the supplied directory.

```sh
OUT=$(mktemp -d)
node docs/architecture/phase-3.7/scan-imports.cjs "$OUT"
node --test docs/architecture/phase-3.7/verify-scanner.cjs
```

| Scanner and snapshot | All edges | Local | Resolved external | Missing external | Assets | Unresolved local |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Phase 3.4 scanner, reviewed tree | 2,670 | 1,729 | 757 | Unclassified | 184 | 0 |
| Phase 3.4 scanner, cleanup | 2,670 | 1,729 | 757 | Unclassified | 184 | 0 |
| Phase 3.7 scanner, cleanup | 2,683 | 1,732 | 766 | 1 | 184 | 0 |

The old scanner's before and after edge inventories match exactly. The 13 additional rows in the new scanner are type and value edges split from existing mixed statements. Every source/line/syntax/specifier tuple is present in both inventories. The resolver records `react-native-localization` as missing rather than treating it as an external package success. Its current registry has no tracked incoming import edge, and its TypeScript diagnostic predates cleanup.

The new scanner detects legacy alias names and relative references into removed paths independently of `tsconfig.json`, including the extensionless legacy App path. It handles literal import, export, CommonJS and Jest references and flags computed references for manual review. It distinguishes declarations, ambient modules, assets, packages, casing and potentially ambiguous platform candidates. Static results show zero obsolete path or alias references, casing mismatches, ambiguous platform candidates and nonliteral references. The Node test fixture exercises removed aliases after deleting them from TS paths, including a type export and a synthetic computed import.

### Corrective check for active alias casing

The reviewed scanner could classify `Modules/auth/store` as `missing-package` because local alias recognition required an exact prefix match. The corrected scanner recognizes wrong-case spellings of all six approved aliases, preserves the original specifier in the inventory and reports the expected alias and tracked target where available. With a missing target, the edge remains `unresolved-local` and the boundary report records both unresolved-local and casing violations. Target lookup uses paths from the Git index, so filesystem case handling does not suppress the finding.

The fixture with all six aliases configured failed against the reviewed scanner and passed after the correction. It verifies the edge and boundary rows for correct casing, wrong-case prefixes and path components, an absent target, a removed legacy alias and an isolated external package. It exercises imports, type re-exports, CommonJS and dynamic imports. Two final scans of the real tree produced identical files that also match all four reviewed TSVs byte-for-byte. All 2,683 real-source edges retain their reviewed classification, including the inherited `react-native-localization` gap.

[Strong components](strong-components.tsv) contains no runtime, type-only or combined mixed cycle. The Firebase cycle removed in 3.6 remains absent. [Boundary findings](boundary-findings.tsv) contains no violations. It records 79 approved App contract edges from modules, including test and type edges. These use Auth context, route constants/types, the narrow navigation helper or App loading state. No Core reverse dependency or prohibited shared UI edge was found. Resource dependencies stay within the resource tree and existing infrastructure. The DynamicIsland animation imports shared UI dimensions, a retained presentation dependency. The package gap is recorded separately.

## Public interfaces

The [cross-module inventory](cross-module-dependencies.tsv) has 88 edges through public entry files and five retained leaf edges. [Public entries](public-entries.tsv) inventories 70 re-export entry files, with type and runtime exports distinguished. No service entry reaches a screen via its recorded runtime dependency graph. Some module roots and sub-entries expose the same types or constants for existing consumers. No new barrel, shim or initialization dependency is introduced by cleanup. Existing service and remote repository entries may reach technical Firebase during module initialization as before.

| Retained leaf interface | Consumer and scope |
| --- | --- |
| Settings remote repository `appSettingsFb` | Auth provisioning and Account toolbar use the explicit remote operation. This avoids a broad Settings barrel. |
| Settings defaults | Auth provisioning reads the same defaults directly. Its test mocks the same leaf. |
| Settings service `updateCategoriesConfig` | Category MostAndRecent uses the narrow Settings mutation. |

The runtime graph ignores test/configuration edges and approximates TS import elision with the installed compiler. It does not reproduce Metro's full asset/conditional package resolver, detect hidden dependencies inside arbitrary code, or prove that an entry is reached in a native session. Ambient module matching uses tracked declaration names. External resolution checks TypeScript and installed Node package metadata. A missing optional package requires context before it can be called a regression. Docs, native build files and JSON runtime configuration are covered separately by tracked text/scope checks and Metro/native validation. Type or mixed cycles are reported separately from runtime cycles.
