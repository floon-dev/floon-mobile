# Developing the app

Needs Node 24 and, next to this checkout, a checkout of
[floon](https://github.com/floon-dev/floon) for the protocol.

```sh
npm install
npx expo start          # then open it on a device or simulator
npm run typecheck
npm run lint
npm test                # the link's tests, in Node
```

The app needs a development build: `npm run android` builds and installs
it on a device or emulator (with JDK 17 and the Android SDK, `ANDROID_HOME`
set), or `eas build --profile development` in the cloud. In the browser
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
