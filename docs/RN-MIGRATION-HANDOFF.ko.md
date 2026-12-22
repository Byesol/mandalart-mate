# 만다라트 메이트 — React Native 전환 인수인계 (전체 맥락)

> 마지막 갱신: 2026-12-22 (KST). 이 문서 하나로 새 세션이 앱 전체를 React Native로 옮기는 작업을 시작할 수 있게 정리했다.
> 사용자는 **항상 한국어** 응답을 원한다(영어로 답하면 바로 지적함).

## 새 세션에 붙여 넣을 첫 요청 (예시)

> 이 문서(`docs/RN-MIGRATION-HANDOFF.ko.md`)와 GitHub 저장소 Byesol/mandalart-mate를 읽고, 만다라트 메이트를 React Native(Expo)로 옮겨줘. 서버와 데이터 형식은 그대로 쓰고, 기존 사용자의 기기 데이터가 사라지지 않게 해줘. 한국어로 답해줘.

---

## 1. 제품 한 줄 요약

**만다라트 메이트**: 9×9 만다라트(중심 목표 1 + 영역 8 + 영역마다 실행 목표 8)로 목표를 나누고, 칸을 눌러 완료를 기록하고, 메이트(친구)와 서로의 목표판을 보며 좋아요로 응원하는 한국어 모바일 앱.

- 앱 이름 `만다라트 메이트`, 번들 ID / 패키지 `io.github.byesol.mandalartmate`
- 현재 구현: **Capacitor 8**(웹뷰 하이브리드) + 바닐라 JS/CSS 화면 + Node 서버(Cloud Run) + Firebase Auth + Firestore + Cloud Storage
- 전환 목표: 화면을 **React Native(Expo 권장)**로 다시 만든다. 서버·API·데이터 형식은 유지한다.

### 제품 원칙 (사용자가 정한 것)
- 검은 배경, 밝은(탁하지 않은) 연두·노랑 포인트. 투두메이트처럼 직관적인 동선. 참고 앱 UI를 그대로 복제하지 않는다.
- UI/UX는 "처음 보는 사람도 바로 아는" 수준으로 **아주 단순하고 직관적**이어야 한다.
- 개인 목표판은 **로그인 없이** 모두 쓴다. 로그인은 메이트 기능과 클라우드 백업에만 필요.
- 실제 버전에는 예시 목표·가짜 메이트가 없다(단, 체험용 **데모 메이트 코드**는 있음).
- 온보딩 없음(첫 실행에 바로 빈 목표판).

---

## 2. 현재 출시 상태

| 대상 | 상태 |
| --- | --- |
| App Store | **1.0.0(빌드 9) 판매 중**(2026-12-22 공개, 예전 디자인). **1.0.1(빌드 15) 심사 대기**, 승인 시 자동 출시(최신 디자인 + 한국어 로케일) |
| App Store 앱 | Apple ID 6849752161, SKU mandalartmate, 팀 5B2MYJQS6K, iPhone 전용, 무료, 중국 본토 제외 174개국, 카테고리 생산성/라이프스타일, 연령 4+ |
| TestFlight | 내부 그룹 "내부 테스터"(모든 빌드). 외부 그룹 "외부 테스터" 공개 링크 https://testflight.apple.com/join/ptec6rHt (최대 1000명). 빌드 14 베타 심사 대기 → 끝나면 15 이후 제출 |
| Google Play | 개인 개발자 계정 **byesol**(bsj5967@gmail.com, ID 6029359549782174966) **신원 확인 중** → 앱 생성 잠김. "sumi byun" 계정은 남의 것이라 절대 쓰지 않는다 |
| Play 준비물 | 스토어 문구·정책 답변: 프로젝트 문서 `claude/play-console-guide.ko.md`. 스크린샷 6장(1080×2160): 사용자 PC `store-assets/play/`. 개인 계정이라 **비공개 테스트 12명 × 14일** 필요 |
| 웹 | 예전 Sites 웹: https://mandalart-mate-goals.aridninja3.chatgpt.site/ (앱 계정과 데이터 별개) |

**버전 번호 규칙**: iOS CURRENT_PROJECT_VERSION 현재 **15**, Android versionCode 현재 **15**, 마케팅 버전 1.0.1. RN 앱의 첫 빌드는 **빌드 16 이상, 버전 1.1.0 이상**으로 올려야 스토어가 받는다.

---

## 3. 기능 명세 (빌드 15 기준, RN에서 똑같이 재현할 것)

