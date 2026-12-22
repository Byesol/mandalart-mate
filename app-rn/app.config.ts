import type {ExpoConfig} from 'expo/config';

// EAS 프로젝트를 만들면(eas init) EAS_PROJECT_ID를 지정해 라이브 업데이트를 켠다.
const projectId = process.env.EAS_PROJECT_ID;

const camera = '목표에 첨부할 사진을 촬영할 수 있어요.';
const photos = '앨범에서 목표에 넣을 사진을 고를 수 있어요.';

const config: ExpoConfig = {
  name: '만다라트 메이트',
  slug: 'mandalart-mate',
  scheme: 'io.github.byesol.mandalartmate',
  version: '1.1.0',
  runtimeVersion: {policy: 'fingerprint'},
  updates: projectId ? {url: 'https://u.expo.dev/' + projectId} : {enabled: false},
  orientation: 'portrait',
  icon: './assets/icon.png',
  userInterfaceStyle: 'dark',
  backgroundColor: '#000000',
  ios: {
    bundleIdentifier: 'io.github.byesol.mandalartmate',
    buildNumber: '16',
    appleTeamId: '5B2MYJQS6K',
    supportsTablet: false,
    config: {usesNonExemptEncryption: false},
    infoPlist: {
      // The sign-in prompt shows this name
      CFBundleName: '만다라트 메이트',
      CFBundleDevelopmentRegion: 'ko',
      CFBundleLocalizations: ['ko'],
      NSPhotoLibraryAddUsageDescription: '저장할 만다라트 이미지를 사진 보관함에 추가할 수 있어요.'
    }
  },
  android: {
    package: 'io.github.byesol.mandalartmate',
    versionCode: 16,
    adaptiveIcon: {foregroundImage: './assets/icon-foreground.png', monochromeImage: './assets/icon-foreground.png', backgroundColor: '#e1fb78'},
    blockedPermissions: ['android.permission.RECORD_AUDIO', 'android.permission.SYSTEM_ALERT_WINDOW']
  },
  web: {bundler: 'metro', output: 'single'},
  plugins: [
    'expo-router',
    ['expo-secure-store', {faceIDPermission: false}],
    'expo-font',
    'expo-web-browser',
    'expo-sharing',
    ['expo-splash-screen', {image: './assets/splash.png', imageWidth: 96, backgroundColor: '#000000'}],
    ['expo-image-picker', {cameraPermission: camera, photosPermission: photos, microphonePermission: false}],
    './plugins/withUploadSigning.js'
  ],
  experiments: {typedRoutes: false},
  extra: projectId ? {eas: {projectId}} : {}
};

export default config;
