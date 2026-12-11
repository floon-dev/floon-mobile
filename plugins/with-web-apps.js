// Lets the app's browser open a project's web app over plain HTTP, as it
// runs on the computer (`http://shop.localhost`), in a release build too.
// Android cannot allow it for web views alone; the app's own traffic is
// encrypted end to end whatever the connection. `android/` is generated,
// so this lives here. iOS allows it for web views alone, in app.json
// (`NSAllowsArbitraryLoadsInWebContent`).
const { withAndroidManifest } = require('expo/config-plugins');

module.exports = function withWebApps(config) {
  return withAndroidManifest(config, (config) => {
    const application = config.modResults.manifest.application?.[0];
    if (application) application.$['android:usesCleartextTraffic'] = 'true';
    return config;
  });
};