### 3.1 공통 레이아웃
- 상단 바: 왼쪽 로고(연두 사각형 안 2×2 점) + "만다라트 메이트", 오른쪽 **이미지 저장(다운로드 아이콘)** 버튼, **설정(톱니바퀴)** 버튼. 메이트 탭에서는 이미지 저장 버튼 숨김.
- 하단 탭 **3개**: 홈 · 목표 영역 · 메이트. 메이트 탭에 빨간 숫자 배지(대기 중인 받은 요청 + 마지막 확인 이후 받은 좋아요 수, 9 넘으면 9+).
- 바텀시트형 다이얼로그. **시트 바깥(위쪽)을 누르면 닫힘**. 키보드가 뜰 때 시트가 키보드와 **동시에** 위로 올라가야 함(늦게 따라오면 사용자가 불편해함). iOS 키보드 위 `^ v ✓` 액세서리 바 숨김.

### 3.2 홈 (9×9 목표판)
- 맨 위: **내 목표판 선택 줄**(동그란 아이콘 + 판 이름, 선택된 판은 흰 테두리) + 마지막에 "+ 새 목표판". 선택된 판을 한 번 더 누르면 판 메뉴(중심 목표 편집 / 이 목표판 삭제, 판이 1개면 삭제 불가).
- 제목: **목표판 이름 = 중심 목표 텍스트**(예: "주체적인 삶") + 연필 아이콘. 누르면 중심 목표 편집. 비어 있으면 "중심 목표를 정해 주세요".
- 오른쪽: 진행률 %와 막대, 문구 "실행 목표 N개 중 M개 완료"(실행 목표만 센다. 영역·중심은 제외).
- 9×9 판: 3×3 블록 9개. 가운데 블록 = 중심 목표(가운데) + 영역 목표 8개, 바깥 블록 = 그 영역의 영역 목표(가운데) + 실행 목표 8개. 영역 목표는 가운데 블록과 바깥 블록에 **두 번** 보인다(같은 데이터).
- 칸 동작: **채워진 칸을 한 번 누르면 완료 토글**(체크 표시, 취소선, 가벼운 햅틱, 토스트 "완료했어요! 🎉"/"완료를 취소했어요."). **길게 누르면(약 480ms) 편집 시트**(누르는 동안 칸이 살짝 작아지는 애니메이션, 중간 햅틱). 빈 칸을 누르면 바로 편집(추가). 이동 거리 10px 넘으면 길게 누르기 취소(스크롤 허용).
- 칸 글씨: 칸 하나에 **실행 목표는 최대 4줄**, 영역·중심은 최대 3줄. 작은 글씨(약 2.05vw), 줄 간격 1.08, 자간 살짝 좁게. 칸은 살짝 세로로 긴 비율(1:1.08).
- 사진이 있는 칸: 사진이 칸을 채우고 아래에 제목 한 줄.
- 판 아래 안내: "칸을 누르면 완료 체크, **길게 누르면 수정**할 수 있어요."(비어 있으면 "빈 칸을 눌러 가운데 중심 목표부터 채워 보세요.")

### 3.3 목표 편집 시트
- 필드: 목표 이름(최대 48자), "완료했어요" 체크, 사진(네이티브: 카메라·앨범 선택), 사진 미리보기·제거, 목표 삭제(채워진 경우), 취소/저장.
- 사진 처리: 긴 변 1100px로 축소, JPEG 품질 0.77(데이터가 860KB 넘으면 0.59로 재압축), 흰 배경 위에 그림. **data URL(`data:image/jpeg;base64,...`)로 목표 JSON 안에 저장**.

### 3.4 목표 영역 탭 (한 화면 체크리스트)
- 맨 위: 홈과 **같은 동그란 목표판 선택 줄**.
- 머리: 작은 글씨 "목표 영역", 큰 제목 = 판 이름, 오른쪽 "완료 기록 N ›" 링크.
- 진행 막대 + "실행 목표 N개 중 M개 완료 · 누르면 완료, 길게 누르면 수정".
- 중심 목표가 없으면 "중심 목표 정하기" 점선 줄.
- 영역마다 섹션: 색 점 + 영역 이름 + "완료/전체". **영역 이름은 누르거나 길게 누르면 편집**.
- 실행 목표 행: 왼쪽 동그라미 체크(누르면 완료 토글), 텍스트(**누르면 완료 토글, 길게 누르면 편집**), 완료 시 아래에 연두색 "12월 20일 완료", 사진 썸네일(누르면 편집).
- 각 영역 끝 "+ 실행 목표 추가"(영역 이름이 없으면 "영역 이름 정하기"). 실행 목표는 영역당 최대 8개.
- 완전히 빈 영역은 맨 아래 "비어 있는 영역"에 점선 칩으로 모음.
- **완료 기록**은 이 탭의 하위 화면: 뒤로 버튼 "목표 영역", 판 이름 · N개 완료, 날짜별로 묶은 완료 목록.

