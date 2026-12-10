# iOS Release build and runtime

Each build used its own detached checkout and DerivedData on the arm64 host described in [environment](environment.md). Both used the real `index.js` and matching tracked native configuration.

```sh
yarn react-native bundle --platform ios --dev false --entry-file index.js \
  --unstable-transform-profile hermes-stable --max-workers 2 \
  --bundle-output "$OUT/main.jsbundle" --assets-dest "$OUT/assets"
node_modules/hermes-compiler/hermesc/osx-bin/hermesc -O -emit-binary \
  -out "$OUT/main.hbc" "$OUT/main.jsbundle"
xcodebuild -workspace ios/moneykeeper.xcworkspace -scheme moneykeeper \
  -configuration Release -sdk iphonesimulator -destination 'generic/platform=iOS Simulator' \
  -derivedDataPath "$OUT/derived-clean" ARCHS=arm64 CODE_SIGNING_ALLOWED=NO build
```

The standalone production Metro and Hermes commands both exited 0 on B/C. Metro reported copying 117 asset entries per run. The app-native build also generated Hermes bytecode v99. The first two native build attempts exposed missing ignored setup output in the isolated checkouts, first `ios/build/generated`, then `ios/build/rncore-facades`. Local copies of the existing outputs restored the expected inputs. The tracked native project, Pods lock and dependencies stayed frozen.

| App | Executable architecture | Bundle ID and build | Standalone HBC SHA-256 | Installed Release HBC SHA-256 |
| --- | --- | --- | --- | --- |
| B | arm64 | `org.native.moneykeeper`, build 1 | `a1d31b38146c4987ec41c1348b270d74943f49591d014d7dfe49049653c47a1d` | `42328c7a7d9b947d997ff23f66b51a259bbbf5937fb7df478ad8e32fd5f44ace` |
| C | arm64 | `org.native.moneykeeper`, build 1 | `50a5848c91c029635a01f7c3a280d29bc1bfbd7b6fd99d0080f0470dd1d66694` | `b1f5f43667005b81ef933d6b0b61add691d4edeac480bb823faf962085d3b96e` |

Both installed Release bytecode files matched their corresponding app products byte-for-byte. `codesign -d --entitlements :-` printed no entitlements for either simulator product. Physical-device signing and entitlement behavior are outside this evidence.

## Production-entry observations

The simulator installer created distinct new B and C data containers. The immediate `simctl launch` calls stalled or timed out. The stock Settings control launched through the same `simctl` runtime. B and C eventually reached their production Sign In screen after a SpringBoard icon launch. The app was untouched. Both screens presented the sign-in heading, email, password, submit and signup affordance, and no Main or private data. [AXe v2.2.0](https://github.com/cameroncooke/AXe/releases/tag/v2.2.0) accessed only the purpose-created simulator IDs. See [auth, offline and isolation](auth-offline-isolation.md) for the authenticated boundary.

## Independent clean build and ad-hoc signing diagnostic

The new, empty `derived-clean` outputs built successfully for B and C, both exit 0. Both started at 11:42:08 and completed at 11:51:41 ICT on 2026-12-10. The resulting B/C clean Release payloads are Hermes v99. They have the same byte lengths as each respective installed test product, with different hashes. The clean rerun supports native compilation evidence. Runtime observations refer to the individually verified installed payloads in the table above.

- B clean Release HBC SHA-256 `6c6a0268e83343b9ef8b3c58ad7afb069736c686387de3441132002bb7c71cb3`.
- C clean Release HBC SHA-256 `a403d5e4cf0a3f97d54fa29fc8a2b3967598acabfd940d06805682bc63ddb69b`.

After the unsigned B product displayed the Keychain error, both Xcode ad-hoc runs succeeded with `CODE_SIGNING_ALLOWED=YES CODE_SIGN_IDENTITY=-`. Each ad-hoc HBC matched its unsigned test payload exactly. The expected Keychain group was present in Xcode's generated simulator entitlement and the executable carried the simulated entitlement section. The ordinary outer ad-hoc signature entitlement dictionary was empty. Both signed products were installed on their existing synthetic QA targets and their installed HBCs were verified again. No project signing files or entitlements were edited.
