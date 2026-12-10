// Signs release builds with floon's own key, where the build knows it: the
// Gradle properties FLOON_UPLOAD_STORE_FILE, FLOON_UPLOAD_KEY_ALIAS,
// FLOON_UPLOAD_STORE_PASSWORD and FLOON_UPLOAD_KEY_PASSWORD, kept outside the
// repository (~/.gradle/gradle.properties, or ORG_GRADLE_PROJECT_* variables
// on a build server). Without them a release build stays signed with the debug
// key, as Expo makes it. `android/` is generated, so this lives here.
const { withAppBuildGradle } = require('expo/config-plugins');

const SIGNING = `
        release {
            if (project.hasProperty('FLOON_UPLOAD_STORE_FILE')) {
                storeFile file(FLOON_UPLOAD_STORE_FILE)
                storePassword FLOON_UPLOAD_STORE_PASSWORD
                keyAlias FLOON_UPLOAD_KEY_ALIAS
                keyPassword FLOON_UPLOAD_KEY_PASSWORD
            }
        }`;

const RELEASE_SIGNED =
  "signingConfig project.hasProperty('FLOON_UPLOAD_STORE_FILE') ? signingConfigs.release : signingConfigs.debug";

function withReleaseSigning(config) {
  return withAppBuildGradle(config, (config) => {
    let gradle = config.modResults.contents;
    if (gradle.includes('FLOON_UPLOAD_STORE_FILE')) {
      return config;
    }
    const signingConfigs = gradle.indexOf('signingConfigs {');
    const release = gradle.indexOf('release {', gradle.indexOf('buildTypes {'));
    const debugSigned = gradle.indexOf('signingConfig signingConfigs.debug', release);
    if (signingConfigs < 0 || release < 0 || debugSigned < 0) {
      throw new Error('with-release-signing: app/build.gradle is not as expected');
    }
    // The release block's signing first, as inserting the config moves it.
    gradle =
      gradle.slice(0, debugSigned) +
      RELEASE_SIGNED +
      gradle.slice(debugSigned + 'signingConfig signingConfigs.debug'.length);
    const opened = signingConfigs + 'signingConfigs {'.length;
    gradle = gradle.slice(0, opened) + SIGNING + gradle.slice(opened);
    config.modResults.contents = gradle;
    return config;
  });
}

module.exports = withReleaseSigning;