### 3.5 메이트 탭
- 로그인 안 됨: 로그인 패널(Apple로 로그인, Google로 계속하기 — **Apple 버튼이 위**). 약관 동의 문구: "로그인하면 이용약관과 개인정보처리방침에 동의하게 돼요. 부적절한 콘텐츠와 괴롭힘은 허용되지 않아요." 카카오 버튼은 숨김(서버 키 미설정).
- 메인(소식):
  - 제목 "메이트" + "+ 추가"(초대 시트: 내 코드 복사/공유, 상대 코드 입력, 데모 코드 안내).
  - 연결 요청 카드(받은 요청: 수락/거절, 보낸 요청: 응답 대기).
  - **메이트 목표판 카드 그리드(2열)**: 미니 9×9(공개된 칸은 색, 완료 칸은 어둡게), 판이 여러 개면 "목표판 N개" 배지, 이름, 첫 판 이름, "완료 x / y". 누르면 그 메이트 화면.
  - 메이트가 없으면 안내 + "데모 메이트 코드 **DE30DE30DE30DE**" 안내.
  - **내 이름·내 코드 줄**(이름 수정 링크): 최근 소식보다 위.
  - "받은 좋아요" 최근 3개(♥ 이름님이 '목표'를 좋아해요 · 몇 분 전).
  - "최근 소식": **한 줄짜리 행**(아바타 32px · 목표 제목 · "이름 · 완료/진행 중 · 영역(또는 판 이름) · 날짜" · 사진 썸네일 · ♥ 버튼). 실행 목표만, 최근순 20개.
- 메이트 상세(`#mate-CODE`): 뒤로 "메이트", "이름님의 만다라트", "목표판 N개 · 실행 목표 x개 중 y개 완료", 여러 판이면 **판 이름 칩**으로 전환, 읽기 전용 9×9(칸 누르면 상세 시트), "내 목표 공개 설정", "차단", 최근 소식 8개.
- 상세 시트: 제목, "이름 · 영역 · 완료 · 날짜", 사진(공개 허용된 경우), **♥ 좋아요 하나**(누르면 빨갛게 채워짐, 다시 누르면 취소), "신고" 링크.
- 신고 시트: 이유(욕설·괴롭힘 / 음란·선정적 / 폭력·위험 / 스팸·광고 / 기타) + "이 메이트 차단하기" 체크. 신고한 글은 즉시 내 소식에서 숨겨짐.
- 차단: 확인 후 연결·서로의 공개 목표 삭제, 상대는 다시 요청 불가(차단한 쪽만 다시 요청해 해제 가능).
- 목표 공개 설정 시트: **모든 목표판의 목표를 판별로 묶어** 체크, 목표별 "사진 공개" 허용.
- 좋아요는 서버의 `cheer` 필드에 `'heart'`로 저장(예전 `clap`, `fire` 값도 좋아요로 취급).

### 3.6 설정 시트(톱니바퀴)
- 도움말: 문의하기(mailto bsj5967@gmail.com), 도움말·지원(웹 페이지)
- 약관 및 정책: 이용약관, 개인정보처리방침(웹 페이지를 인앱 브라우저로)
- 클라우드 저장: 로그인 시 "켜짐 · 저장됨 · 날짜시간"과 "지금 동기화" 버튼. 미로그인 시 설명 + Apple/Google 로그인 버튼
- 계정: 로그아웃, **계정 삭제(탈퇴)**(확인 시트: 클라우드 목표판·사진·메이트 정보 모두 삭제, 기기 목표판은 남음)
- 맨 아래 "만다라트 메이트 1.0.1 · 문의 bsj5967@gmail.com"

### 3.7 이미지 저장
- 상단 다운로드 버튼 → "9×9 전체판 저장"(PNG, 파일명 `내-만다라트.png`) / "고른 목표를 이미지로 저장". 네이티브는 공유 시트로 저장. RN에서는 `react-native-view-shot` + `expo-sharing`/`expo-media-library`로 재현.

---

## 4. 디자인 토큰

```
배경 --bg #000000 · 표면 --surface #111111 · 올린 표면 --raised #181818
글자 --ink #fafafa · 보조 --muted #c0c0c0 · 흐림 --subtle #a2a2a2 · 선 --line #303030
포인트 --accent #e1fb78 (연두) · 포인트 위 글자 --accent-ink #15180d · 위험 --danger #ffacb7
좋아요 빨강 #ff5a6e · 배지 빨강 #ff5a4e
폰트: Pretendard → Apple SD Gothic Neo → Noto Sans KR. 제목은 굵게(800~860), 자간 -0.03~-0.055em
모서리: 버튼 11px, 카드 12~14px, 시트 상단 20px, 칩 999px. 터치 영역 최소 44px
```

