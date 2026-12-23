# 만다라트 메이트 — React Native 앱

Expo SDK 58로 만든 iPhone·Android 앱입니다. 서버(`server/`)와 데이터 형식은 기존 앱과 같습니다. 1.1.0(빌드 16)부터 이 앱을 배포합니다.

## 개발

```sh
cd app-rn
npm ci
npm run typecheck && npm test
npx expo run:ios      # Mac + Xcode 26 이상
npx expo run:android  # JDK 17 이상 + Android SDK 36
```

브라우저에서 화면과 메이트·동기화를 확인하려면 터미널 두 개를 씁니다. 실제 서버 코드를 메모리 저장소 위에서 돌리며, 운영 데이터는 건드리지 않습니다.

```sh
npm run preview-server   # http://localhost:8787
npm run web
```

## 구조

| 경로 | 내용 |
|---|---|
| `src/app/` | 화면(expo-router): 홈, 목표 영역, 완료 기록, 메이트 |
| `src/sheets/` | 편집, 설정, 메이트, 이미지 저장 등 아래에서 올라오는 시트 |
| `src/ui/` | 색, 글꼴, 버튼, 9×9 판, 시트 |
| `src/lib/` | 데이터 모델, 기기 저장, 클라우드 동기화, 로그인, 서버 요청 |
| `plugins/withUploadSigning.js` | Android 업로드 키 서명 |
| `test/` | `*.test.mjs` 단위·동기화 테스트, `native-flow.yaml` 실제 앱 조작 테스트(Maestro) |

`ios/`와 `android/`는 `npx expo prebuild`가 만들며 저장소에 넣지 않습니다. 네이티브 설정은 `app.config.ts`에서 바꿉니다.

## 자동 검사

- **RN app check:** `app-rn/`나 `server/`가 바뀌면 테스트와 Android 앱 조작 검사를 돌립니다.
- **RN iPhone check:** macOS 머신이 부족해서 `main`에 반영될 때만 돌립니다. 다른 브랜치에서는 커밋 메시지에 `[ios]`를 넣으면 돌아갑니다. 머신을 배정받지 못하면 같은 실행 안에서 최대 네 번까지 다시 줄을 섭니다.

## 배포

배포 전에 `app.config.ts`의 `buildNumber`와 `versionCode`를 올립니다.

- **TestFlight:** GitHub Actions의 **RN TestFlight upload**를 실행하거나 `release-build-rn` 브랜치에 푸시합니다. 기존 `ASC_*` Secrets를 그대로 씁니다. (`release-build` 브랜치는 이전 Capacitor 앱을 올립니다.)
- **Google Play:** GitHub Actions의 **RN Play bundle**을 실행하거나 커밋 메시지에 `[play]`를 넣어 푸시합니다. 기존 업로드 키로 서명된 `play-bundle`을 내려받아 Play Console에 올립니다. Secrets `ANDROID_UPLOAD_KEYSTORE_BASE64`(jks 파일을 base64로 바꾼 값)와 `ANDROID_UPLOAD_PASSWORD`가 필요합니다. PC에서 직접 만들려면 아래처럼 하며, 키를 지정하지 않으면 서명되지 않은 파일이 나옵니다.

```sh
export MANDALART_UPLOAD_STORE_FILE=/경로/mandalart-upload.jks MANDALART_UPLOAD_STORE_PASSWORD=...
npx expo prebuild --platform android --clean
cd android && ./gradlew bundleRelease   # app/build/outputs/bundle/release/app-release.aab
```

- **라이브 업데이트:** `release-update-rn` 브랜치에 푸시하면 `rn-live-update.yml`이 화면·문구·버그 수정(JS와 이미지)을 `production` 채널로 보냅니다. 같은 `version`의 앱만 받고, 앱을 다시 켤 때 적용됩니다. 네이티브 모듈·권한·아이콘을 바꿨다면 `version`을 올려 스토어로 배포해야 합니다. GitHub Secret `EXPO_TOKEN`이 필요합니다.
