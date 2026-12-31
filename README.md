# 만다메(만다라트 메이트)

9×9 목표판, 영역별 실행 목표, 사진 기록을 제공하는 모바일 중심 서비스입니다.

## 설치 및 실행

GitHub 설치 파일은 이 비공개 저장소에 접근할 수 있는 계정으로 다운로드할 수 있습니다.

| 플랫폼 | 다운로드 및 열기 |
|---|---|
| **Android 기기** | [테스트 APK 다운로드](https://github.com/Byesol/mandalart-mate/releases/download/v0.4.0-alpha.1/mandalart-mate-debug.apk) · 다운로드한 APK를 Android 기기에서 열어 설치합니다. |
| **iPhone 시뮬레이터** | [시뮬레이터 앱 다운로드](https://github.com/Byesol/mandalart-mate/releases/download/v0.4.0-alpha.1/mandalart-mate-ios-simulator.zip) · Mac에서 Xcode의 iOS Simulator를 켜고 압축을 푼 `App.app`을 시뮬레이터 창으로 드래그합니다. |
| **iPhone 및 iPad** | [Safari에서 웹앱 열기](https://mandalart-mate-goals.aridninja3.chatgpt.site/) · 실기기용 TestFlight 링크는 Apple 서명과 배포 후 추가합니다. |
| **웹** | [만다라트 메이트 열기](https://mandalart-mate-goals.aridninja3.chatgpt.site/) · 사이트 접근 권한이 필요합니다. |

[테스트 릴리스 전체 보기](https://github.com/Byesol/mandalart-mate/releases) · [iPhone 시뮬레이터 빌드 기록](https://github.com/Byesol/mandalart-mate/actions/workflows/ios-verify.yml)

## 프로젝트 구조

| 경로 | 내용 |
|---|---|
| `app-rn/` | React Native(Expo) 앱. 1.1.0부터 배포할 iPhone·Android 앱 ([안내](app-rn/README.md)) |
| `web/` | 웹과 모바일에서 쓰는 목표판 화면 |
| `server/` | 앱 메이트 API, 로그인 서버, 계정 삭제, 개인정보처리방침(`/privacy`)·지원(`/support`) 페이지 (Google Cloud Run, Firestore, Cloud Storage) |
| `worker/` · `drizzle/` | 기존 비공개 웹의 메이트 API와 D1 마이그레이션 |
| `native/` | 앱의 카메라, 시스템 공유, 브라우저 연결 |
| `android/` · `ios/` | Android Studio와 Xcode 프로젝트 |

## 웹 빌드

Node.js 22 이상에서 실행합니다. `dist/`는 현재 Sites 웹 배포의 빌드 결과입니다.

```sh
npm ci
npm run build
```

## Android 빌드

JDK 21과 Android SDK 36으로 빌드합니다. Android Studio에 `android/`를 열면 SDK 경로를 설정할 수 있습니다.

```powershell
npm ci
npm run build:android
```

- `artifacts/android/mandalart-mate-debug.apk`는 설치 테스트용 APK입니다.
- 업로드 키 환경변수(`MANDALART_UPLOAD_STORE_FILE`, `MANDALART_UPLOAD_STORE_PASSWORD`)를 지정하면 `artifacts/android/mandalart-mate-release.aab`가 업로드 키로 서명되어 나옵니다. 없으면 서명 전 `mandalart-mate-unsigned.aab`가 나옵니다.
- 업로드 키(`mandalart-upload.jks`, 별칭 `upload`)와 비밀번호는 저장소 밖 `_signing` 폴더와 Secret Manager `android-upload-keystore`, `android-upload-password`에 보관합니다. 업로드 인증서 SHA-256: `D8:D9:E2:20:89:9F:B0:28:E3:91:68:27:14:D7:6E:30:08:C0:F9:8A:13:E1:B0:1C:9D:45:E4:3C:1D:8E:28:FC`

## iPhone 빌드

macOS와 Xcode 26 이상이 필요합니다. 팀 ID `5B2MYJQS6K`가 프로젝트에 들어 있고 iPhone 전용(TARGETED_DEVICE_FAMILY=1)입니다.

TestFlight 업로드는 GitHub Actions의 **iPhone TestFlight upload** 워크플로(`.github/workflows/ios-testflight.yml`)를 수동 실행합니다. 저장소 Secrets에 App Store Connect API 키 `ASC_KEY_ID`, `ASC_ISSUER_ID`, `ASC_KEY_P8`(.p8 파일 내용)이 필요합니다.

```sh
npm ci
npm run sync:ios
npx cap open ios
```

Android 앱 ID와 iOS 번들 ID는 `io.github.byesol.mandalartmate`입니다.

## 모바일 프리뷰 범위

목표판과 사진은 앱에 저장되며 인터넷 연결 없이 열 수 있습니다. 사진 촬영·선택과 이미지 공유는 기기의 시스템 기능을 이용합니다.

로그인 환경변수가 없는 프리뷰에서는 기존 비공개 웹앱에서 메이트 기능을 이용할 수 있습니다.

## 앱 로그인 연결

새 목표판은 빈 상태로 시작합니다. 처음 사용하면 중심 목표와 첫 영역을 만드는 두 단계가 열리며, 개인 목표판은 로그인 없이도 이용할 수 있습니다.

앱의 메이트 로그인과 메이트 데이터는 Google Cloud 프로젝트 `mandalart-mate-515804`(서울 리전)에서 운영합니다. 기존 비공개 웹앱은 기존 사이트 로그인과 메이트 데이터를 그대로 사용하며, 앱 계정과 자동으로 합쳐지지 않습니다.

1. 앱이 시스템 브라우저로 `server/`의 `/auth/start`를 엽니다. 서버가 Google·카카오에서 계정을 확인하고 `io.github.byesol.mandalartmate://auth/callback`으로 일회용 코드를 돌려줍니다.
2. 앱이 PKCE 검증값과 함께 `/auth/token`에서 Firebase 커스텀 토큰을 받아 Firebase Authentication에 로그인합니다.
3. 메이트 API는 Firebase ID 토큰을 검증하고 Firestore와 Cloud Storage에 메이트 프로필, 연결, 공개 목표, 공유 사진을 저장합니다.

| 구성 | 값 |
|---|---|
| 메이트 API | `https://mates-api-194408282768.asia-northeast3.run.app` (Cloud Run `mates-api`) |
| Google OAuth 리디렉션 URI | `https://mates-api-194408282768.asia-northeast3.run.app/auth/callback` |
| 카카오 Redirect URI | 위와 같은 주소. REST API 키는 `KAKAO_CLIENT_ID` 환경변수, Client Secret은 Secret Manager `kakao-client-secret` |
| 비밀 값 | Secret Manager `auth-state-key`, `google-client-secret`, `kakao-client-secret`, `apple-private-key` |
| Firebase 웹 설정 | `config/firebase.mobile.json` (공개 설정값) |

서버 배포: 배포할 커밋을 `release-server` 브랜치에 푸시하면 `server-deploy.yml`이 테스트한 뒤 Cloud Run에 배포합니다. 저장된 키 없이 이 저장소의 그 브랜치만 `server-deploy` 서비스 계정을 쓸 수 있습니다. 직접 배포하려면:

```sh
cd server
gcloud run deploy mates-api --source . --project=mandalart-mate-515804 --region=asia-northeast3 \
  --service-account=mates-api@mandalart-mate-515804.iam.gserviceaccount.com --allow-unauthenticated \
  --set-secrets=AUTH_STATE_KEY=auth-state-key:latest,GOOGLE_CLIENT_SECRET=google-client-secret:latest
```

로그인이 켜진 앱 빌드는 아래 환경변수 두 개를 함께 지정합니다. 둘 다 없으면 로그인 없는 프리뷰로 빌드합니다. iPhone GitHub Actions에는 같은 값이 워크플로에 들어 있습니다.

| 이름 | 값 |
|---|---|
| `MANDALART_MATES_API_URL` | `https://mates-api-194408282768.asia-northeast3.run.app` |
| `MANDALART_FIREBASE_CONFIG` | `config/firebase.mobile.json` |

Apple 로그인은 Services ID `io.github.byesol.mandalartmate.signin`(팀 `5B2MYJQS6K`, 키 ID `8PF7DWDZ89`)로 연결되어 있고 개인 키는 Secret Manager `apple-private-key`에 있습니다. Apple Developer의 Services ID 리턴 URL은 위 Google 리디렉션 URI와 같은 주소입니다. Google 로그인 동의 화면은 현재 '테스트 중'이라 Google Cloud 콘솔의 테스트 사용자만 로그인할 수 있습니다.
