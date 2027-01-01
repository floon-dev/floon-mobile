# Developing the app

Needs Node 24 and, next to this checkout, a checkout of
[floon](https://github.com/floon-dev/floon) for the protocol.

```sh
npm install
npx expo start          # then open it on a device or simulator
npm run typecheck
npm run lint
npm test                # in Node
```

The app needs a development build: `npm run android` builds and installs
it on a device or emulator (with JDK 17 and the Android SDK, `ANDROID_HOME`
set). In the browser
(`npm run web`), paste the pairing link instead of scanning it. In a
browser the app keeps its key in local storage, which is good enough to
try it, not to use it.

## Against a floon on this computer, in the Android emulator

```sh
npm run dev       # a relay, the emulator and Metro; the app opens, with Fast Refresh
npm run floon     # in a second terminal: a floon of its own, built from ../floon
```

`npm run dev` builds and installs the development build the first time,
which takes a few minutes; later it only starts Metro, on port 8082 (or
`METRO_PORT`). The emulator is the AVD `floon_pixel` (or `AVD`) and keeps
running when Metro stops. `npm run floon` keeps its settings, projects
and paired phones in `.dev/`, apart from the floon you work in, and
reaches phones through the relay on this computer.

To pair, open **Devices** in that floon (or press Alt+P), then **Add your
phone** and **Copy link**. The emulator shares the clipboard: in the app,
tap **+**, close the scanner and paste the link. Pairing is kept, so this
is needed once.

The protocol's types come from floon's OpenRPC document; after floon's
protocol changed:

```sh
npm run protocol        # FLOON=/path/to/floon if it is elsewhere
```

## How it is built

| Folder                                     | What                                                                                                                   |
| ------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------- |
| `src/protocol`                             | floon's protocol: generated types, and applying its updates                                                            |
| `src/link`                                 | The connection to a floon, behind one interface: the relay, Noise and pairing (plain TypeScript, tested in Node)       |
| `src/floon`                                | What the app knows of each floon: the connection, a pure reducer of its messages, the store, selectors, hooks, actions |
| `src/phone`                                | What is this phone's: its key, the secure store, the floons it is paired with, the appearance, the file pickers        |
| `src/ui/kit`                               | The design system: theme, buttons, lists, sheets, icons, haptics, alerts                                               |
| `src/ui/conversation`, `agents`, `pairing` | The components of each part of the app                                                                                 |
| `src/app`                                  | The screens (Expo Router): layout and navigation only                                                                  |

floon decides, the app shows: what an agent is doing, what it asks and
how to answer it are worked out in floon, for every interface. How phone
and floon talk is in floon's
[docs/design/connection.md](https://github.com/floon-dev/floon/blob/main/docs/design/connection.md).

## Releasing

The APK is built and signed on a computer that has floon's signing key.

1. Run `npm run typecheck`, `npm run lint` and `npm test`. Close the
   emulator: beside it, the build can use up the computer's memory.
2. In `app.json`, raise `version`, and `android.versionCode` by one: phones
   only take an update with a higher number. Commit it as
   "floon X.Y.Z for Android, build N".
3. Generate `android/`:

   ```sh
   npx expo prebuild --platform android
   ```

4. Build, with JDK 17 as `JAVA_HOME` and `ANDROID_HOME` set. The limits
   keep a laptop usable:

   ```sh
   cd android
   systemd-run --user --scope -q -p MemoryMax=8G -p MemorySwapMax=0 nice -n 10 taskset -c 0-3 \
     ./gradlew app:createBundleReleaseJsAndAssets --rerun app:assembleRelease \
     -PreactNativeArchitectures=arm64-v8a -Porg.gradle.parallel=false --max-workers=2
   ./gradlew --stop
   ```

   `--rerun` bundles the JavaScript again: Gradle does not notice when only
   a dependency or a patch changed. The APK is
   `android/app/build/outputs/apk/release/app-release.apk`.

5. Check its signature with `apksigner verify --print-certs`: the
   certificate's SHA-256 starts with `0787bee0`.
6. Write its notes into `notes.md`, as
   [floon's guide](https://github.com/floon-dev/floon/blob/main/docs/develop/release-notes.md)
   says, and show them to the user: floon.dev/changelog shows them word for
   word.
7. Publish it, with the full hash of the commit:

   ```sh
   cp app/build/outputs/apk/release/app-release.apk floon-X.Y.Z.apk
   gh release create vX.Y.Z floon-X.Y.Z.apk --target <commit> --title "floon X.Y.Z" --notes-file notes.md
   ```

`plugins/with-release-signing.js` signs with the key that the
`FLOON_UPLOAD_*` Gradle properties name. They and the key stay outside the
repository. Without them the build is signed with the debug key, which
installed apps do not take as an update. The key can never be replaced:
keep it, and never print its passwords.

When the app needs a newer floon, release floon first.
