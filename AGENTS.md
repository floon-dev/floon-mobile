# floon for Android

floon's phone app (Expo, React Native, TypeScript): a client of floon's
protocol. iOS is to follow, so nothing should rule it out.

floon itself is a repository of its own, checked out next to this one as
`../floon`. Read before a larger change:

| What you change                             | Read                                 |
| ------------------------------------------- | ------------------------------------ |
| Setup, the emulator, building and releasing | `docs/development.md`                |
| What the app asks floon and hears from it   | `../floon/docs/develop/protocol.md`  |
| Pairing, encryption, the relay              | `../floon/docs/design/connection.md` |

## Rules

- **floon decides, the app shows.** What agents do and ask, and how to
  answer them, is worked out in floon. Do not derive it here: add it to
  floon's protocol. Limits, such as the size of files, come from floon too.
- **Performance first.** See [below](#performance).
- **Texts are short and clear:** what happens, with the real names of
  buttons. Messages name the machine, not "floon".
- **One place for each thing:** use what `src/ui/kit` has rather than
  styling another.

## Layers

| Folder         | What it holds                                                             | Rule                                                           |
| -------------- | ------------------------------------------------------------------------- | -------------------------------------------------------------- |
| `src/protocol` | Types and calls of floon's protocol                                       | `generated.ts` is written by `npm run protocol`, never by hand |
| `src/link`     | Transport and encryption                                                  | Plain TypeScript, tested in Node; knows nothing of screens     |
| `src/floon`    | What the app knows of its floons: connection, state, selectors            | Pure where it can be, tested in Node                           |
| `src/phone`    | What belongs to this phone: its key, storage, paired floons, file pickers |                                                                |
| `src/ui/kit`   | The design system                                                         | Imports nothing outside itself                                 |
| `src/ui/*`     | The components of each part of the app                                    | What is about the protocol lives here, not in `kit`            |
| `src/app`      | Screens (Expo Router)                                                     | Layout and navigation only                                     |

- Screens and components use `src/floon` only through `hooks.ts` (reading)
  and `actions.ts` (doing). They may use `src/phone` directly.
- `src/link` has fixed values that floon's tests check too
  (`../floon/crates/relay/src/wire.rs`, `../floon/crates/e2e/src/noise.rs`):
  change both or neither.
- In code, a paired computer is a `machine` (params, fields, routes).
  "floon" is the product and the peer of the protocol.

## Performance

- Subscribe to the smallest piece of state that is shown: lists to
  `useMachines` or `useMachine`, a yes or no to `useAnyMachine`,
  `useAnyWaiting` or `useStartOn`. Never to whole floons: they change with
  every word an agent writes.
- Keep objects that did not change identical, so that memoized rows are not
  drawn again.
- Ask floon only for what a screen shows, while it shows it
  (`watchConversation`, `watchSessions`): decrypting in JavaScript is the
  most expensive part.
- A screen out of view freezes (`Freeze`). An idle screen draws nothing.
- Animations run on the UI thread (Reanimated).
- Lists are virtualized: the conversation with Legend List, patched in
  `patches/`, the agents with FlashList.

## Interface

- Styles come from `src/ui/kit/theme.ts` through `makeStyles`, text sizes
  from `type`. No literal colors in components.
- There is one of each: `Button`, `Sheet`, `SectionHeading`, `ChoiceRow`,
  `Group`, `ListRow` and `Toggle`, and the words for states in `src/ui/words.ts`.
- What is pressed fades to `PRESSED_OPACITY`, pressed rows darken to
  `theme.raised`, what cannot be pressed fades to `DISABLED_OPACITY`.
- Haptics go through `src/ui/kit/haptics.ts`. Errors go through
  `src/ui/kit/tell.ts`, titled with what did not happen.

## Code

- Components with more than three props declare `interface Props`; smaller
  ones type them inline.
- Delays and durations are named constants that say what they wait for.
- Comments say why, or what the code cannot.
- ESLint sorts the imports, Prettier formats: `npx eslint src --fix`,
  `npm run format`.

## Expo

Expo changes with every SDK: do not trust what you remember of it. Before
using an Expo or React Native API, look up the major version of `expo` in
`package.json` and read that version's docs:
`https://docs.expo.dev/versions/v<major>.0.0/`, or the index at
<https://docs.expo.dev/llms.txt>.

- Install packages with `npx expo install <package>`, which picks versions
  that fit. Prefer Expo's own modules.
- `android/` and `ios/` are generated. Never edit them: configure native
  behavior in `app.json` and in the config plugins in `plugins/`.
- A new native library needs a new development build: `npm run android`.
- A changed dependency may need its patch in `patches/` made again.

## Checks

Before a change is done, as GitHub runs it:

```sh
npm run typecheck
npm run lint
npm test
```

Then use it in the emulator, with a real floon and a real agent:
`npm run dev`, and `npm run floon` in a second terminal. floon's
`tests/e2e/phone.py` drives the app through pairing, prompts, questions and
a web app.

- **Try the release build too** after a change to the conversation, React
  Native or a library: some crashes never show in a development build.
- **Metro runs on port 8082.** 8081 may belong to another project: leave it
  alone.
- **`npm run floon` starts a floon of its own.** Never pair with, stop or
  change the one the user works in.

## Git and releases

- Commit, push and release only when the user asks for it: "commit" does
  not mean push.
- Messages are plain sentences: a subject that says what is different now,
  then what matters about it. No attribution to an AI.
- The repository is public: no names, addresses, keys or paths of anyone's
  computer.
- The APK is built and signed on the user's computer, not in the cloud:
  [Releasing](docs/development.md#releasing). Never make a new signing key
  and never print its passwords: installed apps could not be updated.
- Every release gets written notes: floon.dev/changelog shows them.
  `../floon/docs/develop/release-notes.md` says how. Show them to the user
  first.
