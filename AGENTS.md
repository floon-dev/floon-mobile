This is floon's mobile app (Expo, React Native, TypeScript): a client of floon's protocol, which lives in the floon repository (`crates/protocol`, `docs/develop/protocol.md`, `docs/design/connection.md`). Prioritize mobile-first patterns, performance, and cross-platform compatibility.

## floon's rules

- floon decides, the app shows: what agents do, ask and how to answer them is worked out in floon. Don't re-derive it here; add it to floon's protocol instead.
- `src/protocol/generated.ts` is generated (`npm run protocol`): never edit it by hand.
- Keep the layers apart:
  - `src/link`: transport and crypto, plain TypeScript, tested in Node; knows nothing of screens. Here "floon" is the peer of the protocol.
  - `src/floon`: what the app knows of its floons: the connection (`Connection.ask` for requests that wait for an answer), the store, pure state and selectors, tested in Node.
  - `src/phone`: what belongs to this phone: its key, secure storage, the paired floons kept, the appearance, what the user last opened and started, the file pickers.
  - `src/ui`: `kit/` (theme, styles, buttons, lists, sheets, haptics, alerts), `conversation/`, `agents/`, `pairing/`, `preview/` (a project's web app), and `words.ts`, `time.ts`.
  - `src/ui/kit` imports nothing outside itself: what is about floon's protocol (how an agent is doing, a tool call went, a machine is connected) lives in `agents/` and `conversation/`.
  - `src/app`: screens, only layout and navigation.
  - Screens and components use `src/floon` only through `hooks.ts` (reading) and `actions.ts` (doing); they may use `src/phone` directly.
- A machine's id is `machine` in code (params, fields, routes). "floon" is the product and the protocol's peer: the store's `Floon`, `FloonState`, `SavedFloon`.
- What floon decides, such as the limits of files, comes from floon (e.g. in `welcome`); the app does not repeat it.
- Words for state (`src/ui/words.ts`), section headings (`SectionHeading`), sheet choices (`ChoiceRow`), grouped rows (`Group`, `ListRow`, `useGroupStyles`) and buttons (`Button`) exist once: use them rather than styling another.
- Lists subscribe with `useMachines`/`useMachine`, never to whole floons: those change with every word an agent writes.
- Pressed buttons, cards and icons fade to `PRESSED_OPACITY`, what cannot be pressed to `DISABLED_OPACITY`; pressed rows darken to `theme.raised`. Text sizes come from `type`.
- Haptics go through `src/ui/kit/haptics.ts` (`tap`, `hold`, `success`); errors reach the user through `src/ui/kit/tell.ts` (`tell`, `attempt`), titled with what did not happen. Messages name the machine, not "floon".
- Components with more than three props declare `interface Props`; smaller ones type their props inline.
- Delays and durations are named constants that say what they wait for. Imports are sorted by ESLint (`import/order`; `npx eslint src --fix`).
- Performance first: subscribe components to the smallest slice of state they show, keep unchanged objects identical so memoized rows skip rendering, use FlashList for lists, and run animations on the UI thread (Reanimated).
- What floon sends costs the most: frames are decrypted in JavaScript (about 2 MB/s in a debug build). Ask floon only for what a screen shows, while it shows it (`watchConversation`, `watchSessions`), never for everything always.
- What only needs a yes or no subscribes to a yes or no (`useAnyMachine`, `useAnyWaiting`, `useStartOn`), not to every machine or agent. A screen out of view freezes (`Freeze`) rather than drawing behind another.
- Styles come from `src/ui/kit/theme.ts` through `makeStyles`; no literal colors in components.

## Expo has changed — do not trust your training data

Expo ships breaking changes every SDK release. APIs you remember are likely renamed, moved, or removed. Before writing any code that touches an Expo, EAS, or React Native API:

1. Read the major version of the `expo` package in `package.json`.
2. Fetch the matching versioned docs: `https://docs.expo.dev/versions/v<major>.0.0/`
3. For anything else, fetch https://docs.expo.dev/llms.txt — an index of all Expo docs with corrections to common LLM misconceptions. Follow its links to the specific page you need; never answer from memory.

## Commands

Use `bunx` instead of `npx` if the project uses bun (`bun.lock` present).

```bash
npx expo install <package>  # ALWAYS use instead of npm/yarn/pnpm/bun add — resolves SDK-compatible versions
npx expo start              # start the dev server
npm run lint                # ESLint, and Prettier checks the formatting
npm run format              # formats everything (.prettierrc.json: single quotes, 120 columns)
npx tsc --noEmit            # typecheck
npm test                    # the link's tests (src/**/*.test.ts, in Node)
npx expo-doctor             # diagnose dependency and config issues
npx expo install --fix      # fix incompatible package versions
```

Run lint, typecheck and the tests before declaring any task done; GitHub runs the same on every push and pull request (`.github/workflows/check.yml`). `src/link` stays plain TypeScript without React Native, so that its tests run in Node; its fixed values are checked by floon's tests too (`crates/relay/src/wire.rs`, `crates/e2e/src/noise.rs`).

## Navigation & Routing

- Use **Expo Router** for all navigation. Routes live in `src/app/` — every file there is a screen, `_layout.tsx` files define navigators. Keep non-route code (components, hooks, utils) outside `src/app/`.
- Import `Link`, `router`, and `useLocalSearchParams` from `expo-router`.
- Docs: https://docs.expo.dev/router/introduction.md

## Building with EAS

Use EAS to build, sign, and submit the app in the cloud (`eas build`, `eas submit`) and to ship over-the-air updates (`eas update`) — no local Xcode or Android Studio required. Run EAS CLI as `bunx eas-cli <command>` in Bun projects, or `npx eas-cli@latest <command>` otherwise; substitute that for bare `eas` in docs examples.
Docs: https://docs.expo.dev/eas/index.md

## Rules

- If `ios/` and `android/` directories do not exist, they are generated (Continuous Native Generation). Never create or edit them by hand — configure native behavior in `app.json` and config plugins.
- Expo Go only includes its bundled native modules. After adding a library with native code, the app needs a development build: `npx expo run:ios|android` locally, or `eas build --profile development`.
- Prefer recommended Expo modules over third-party libraries, and check your available skills before adding dependencies. Docs: https://docs.expo.dev/versions/latest/index.md
