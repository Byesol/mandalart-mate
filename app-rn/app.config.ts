import type {ExpoConfig} from 'expo/config';

// 라이브 업데이트를 내려보내는 Expo 프로젝트(공개 값). 업데이트는 `production` 채널로 나간다.
const projectId = '990e3931-6b50-42cc-8d03-9cf2dea48631';

const camera = '목표에 첨부할 사진을 촬영할 수 있어요.';
const photos = '앨범에서 목표에 넣을 사진을 고를 수 있어요.';

const config: ExpoConfig = {
  name: '만다메',
  owner: 'mandalrat-mate',
  slug: 'mandalart',
  scheme: 'io.github.byesol.mandalartmate',
  version: '1.2.2',
  // 같은 앱 버전에만 업데이트가 간다. 네이티브 모듈·권한·아이콘을 바꾸면 반드시 version을 올린다.
  runtimeVersion: {policy: 'appVersion'},
  updates: {url: 'https://u.expo.dev/' + projectId, requestHeaders: {'expo-channel-name': 'production'}},
  orientation: 'portrait',
  icon: './assets/icon.png',
  userInterfaceStyle: 'dark',
  backgroundColor: '#000000',
  ios: {
    bundleIdentifier: 'io.github.byesol.mandalartmate',
    buildNumber: '21',
    appleTeamId: '5B2MYJQS6K',
    supportsTablet: false,
    config: {usesNonExemptEncryption: false},
    infoPlist: {
      // The sign-in prompt shows this name
      CFBundleName: '만다메',
      CFBundleDevelopmentRegion: 'ko',
      CFBundleLocalizations: ['ko'],
      NSPhotoLibraryAddUsageDescription: '저장할 만다라트 이미지를 사진 보관함에 추가할 수 있어요.'
    }
  },
  android: {
    package: 'io.github.byesol.mandalartmate',
    versionCode: 22,
    adaptiveIcon: {foregroundImage: './assets/icon-foreground.png', monochromeImage: './assets/icon-foreground.png', backgroundColor: '#e1fb78'},
    blockedPermissions: ['android.permission.RECORD_AUDIO', 'android.permission.SYSTEM_ALERT_WINDOW',
      'android.permission.READ_MEDIA_IMAGES', 'android.permission.READ_MEDIA_VIDEO', 'android.permission.READ_MEDIA_AUDIO', 'android.permission.READ_MEDIA_VISUAL_USER_SELECTED']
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
    // Only adds pictures; it never reads the gallery
    ['expo-media-library', {photosPermission: photos, savePhotosPermission: '저장할 만다라트 이미지를 사진 보관함에 추가할 수 있어요.', granularPermissions: []}],
    './plugins/withUploadSigning.js'
  ],
  experiments: {typedRoutes: false},
  extra: {eas: {projectId}}
};

export default config;