블록 팔레트(`model.palettes[block]` = [칸 배경, 연한 배경, 진한 글자, 강조]): 블록 번호 0~8(4가 가운데).
```
0 ['#d4ef9b','#eaf6cf','#191c15','#c3e17e']   1 ['#ffe28c','#fff1bc','#1c1913','#ffd56b']
2 ['#bce0f7','#dcf0fc','#171c20','#98caee']   3 ['#f8c5b6','#fadfd5','#211715','#f1ae9d']
4 ['#f6f4dd','#252528','#212124','#e4e9aa']   5 ['#f8d3a6','#fce7d0','#221b16','#f5b877']
6 ['#b9ebd9','#dbf4e9','#151d19','#9cdbc2']   7 ['#f3cce4','#f9e2ef','#221921','#e9abc9']
8 ['#d9cef4','#ebe3f9','#1b1821','#c5b3ec']
```
가운데 블록의 영역 칸은 그 영역이 놓인 바깥 블록 색을 쓴다. 메이트 아바타 색: `#fcf5dd #e1fb78 #ffdb78 #bce4fd #ffd0bd #d8c9fb #b6ecd8 #f6c9e2`.

---

## 5. 데이터 모델 (그대로 유지할 것)

### 5.1 목표판 (Board, version 1)
```json
{
  "version": 1, "key": "", "onboardingComplete": true,
  "core": {"text": "", "doneAt": null, "photo": null},
  "goals": [ { "block": 0, "main": {"text":"","doneAt":null,"photo":null},
               "actions": [ {"text":"","doneAt":null,"photo":null}, ... 8개 ] }, ... 8개 ]
}
```
- `goals[i].block` = `[0,1,2,3,5,6,7,8][i]`(9×9에서의 블록 위치). 실행 목표 위치도 `[0,1,2,3,5,6,7,8]`.
- 목표 ID: `core`, `<영역 0-7>:main`, `<영역 0-7>:<0-7>`. 9×9 좌표 ↔ ID 변환은 `web/model.js`의 `boardCell(board, block, position)` 참고(가운데 블록 position p → `groups.indexOf(p)+':main'`).
- `doneAt`: ISO 문자열 또는 null. `photo`: JPEG data URL 또는 null. `filled(goal)` = text나 photo가 있음. 제목 없이 사진만 있으면 "사진 기록".
- `key`: 목표판 고정 키. **원래(첫) 판은 `''`**, 새 판은 영소문자+숫자 8자(`[a-z0-9]{8}`). 메이트 공개 ID에 쓰인다.

### 5.2 기기 저장 (현재 Capacitor 앱)
- IndexedDB DB `mandalart-mate-board-v1`, 오브젝트 스토어 `boards`, 키 **`collection`** = `{version: 2, active: <선택 판 index>, boards: [Board...]}`. (아주 예전 사용자는 키 `current`에 Board 하나 → 자동 이전됨)
- localStorage:
  - `mandalart-mate-cloud-v1` = 클라우드 동기화 메타 `{uid, rev, dirty, seq, editedAt, syncedAt, photos:[업로드한 사진 해시]}`
  - `mandalart-mate-pending-social` 계열 = 메이트 공개 동기화 대기 큐
  - `mandalart-mate-alerts-seen-<uid>` = 좋아요 배지 마지막 확인 시각
