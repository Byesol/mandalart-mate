const contact = 'bsj5967@gmail.com';
const updated = '2026년 12월 20일';

function page(title, body) {
  return '<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">' +
    '<title>' + title + ' · 만다라트 메이트</title><style>' +
    'body{margin:0;background:#000;color:#f4f4f4;font:16px/1.7 -apple-system,BlinkMacSystemFont,"Apple SD Gothic Neo","Noto Sans KR",sans-serif}' +
    'main{max-width:720px;margin:0 auto;padding:32px 20px 64px}h1{font-size:28px;margin:0 0 4px}h2{font-size:19px;margin:32px 0 8px;color:#e4ff70}' +
    'p,li{color:#d8d8d8}a{color:#e4ff70}small{color:#9a9a9a}table{border-collapse:collapse;width:100%}td,th{border:1px solid #333;padding:8px;text-align:left;vertical-align:top}' +
    '</style></head><body><main>' + body + '</main></body></html>';
}

const privacy = page('개인정보처리방침', `
<h1>개인정보처리방침</h1><small>시행일 ${updated}</small>
<p>만다라트 메이트(이하 "앱")는 목표판을 기기 안에 저장하는 개인용 앱입니다. 메이트 기능을 쓰는 경우에만 아래 정보를 서버에서 처리하며, 「개인정보 보호법」 등 관련 법령을 지킵니다.</p>
<h2>1. 기기에만 저장되는 정보</h2>
<p>중심 목표, 목표 영역, 실행 목표, 완료 기록, 목표에 넣은 사진은 사용자의 기기에만 저장되며 운영자에게 전송되지 않습니다. 앱을 삭제하면 함께 지워집니다.</p>
<h2>2. 메이트 기능에서 처리하는 정보</h2>
<table><tr><th>항목</th><th>목적</th><th>보유 기간</th></tr>
<tr><td>로그인 공급자(Google·카카오·Apple)가 주는 계정 고유 식별자</td><td>메이트 계정 식별, 로그인 유지</td><td rowspan="4">계정 삭제 시 즉시 삭제</td></tr>
<tr><td>메이트 닉네임, 메이트 코드, 메이트 연결 관계</td><td>메이트 연결과 표시</td></tr>
<tr><td>사용자가 메이트에게 공개하기로 고른 목표의 제목·영역·완료일, 공개를 허용한 사진</td><td>메이트에게 목표 공유</td></tr>
<tr><td>메이트가 보낸 응원</td><td>응원 표시</td></tr></table>
<p>이름, 이메일, 전화번호, 위치, 연락처, 광고 식별자는 수집하지 않습니다. 로그인 과정에서 로그인 공급자의 인증 결과만 사용하며 비밀번호는 받지 않습니다.</p>
<h2>3. 처리 위탁과 보관 위치</h2>
<p>메이트 서버와 데이터 저장은 Google LLC의 Google Cloud(Cloud Run, Firestore, Cloud Storage, Firebase Authentication)를 이용하며, 데이터는 서울 리전(asia-northeast3)에 저장됩니다. 로그인은 Google, 카카오, Apple의 인증 서비스를 이용합니다. 이 밖에 제3자에게 제공하거나 판매하지 않습니다.</p>
<h2>4. 이용자의 권리와 삭제 방법</h2>
<p>앱의 메이트 탭에서 <b>메이트 계정 삭제</b>를 누르면 위 2번의 정보와 공개한 사진이 즉시 삭제되고, Apple로 로그인한 경우 Apple 로그인 연결도 해제됩니다. 앱을 쓸 수 없는 경우 아래 연락처로 요청하면 지체 없이 삭제합니다.</p>
<h2>5. 아동의 개인정보</h2>
<p>앱은 만 14세 미만 아동을 대상으로 하지 않으며, 만 14세 미만 아동의 개인정보를 알면서 수집하지 않습니다.</p>
<h2>6. 안전성 확보 조치</h2>
<p>모든 통신은 HTTPS로 암호화되며, 서버 데이터는 접근 권한을 최소화한 서비스 계정만 읽을 수 있습니다. 공개 사진은 연결된 메이트에게만 제공됩니다.</p>
<h2>7. 개인정보 보호책임자 및 문의</h2>
<p>이메일: <a href="mailto:${contact}">${contact}</a></p>
<h2>8. 변경</h2>
<p>이 방침이 바뀌면 앱 또는 이 페이지에서 시행일과 함께 알립니다.</p>`);

const support = page('지원', `
<h1>만다라트 메이트 지원</h1>
<p>9×9 만다라트 목표판으로 목표를 세우고, 메이트와 서로 공개한 목표에 응원하는 앱입니다.</p>
<h2>자주 묻는 질문</h2>
<p><b>목표판은 어디에 저장되나요?</b><br>기기 안에만 저장됩니다. 로그인하지 않아도 쓸 수 있습니다.</p>
<p><b>메이트는 어떻게 추가하나요?</b><br>메이트 탭에서 로그인한 뒤 "메이트 추가"에서 내 코드를 보내거나 친구 코드를 입력하세요.</p>
<p><b>계정을 지우려면?</b><br>메이트 탭 아래의 "메이트 계정 삭제"를 누르세요. 서버의 메이트 정보가 모두 삭제됩니다.</p>
<h2>문의</h2>
<p><a href="mailto:${contact}">${contact}</a></p>
<p><a href="/privacy">개인정보처리방침</a></p>`);

export const pages = {'/privacy': privacy, '/support': support, '/': support};
