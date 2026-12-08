<p align="center">
  <img src="https://raw.githubusercontent.com/floon-dev/floon/main/assets/icon/floon.svg" width="96" height="96" alt="floon">
</p>

<h1 align="center">floon for Android and iOS</h1>

<p align="center"><b>Work with your coding agents from anywhere.</b></p>

The app shows the agents that run in [floon](https://github.com/floon-dev/floon)
on your computer or server: who works, who needs you, who is done. Answer
their questions with a tap, read what they did and write the next prompt.

> Early work. The app runs against a demo floon inside it until pairing
> with a real floon arrives. The plan is in floon's
> [docs/remote.md](https://github.com/floon-dev/floon/blob/main/docs/remote.md).

## Develop

Requires Node 24 and, next to this checkout, a checkout of
[floon](https://github.com/floon-dev/floon) for the protocol.

```sh
npm install
npx expo start          # then open it on a device or simulator
npm run typecheck
npx expo lint
```

The protocol's types come from floon's JSON schemas; after floon's
protocol changed:

```sh
npm run protocol        # FLOON=/path/to/floon if it is elsewhere
```

## How it is built

| Folder | What |
|---|---|
| `src/protocol` | floon's protocol: generated types, and applying its updates |
| `src/link` | The connection to a floon, behind one interface; the demo floon |
| `src/floon` | What the app knows of each floon: a pure reducer of floon's messages, the store, the requests |
| `src/ui` | The design system and components |
| `src/app` | The screens (Expo Router) |

floon decides, the app shows: what an agent is doing, what it asks and
how to answer it are worked out in floon, for every interface.

## License

MIT, see [LICENSE](LICENSE).