- iOS에서 이 데이터는 **WKWebView 저장소(capacitor://localhost)** 안에 있다 → RN 앱은 직접 못 읽는다(9장 참고).

### 5.3 메이트 공개 목표(post) ID
- 공개 ID = `(board.key ? board.key + '/' : '') + 목표ID`. 예: 첫 판 `0:3`, 두 번째 판 `abcd1234/0:3`.
- 공개 스냅샷: `{id, title, area, board(판 이름), tint, doneAt, hasPhoto}`. `tint` = 영역의 블록 번호(중심 4). `area` = 실행 목표면 영역 이름, 영역이면 "영역 목표", 중심이면 "중심 목표".

---

## 6. 서버와 API (변경 없이 재사용)

- 기본 URL: **https://mates-api-194408282768.asia-northeast3.run.app** (Cloud Run `mates-api`, 서울)
- 소스: 저장소 `server/`(Node, `index.js` HTTP, `auth.js` OAuth, `mates.js` 메이트, `boards.js` 백업, `pages.js` 웹 페이지)
- CORS 허용 Origin: `capacitor://localhost`, `https://localhost`만. **RN은 Origin 헤더를 보내지 않으므로 그대로 동작**(Origin 없으면 통과). 웹에서 쓰려면 별도 허용 필요.
- 모든 `/api/mates/*`는 `Authorization: Bearer <Firebase ID 토큰>` 필요.

### 6.1 로그인 (서버가 OAuth를 대신 처리)
1. 앱이 PKCE `verifier`(43~128자) 생성, `challenge = base64url(SHA256(verifier))`.
2. 시스템 브라우저(iOS ASWebAuthenticationSession / SFSafari, Android Custom Tabs)로 `GET /auth/start?provider=apple|google&challenge=<43자>` 열기.
3. 서버가 공급자 로그인 → `/auth/callback` → 앱 딥링크 **`io.github.byesol.mandalartmate://auth/callback?code=<43자>`**(실패 시 `?error=denied|failed|unavailable`).
4. 앱이 `POST /auth/token {code, verifier}` → `{token}`(Firebase **커스텀 토큰**).
5. Firebase `signInWithCustomToken(token)` → 이후 `getIdToken()`을 Bearer로 사용.
- uid 형식: `google:<sub>`, `apple:<sub>`, (`kakao:<id>` 예정).
- Firebase 웹 설정(공개값, `config/firebase.mobile.json`): apiKey `AIzaSyDHZyoqoX0IHktkBlB4cdWAf875s6CdL4E`, authDomain `mandalart-mate-515804.firebaseapp.com`, projectId `mandalart-mate-515804`, appId `1:194408282768:web:e8ae625c1c5e612f87b615`.
- RN에서는 `expo-web-browser`의 `openAuthSessionAsync`로 2~3단계를 그대로 구현하면 서버 변경 없이 된다. Firebase는 JS SDK(`firebase/auth` + `getReactNativePersistence(AsyncStorage)`) 또는 `@react-native-firebase/auth`.
- 네이티브 Sign in with Apple(`expo-apple-authentication`)로 바꾸려면 서버에 "Apple identity token 검증(aud = 번들 ID `io.github.byesol.mandalartmate`) → 커스텀 토큰" 엔드포인트를 추가해야 한다. 현재 서버는 Services ID(`io.github.byesol.mandalartmate.signin`) 웹 흐름만 지원. 계정 삭제 시 Apple 토큰 해지(`appleTokens` 컬렉션의 refresh token)도 함께 맞출 것.

### 6.2 메이트 API
| 메서드·경로 | 요청 | 응답/설명 |
| --- | --- | --- |
| GET `/api/mates/state` | – | `{profile:{code,name}, connections:[{code,name,status(accepted/pending),outgoing(1/0),createdAt,acceptedAt}], selected:[{code,id,allowPhoto}], posts:[{code,name,id,title,area,board,tint,doneAt,updatedAt,hasPhoto,cheer}], received:[{code,name,id,title,cheer,cheerAt}]}` |
| GET `/api/mates/board?code=` | – | `{name, posts:[...]}` (연결된 메이트만) |
| GET `/api/mates/photo?code=&id=` | – | JPEG 바이트(공개 허용 + 사진 있음) |
| PUT `/api/mates/sharing` | `{code, goals:[스냅샷 + allowPhoto]}` (최대 730개) | 그 메이트에게 공개할 목록을 통째로 교체 |
| PUT `/api/mates/goal` | `{goal: 스냅샷}` 또는 `{id}`(삭제) | 공개된 목표 내용 갱신/삭제 |
| PUT `/api/mates/photo` | `{id, data: JPEG dataURL}` (≤900KB) | 공개 사진 업로드 |
| PUT `/api/mates/profile` | `{name}` (1~20자) | 닉네임 변경 |
| PUT `/api/mates/request` | `{code}` | 연결 요청(데모 코드면 즉시 연결 + 데모 목표 생성) |
| PUT `/api/mates/respond` | `{code, accept}` | 받은 요청 수락/거절 |
| PUT `/api/mates/remove` | `{code}` | 연결 해제 |
| PUT `/api/mates/block` | `{code}` | 차단 |
| PUT `/api/mates/report` | `{code, id, reason(abuse/sexual/violence/spam/other), block?}` | 신고(해당 글 숨김, 운영자 메일 알림) |
| PUT `/api/mates/cheer` | `{code, id, cheer: 'heart' 또는 null}` | 좋아요/취소 |
| DELETE `/api/mates/account` | – | 계정 삭제(메이트·백업·사진·Firebase 사용자·Apple 토큰 해지) |

- 메이트 코드: 14자 `[A-F0-9]`. 데모 메이트 `DE30DE30DE30DE`(uid `demo:mate`, 이름 "데모 메이트", 목표판 3개: 건강하고 단단한 한 해 / 첫 마라톤 완주 / 책 50권 읽기).

### 6.3 클라우드 백업 API
| 메서드·경로 | 요청 | 응답 |
| --- | --- | --- |
| GET `/api/mates/backup` | – | `{exists:false, rev:0}` 또는 `{exists:true, rev, updatedAt, collection}` |
| PUT `/api/mates/backup` | `{collection, baseRev, force?}` | `{rev, updatedAt}` / 409 `{conflict:true, rev, updatedAt}` |
| PUT `/api/mates/backupphoto` | `{hash(sha256 hex of JPEG bytes), data: dataURL}` (≤1MB) | 해시 검증 후 저장 |
| GET `/api/mates/backupphoto?hash=` | – | JPEG 바이트(본인 것만) |
- 업로드하는 collection에서는 사진을 `"cloud:<sha256>"`로 바꾸고 사진은 따로 올린다. 판 최대 30개, JSON 최대 900KB.
- 클라이언트 동기화 규칙(현재 구현, `web/app.js`의 `cloud` 모듈): 저장 1.5초 뒤 업로드, 앱이 다시 보일 때와 온라인이 될 때 동기화. 처음 로그인했는데 서버와 기기 양쪽에 다른 판이 있으면 "클라우드 목표판 불러오기 / 이 기기 목표판으로 덮어쓰기" 선택. 충돌(409)이면 마지막 편집 시각으로 판단.

### 6.4 서버 데이터
- Firestore: `profiles`, `codes`, `links`(members 배열, status accepted/pending/blocked, blocker, createdAt, acceptedAt, demoVersion), `posts`(문서 ID `owner|receiver|goalId`, goalId의 `/`는 `_`로), `boards`(백업, data 문자열 + rev), `authCodes`, `appleTokens`, `reports`. 클라이언트 보안 규칙은 전부 거부(서버만 접근).
- Cloud Storage `gs://mandalart-mate-515804-mate-photos`: `goal-photos/<uid>/<goalId>.jpg`(메이트 공개), `board-photos/<uid>/<hash>.jpg`(백업).
- 웹 페이지: `/privacy`, `/terms`, `/support`, `/account-deletion`(스토어 심사용, 유지 필수).

---

## 7. 인프라·계정 정보 (비밀 값은 적지 않음)

| 항목 | 값 |
| --- | --- |
| GCP 프로젝트 | `mandalart-mate-515804`(번호 194408282768), 리전 asia-northeast3, 결제 계정 01FA45-DC8237-C4592D, 월 예산 알림 ₩10,000 |
| gcloud | 사용자 PC에서 설정 이름 **`mandalart`**만 사용(`CLOUDSDK_ACTIVE_CONFIG_NAME=mandalart`). `default` 설정은 다른 프로젝트(Bookie)라 절대 건드리지 않음 |
| Cloud Run | `mates-api`, 실행 SA `mates-api@mandalart-mate-515804.iam.gserviceaccount.com`. 재배포 스크립트 PC `만다라트 메이트\_claude\06-redeploy.sh` |
| Secret Manager | `auth-state-key`, `google-client-secret`, `apple-private-key`, `kakao-client-secret`(비어 있음), `android-upload-keystore`, `android-upload-password` |
| Google OAuth | 클라이언트 ID `194408282768-oc9i380gss7t8j4o3nido7gbue74vse5.apps.googleusercontent.com`, 리디렉션 `…run.app/auth/callback`, 동의 화면 **프로덕션 게시됨**, scope `openid` |
| Apple | 팀 5B2MYJQS6K, App ID `io.github.byesol.mandalartmate`(Sign in with Apple), Services ID `io.github.byesol.mandalartmate.signin`, Sign in 키 8PF7DWDZ89 |
| App Store Connect API 키 | Key ID 8K8L9GZ827, Issuer 0bc46a86-6f1d-40f3-9d2c-75b554a9925c. GitHub Secrets `ASC_KEY_ID`, `ASC_ISSUER_ID`, `ASC_KEY_P8`, PC `C:\Users\bsj\.mandalart-signing\` |
| Android 업로드 키 | PKCS12 `mandalart-upload.jks`, alias `upload`, PC `만다라트 메이트\_signing\`·`C:\Users\bsj\.mandalart-signing\`, Secret Manager에도 백업. 인증서 SHA-256 `D8:D9:E2:20:89:9F:B0:28:E3:91:68:27:14:D7:6E:30:08:C0:F9:8A:13:E1:B0:1C:9D:45:E4:3C:1D:8E:28:FC`. **RN 앱도 반드시 같은 업로드 키로 서명**(Play 앱 서명 등록 예정) |
| 신고 알림 | Cloud Monitoring 정책 "만다라트 메이트 - 콘텐츠 신고 접수" → bsj5967@gmail.com |
| 연락처 | 심사 연락처 백승주 / bsj5967@gmail.com / +82 10-9014-5967 |

보안 권장(미완료): 채팅에 노출된 Google 클라이언트 시크릿과 ASC API 키(.p8) 교체.

---

## 8. 저장소·빌드·배포

- GitHub: **Byesol/mandalart-mate**(비공개), 기본 브랜치 `main`.
- 사용자 PC 로컬 클론: `C:\Users\bsj\Documents\Documents\ChatGPT\만다라트 메이트\mandalart-mate`(remote 이름 `github`). **GitHub main이 PC보다 앞서 있음 → PC에서 작업 전 `git pull github main`**.
- 구조: `web/`(화면: app.js, mates.js, model.js, styles.css, index.html), `native/`(Capacitor 브리지: auth.js, bridge.js), `server/`, `scripts/`(build-mobile.mjs, build-android.mjs), `ios/`, `android/`, `tools/asc/`(App Store Connect 스크립트), `store-assets/app-store/`(스크린샷 6장), `config/firebase.mobile.json`.
- 워크플로:
  - `ios-testflight.yml`: macOS에서 서명 없이 archive → exportArchive(자동 서명, ASC 키) → TestFlight 업로드. **트리거: `release-build` 브랜치 푸시**(또는 수동 실행). macOS 러너가 붐비면 "not acquired by Runner"로 취소될 수 있음 → 빈 커밋으로 재실행.
  - `app-store-connect.yml`: **트리거: `release-tasks` 브랜치 푸시**. `tools/asc/task` 파일 내용으로 동작: `status` / `release`(출시 대기 버전 공개) / `update <버전> <빌드>`(버전 생성, 업데이트 문구, 스크린샷 교체, 빌드 대기 후 연결, 심사 정보, 심사 제출, 이미 대기 중이면 취소 후 빌드 교체, 외부 베타 제출). 빌드 대기는 최대 45분.
  - 클라우드 세션은 GitHub 워크플로 직접 실행과 태그 푸시가 막혀 있어 위 브랜치 방식을 쓴다(사용자 승인됨).
- iOS 설정: iPhone 전용(TARGETED_DEVICE_FAMILY=1), `ITSAppUsesNonExemptEncryption=false`, **로케일 ko**(CFBundleDevelopmentRegion ko + CFBundleLocalizations [ko]). 권한 문구: 카메라 "목표에 첨부할 사진을 촬영할 수 있어요.", 앨범 "앨범에서 목표에 넣을 사진을 고를 수 있어요.", 사진 추가 "저장할 만다라트 이미지를 사진 보관함에 추가할 수 있어요."

---

## 9. React Native 전환 가이드

### 9.1 권장 스택
- **Expo(SDK 최신) + expo-router**, TypeScript. 빌드는 EAS Build, 라이브 업데이트는 **EAS Update**(채널: preview/production, 런타임 버전으로 네이티브 호환 관리).
- 화면: 9×9 판은 `View` 그리드(성능 위해 메모이제이션), 길게 누르기는 `Pressable onLongPress delayLongPress={480}` 또는 react-native-gesture-handler.
- 시트: `@gorhom/bottom-sheet`(키보드와 함께 올라가는 동작 기본 지원).
- 사진: `expo-image-picker` + `expo-image-manipulator`(긴 변 1100px, JPEG 0.77 → 필요 시 0.59) → **같은 data URL 형식**으로 저장(서버·동기화 호환).
- 저장: 목표판 JSON은 파일(`expo-file-system`) 또는 SQLite/MMKV. 사진이 data URL로 커서 AsyncStorage 단일 키는 피할 것.
- 이미지 저장: `react-native-view-shot` + `expo-sharing`/`expo-media-library`.
- 햅틱 `expo-haptics`, 인앱 브라우저 `expo-web-browser`, 보안 저장 `expo-secure-store`, 폰트 Pretendard(`expo-font`).
- 상태: 단순 Context/Zustand. 데이터 로직은 `web/model.js`를 TS로 옮겨 그대로 재사용(순수 함수라 이식 쉬움).

### 9.2 반드시 지킬 것
1. **같은 번들 ID/패키지·같은 팀·같은 Android 업로드 키**로 빌드해 기존 앱의 "업데이트"로 나가게 한다. 버전 1.1.0+, 빌드 16+.
2. **기존 사용자 기기 데이터 이전(가장 중요)**: 현재 데이터는 WKWebView/WebView의 IndexedDB에 있어 RN이 직접 못 읽는다. 권장 순서:
   - (a) RN 출시 **전에** Capacitor 앱 마지막 업데이트(1.0.x)를 낸다. 저장할 때마다 `collection` JSON을 `@capacitor/filesystem`의 `Directory.Data`(iOS Documents, Android files dir)에 `mandalart/collection.json`으로 함께 저장하게 한다. 그리고 이 업데이트가 충분히 퍼질 시간을 둔다.
   - (b) RN 앱 첫 실행 때 `FileSystem.documentDirectory + 'mandalart/collection.json'`이 있으면 가져와 RN 저장소로 옮긴다(`version: 2` 형식 그대로).
   - (c) 로그인 사용자는 클라우드 백업(`/api/mates/backup`)에서도 복구된다. 첫 로그인 충돌 처리 규칙(5.2·6.3)을 유지한다.
   - (d) 로컬 전용 사용자가 (a)를 거치지 않고 바로 RN으로 업데이트하면 데이터를 잃는다. 그래서 (a)는 필수이고, 출시 전 "로그인하면 백업돼요" 안내도 고려한다.
3. 목표 ID, 공개 ID(`key/0:3`), 스냅샷 필드, 좋아요 값(`heart`), 백업 형식(`cloud:<hash>`)을 바꾸지 않는다. 바꿔야 하면 서버를 먼저 하위 호환으로 고친다.
4. 스토어 심사 필수 요소 유지: Sign in with Apple(Google 로그인과 함께 제공 시 필수), 앱 내 계정 삭제, 신고·차단·약관 동의(가이드라인 1.2), 개인정보처리방침·약관·계정 삭제 링크, 로그인 없이 핵심 기능 사용, 한국어 로케일, 권한 문구, 암호화 수출 규정 false.
5. 딥링크 스킴 `io.github.byesol.mandalartmate`(로그인 콜백) 유지.
6. 동작 디테일 유지: 탭=완료/길게=수정, 시트 바깥 탭으로 닫기, 키보드와 시트 동시 이동, 칸 글씨 3~4줄.

### 9.3 진행 순서 제안
1. Expo 프로젝트 생성(같은 저장소 `app-rn/` 폴더 또는 새 브랜치), 디자인 토큰·폰트·탭 골격.
2. model.js를 TS로 이식 + 단위 테스트(boardCell, progress, nextGroupSlot, 마이그레이션).
3. 홈 9×9 → 편집 시트(사진 포함) → 목표 영역 체크리스트 → 완료 기록 → 여러 목표판.
4. 로그인(서버 브로커 흐름) → 클라우드 동기화 → 메이트(카드, 상세, 좋아요, 공개 설정, 신고·차단, 초대).
5. 설정, 이미지 저장, 계정 삭제.
6. Capacitor 마지막 업데이트(데이터 파일 내보내기) 먼저 출시.
7. RN: EAS Build → TestFlight 내부 → 외부 테스터 → App Store 단계적 출시(phased release). Android는 Play 계정이 준비되면 내부 → 비공개(12명·14일) → 프로덕션.
8. 웹(같은 코드로 유지하고 싶다면 Expo Web 검토, 아니면 기존 web/를 그대로 둠).

---

## 10. 남은 일 / 열린 이슈
- App Store 1.0.1 승인 대기(자동 출시). 승인 후 외부 TestFlight에 빌드 15 이상 제출(빌드 14 베타 심사 끝난 뒤).
- Play: 사용자 쪽 신원 확인, 판매자 상태 선언(지금은 **비거래자**, 앱 내 결제를 붙이면 **거래자**로 변경해야 함, 거래자는 연락처 공개), Android 기기 확인(Play Console 앱 로그인), 테스터 12명 Gmail 모으기. 그 뒤 앱 생성부터 비공개 테스트 업로드까지 Claude가 진행. 가이드는 프로젝트 문서 `claude/play-console-guide.ko.md`.
- 앱 내 결제는 나중에 검토(사업자등록·세무는 전문가 상담 권장).
- 라이브 업데이트: Capacitor에서는 셀프 호스팅 검토만 하고 도입하지 않음 → RN 전환 시 **EAS Update**로 해결.
- 카카오 로그인(REST 키 필요), 노출 키 교체, 홈 화면 위젯·푸시 알림(향후).

## 11. 사용자 성향 / 작업 방식
- 한국어만. 짧고 명확한 결과 보고를 선호. 많이 맡기고 오래 자리를 비우는 편이라, 되돌릴 수 있는 일은 알아서 진행하고 **되돌릴 수 없는 일(출시, 심사 취소, 삭제, 결제)만 확인**을 받는다.
- 디자인 피드백이 구체적이고 빠르다(스크린샷 주며 지적). 직관성과 단순함을 가장 중시.
- 사용자 PC(Windows) 작업은 Claude 데스크톱 앱이 켜져 있을 때만 가능(Desktop Commander PowerShell + Git Bash, 스크립트는 `만다라트 메이트\_claude\`).
