This is floon's mobile app (Expo, React Native, TypeScript): a client of floon's protocol, which lives in the floon repository (`crates/protocol`, `docs/protocol.md`, `docs/remote.md`). Prioritize mobile-first patterns, performance, and cross-platform compatibility.

## floon's rules

- floon decides, the app shows: what agents do, ask and how to answer them is worked out in floon. Don't re-derive it here; add it to floon's protocol instead.
- `src/protocol/generated.ts` is generated (`npm run protocol`): never edit it by hand.
- Keep the layers apart: `src/link` (transport) knows nothing of screens; `src/floon` (state) is pure where it can be; `src/ui` (components) reads state only through `src/floon/hooks.ts`.
- Performance first: subscribe components to the smallest slice of state they show, keep unchanged objects identical so memoized rows skip rendering, use FlashList for lists, and run animations on the UI thread (Reanimated).
- Styles come from `src/ui/theme.ts` through `makeStyles`; no literal colors in components.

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
npx expo lint               # lint
npx tsc --noEmit            # typecheck
npm test                    # the link's tests (src/**/*.test.ts, in Node)
npx expo-doctor             # diagnose dependency and config issues
npx expo install --fix      # fix incompatible package versions
```

Run lint, typecheck and the tests before declaring any task done. `src/link` stays plain TypeScript without React Native, so that its tests run in Node; its fixed values are checked by floon's tests too (`crates/relay/src/wire.rs`, `crates/remote/src/noise.rs`).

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
