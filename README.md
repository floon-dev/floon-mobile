<p align="center">
  <img src="https://raw.githubusercontent.com/floon-dev/floon/main/assets/icon/floon.svg" width="96" height="96" alt="floon">
</p>

<h1 align="center">floon for Android and iOS</h1>

<p align="center"><b>Work with your coding agents from anywhere.</b></p>

The app shows the agents that run in [floon](https://github.com/floon-dev/floon)
on your computer or server: who works, who needs you, who is done. Answer
their questions with a tap, read what they did and write the next prompt.

Pair it with floon once: in floon, open **Phone** in the status bar (or
press Alt+P), choose **Pair a phone** and scan the code with the app.
Compare the six digits both show and allow the phone in floon. From then
on the app reaches floon through a relay, encrypted end to end with
[Noise](https://noiseprotocol.org): the relay passes on what it cannot
read. One app works with several floons. How it works is in floon's
[docs/remote.md](https://github.com/floon-dev/floon/blob/main/docs/remote.md).

> Early work: no notifications yet.

## Develop

Requires Node 24 and, next to this checkout, a checkout of
[floon](https://github.com/floon-dev/floon) for the protocol.

```sh
npm install
npx expo start          # then open it on a device or simulator
npm run typecheck
npx expo lint
npm test                # the link's tests, in Node
```

The app needs a development build: `npm run android` builds and installs
it on a device or emulator (with JDK 17 and the Android SDK, `ANDROID_HOME`
set), or `eas build --profile development` in the cloud. In the browser
(`npm run web`), paste the pairing link instead of scanning it. In a browser the app keeps its key in local
storage, which is good enough to try it, not to use it.

### Against a floon on this computer, in the Android emulator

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

To pair, press Alt+P in that floon, then **Pair a phone** and **Copy
link**. The emulator shares the clipboard: in the app, tap **+**, close
the scanner and paste the link. Pairing is kept, so this is needed once.

The protocol's types come from floon's JSON schemas; after floon's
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
how to answer it are worked out in floon, for every interface.

## License

MIT, see [LICENSE](LICENSE).
