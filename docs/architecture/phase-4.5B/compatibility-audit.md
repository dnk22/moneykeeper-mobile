# Phase 4.5B compatibility audit

## Dependency and ownership

The approved branch started at `dc1da4ed2879181ecdfce33a0188e901cec07ab0`, based on merged dev `f3aa457c95ab8cec11272a31da80890e87503fc0`.

| Baseline entry | Evidence and disposition |
| --- | --- |
| Dashboard FinancialStatement `onHideMoney` | The only runtime Notifee consumer. This button queried pending IDs and discarded the promise and result. Removed the query and retained the adjacent balance action, UI and routes. |
| Notifee singleton and function wrapper | No production callers of display, scheduling, substring cancellation, or permission requests. Removed both wrappers. |
| `notifee-functions.test.ts` | Two tests for the retired ID-only wrapper. The new scoped API has its own query/failure coverage. |
| Permission Core `checkNotification` | No callers. Removed that export and its provider import. The other permission methods remain. |
| `notification.remote.ts` | Empty export with commented messaging examples. Removed. No active FCM registration, task, token or remote SDK caller. |
| Native project | No hand-maintained Notifee hook, custom Maven path or explicit native module entry. iOS Notifee entries in the historical generated lock stay for the real CocoaPods handoff. |

The installed `expo@58.1.1` `bundledNativeModules.json` specifies `~58.1.11`. Selected exact stable `expo-notifications@58.1.11`. Its Expo, React and React Native peers are wildcard. The npm tarball was downloaded and SHA-512 verified against the registry manifest:

```
sha512-ksnhOJ3P8vZxYD5gZ1FkYbFwQVpi/wN6Bw4kvC6ZP1I+V27kEYpZfz6fCoJ9HF7uSMlH2T0ISB9D0fhlCGH0Mw==
```

Yarn replaced only Notifee 9.1.8 and added the notification package plus `expo-application@58.1.2` (SDK 58 range `~58.1.2`), `badgin@1.2.3`, `abort-controller@3.0.0` and `event-target-shim@5.0.1`. Existing `expo-constants` and `@expo/image-utils` satisfy the package's ranges. Expo 58.1.1, React Native 0.88.1 and React 19.3.0 remain pinned. Sources: [SDK 58 notification API](https://docs.expo.dev/versions/v58.0.0/sdk/notifications/) and [published npm metadata](https://registry.npmjs.org/expo-notifications/58.1.11).

## Native contributions and legacy state

- Android's provider package declares `POST_NOTIFICATIONS` and `RECEIVE_BOOT_COMPLETED`, an unexported Firebase messaging service, a notification/boot/package-replacement receiver, and a translucent forwarding activity. Its Gradle dependency includes Firebase Messaging 25.0.1, AndroidX, coroutines and ShortcutBadger. The app disables FCM automatic initialization and Firebase Analytics collection in the Android manifest using the [Firebase configuration](https://firebase.google.com/docs/cloud-messaging/android/get-started#prevent_auto_initialization). No Android Firebase project or config plugin was provisioned. Exact-alarm permissions and `alarmClock` scheduling are outside this integration. Expo's best-effort code falls back to `setAndAllowWhileIdle` when exact alarms are unavailable.
- iOS uses the package's Expo autolinking and notification delegate subscriber. The native push token module only requests APNs registration through its explicit token API. No push entitlement, background mode, Firebase SPM, lifecycle, Podfile or generated CocoaPods changes were made here.
- Legacy SDK removal on iOS can leave OS-owned pending and delivered requests. Both providers use the app's notification center on iOS, so a handoff fixture must verify visibility, exact cancellation and separate dismissal using synthetic legacy IDs. Android Notifee and Expo own distinct native registries, pending intents and rescheduling receivers. Expo does not migrate Notifee alarms or their persisted definitions. No blanket cancellation, rescheduling, or application-data mutation was introduced. No production caller creating legacy schedules was found. Native legacy-state evidence and ownership policy remain gates before enabling reminders.
