<h1 align="center">floon for Android</h1>

<p align="center"><b>Carry on with your coding agents from anywhere.</b></p>

<p align="center">
  <a href="https://floon.dev">Website</a> ·
  <a href="https://github.com/floon-dev/floon-mobile/releases/latest">Download</a> ·
  Android 7 or later · MIT licensed
</p>

<p align="center">
  <img src="assets/readme/floon.webp" alt="The app on two phones, a balloon between them: the list of agents, one of which needs you, with its question and answers to tap; and an agent's session with two prompts and its answers">
</p>

The app brings the agents that run in [floon](https://github.com/floon-dev/floon)
on your computer to your phone.

- **See who needs you.** Every agent of every project shows whether it is
  working, needs you or is done. A notification tells you when one needs you
  or has finished.
- **Answer and carry on.** Answer a question with a tap, read what the agent
  did and write the next prompt, with photos and files. The app's browser
  opens your project's web app.
- **Private.** The connection is encrypted end to end; the relay between
  phone and computer cannot read it. No account.

## Install

Download the APK from the
[latest release](https://github.com/floon-dev/floon-mobile/releases/latest)
and open it on your phone.

Then pair it once: in floon, open **Devices** in the status bar, choose
**Add your phone** and scan the code with the app. Compare the six digits
both show and allow the phone in floon.

## Develop

Needs Node 24 and a checkout of floon next to this one.

```sh
npm install
npm run dev       # a relay, the Android emulator and the app
npm run floon     # in a second terminal: a floon to pair with
```

More in [docs/development.md](docs/development.md).

## License

MIT, see [LICENSE](LICENSE).
