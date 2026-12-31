// Signs release builds with the Play upload key when MANDALART_UPLOAD_STORE_FILE is set
// (same environment variables as the Capacitor app). Without it, release builds stay unsigned
// instead of silently falling back to the debug key.
const {withAppBuildGradle} = require('expo/config-plugins');

const signing = `
    signingConfigs {
        if (System.getenv('MANDALART_UPLOAD_STORE_FILE')) {
            upload {
                storeFile file(System.getenv('MANDALART_UPLOAD_STORE_FILE'))
                storePassword System.getenv('MANDALART_UPLOAD_STORE_PASSWORD')
                keyAlias System.getenv('MANDALART_UPLOAD_KEY_ALIAS') ?: 'upload'
                keyPassword System.getenv('MANDALART_UPLOAD_STORE_PASSWORD')
            }
        }
    }
`;

module.exports = config => withAppBuildGradle(config, result => {
  let source = result.modResults.contents;
  if (source.includes('MANDALART_UPLOAD_STORE_FILE')) return result;
  const release = /(buildTypes\s*\{[\s\S]*?release\s*\{[\s\S]*?)signingConfig signingConfigs\.debug/;
  if (!release.test(source) || !/\n    buildTypes\s*\{/.test(source)) throw new Error('withUploadSigning: unexpected build.gradle');
  source = source.replace(release, "$1signingConfig System.getenv('MANDALART_UPLOAD_STORE_FILE') ? signingConfigs.upload : null");
  result.modResults.contents = source.replace(/\n    buildTypes\s*\{/, match => signing + match);
  return result;
});
