// Draws the store pictures from the real app: `bash tools/store-images/run.sh` from the repository root.
const {chromium}=require('playwright');const fs=require('fs');const os=require('os');const path=require('path');
const ROOT=path.resolve(__dirname,'../..')+'/';
const O=fs.mkdtempSync(path.join(os.tmpdir(),'shots-'))+'/';
const fonts=ROOT+'app-rn/assets/fonts/';const font=n=>'data:font/otf;base64,'+fs.readFileSync(fonts+fs.readdirSync(fonts).find(x=>x.includes(n))).toString('base64');
// The sample boards in the pictures
const blocks=[0,1,2,3,5,6,7,8],g=(text='',d=null)=>({text,doneAt:d,photo:null});
const mk=(key,core,as,settings)=>({version:1,key,onboardingComplete:true,core:g(core),settings:{theme:'pastel',hidden:false,hiddenGoals:[],...settings},goals:blocks.map((block,i)=>({block,main:g(as[i][0]),actions:as[i][1]}))});
const d='2026-12-20T03:00:00.000Z',pad=a=>Array.from({length:8},(_,i)=>g(a[i]??''));
const log=mk('logg1234','오운완인증',blocks.map((_,b)=>[`${b*8+1}~${b*8+8}`,Array.from({length:8},(_,k)=>g(String(b*8+k+1),d))]),{log:true});
const map=mk('mapp1234','앱 개선',[['디자인',['색 정리','글자 크기','아이콘','첫 화면','여백']],['기능',['검색','알림','사진','공유','위젯']],['피드백',['리뷰 읽기','설문','문의 정리','인터뷰']],['서버',['속도','백업','비용','보안']],['홍보',['블로그','영상','스토어 문구']],['일정',['1월 기획','2월 개발','3월 출시']],['경쟁 앱',['장점','단점','가격']],['아이디어',['함께 쓰기','템플릿','스티커']]].map(([n,a])=>[n,pad(a)]),{look:'map',theme:'vivid'});
const goal=mk('','건강한 한 해',[['운동',['주 3회 러닝','스트레칭','계단 이용','주말 등산','자세 교정','수영 배우기','홈트 10분','만 보 걷기']],['식사',['아침 먹기','물 2L','야식 끊기','채소 먹기','도시락','커피 줄이기','천천히 먹기','과일']],['수면',['12시 취침','7시 기상','폰 멀리','낮잠 줄이기','암막 커튼','차 마시기']],['마음',['감사 일기','명상 5분','산책','하루 쉬기','일기 쓰기','거절하기']],['공부',['책 월 2권','영어 10분','강의 듣기','자격증','신문 읽기']],['관계',['부모님 전화','친구 만나기','편지 쓰기','생일 챙기기','가족 여행']],['돈',['가계부','30% 저축','구독 정리','비상금','포인트']],['취미',['기타 연습','사진 찍기','요리','전시회','캠핑']]].map(([n,a],b)=>[n,pad(a).map((x,k)=>x.text&&(b*3+k)%3===0?{...x,doneAt:d}:x)]));
const col={version:2,active:0,boards:[goal,log,map]};
// [screen, file, headline, line below], in store order
const shots=[['goal','1-goal','새해 목표, 한 장 계획표로','8개 영역과 할 일로 나눠요'],['log','2-log','오운완, 사진으로 한 칸씩','사진과 날짜로 64칸을 완성해요'],['ideas','3-ideas','복잡한 생각을 마인드맵처럼','주제 하나에서 여덟 갈래로 펼쳐요'],
['mates','4-mates','친구와 함께 응원해요','서로의 만다라트에 좋아요를 보내요'],['themes','5-themes','내 취향대로 꾸미기','만다라트마다 색 테마 8가지'],['menu','6-menu','누르면 바로 메뉴','꾹 눌러 끌면 위치도 바뀌어요']];
// Points; every picture is drawn at 3x
const stores=[{dir:'app-store',prefix:'iphone-',w:440,h:956,title:33,line:16.5,pad:58,top:172,phone:356},{dir:'play',prefix:'android-',w:360,h:720,title:26,line:13.5,pad:30,top:112,phone:272}];
(async()=>{const b=await chromium.launch();const c=await b.newContext({viewport:{width:390,height:844},deviceScaleFactor:3,isMobile:true,hasTouch:true});const p=await c.newPage();p.setDefaultTimeout(8000);const w=ms=>p.waitForTimeout(ms);const btn=(n,e=true)=>p.getByRole('button',{name:n,exact:e});const shot=n=>p.screenshot({path:O+n+'.png'});
// The owner's own photo board, laid over the grid of the record board
const photoGrid=async()=>{const box=await p.getByLabel('9×9 만다라트').first().boundingBox();await p.evaluate(async([r,src])=>{const i=new Image();i.id='photo-grid';i.src=src;i.style=`position:fixed;z-index:9;left:${r.x}px;top:${r.y}px;width:${r.width}px;height:${r.height}px;border-radius:15px`;document.body.append(i);await i.decode()},[box,'data:image/jpeg;base64,'+fs.readFileSync(ROOT+'app-rn/assets/example-log.jpg').toString('base64')])};
await p.goto('http://localhost:8099/');await p.evaluate(s=>{localStorage.clear();localStorage.setItem('mandalart-rn-preview',s)},JSON.stringify(col));await p.reload();await w(2500);
await shot('goal');await btn(/오운완인증/).first().click();await w(900);await photoGrid();await shot('log');await p.evaluate(()=>document.getElementById('photo-grid').remove());await btn(/앱 개선/).first().click();await w(900);await shot('ideas');
await btn('꾸미기').click();await w(900);await shot('themes');await p.mouse.click(180,10);await w(700);await btn(/건강한 한 해/).first().click();await w(700);
await btn(/운동 실행 목표 · 스트레칭/).first().click();await w(900);await shot('menu');await p.mouse.click(180,10);await w(600);
await p.getByRole('tab',{name:/메이트/}).click();await w(500);await btn('Google로 계속하기').click();await w(1800);await p.getByRole('textbox').fill('승리');await btn('저장').click();await w(1200);
await btn('추가').click();await w(600);await p.getByRole('textbox').fill('데모메이트');await btn('연결 요청 보내기').click();await w(2500);await p.mouse.click(180,10);await w(3500);await shot('mates');
const f=await (await b.newContext({viewport:{width:440,height:956},deviceScaleFactor:3})).newPage();const pic=n=>'data:image/png;base64,'+fs.readFileSync(O+n+'.png').toString('base64');
for(const s of stores){const dir=ROOT+'store-assets/'+s.dir+'/';for(const old of fs.readdirSync(dir))if(old.startsWith(s.prefix))fs.unlinkSync(dir+old);
await f.setViewportSize({width:s.w,height:s.h});for(const [raw,out,a,c] of shots){await f.setContent(`<style>@font-face{font-family:E;src:url(${font('ExtraBold')})}@font-face{font-family:M;src:url(${font('Medium')})}*{margin:0}body{width:${s.w}px;height:${s.h}px;background:#0b0b0b;overflow:hidden;text-align:center;color:#fafafa}</style><div style="font:${s.title}px E;letter-spacing:-.04em;padding-top:${s.pad}px">${a}</div><div style="font:${s.line}px M;letter-spacing:-.4px;color:#a8a8a8;margin-top:9px">${c}</div><img src="${pic(raw)}" style="position:absolute;left:${(s.w-s.phone)/2-1}px;top:${s.top}px;width:${s.phone}px;border-radius:${s.phone/12}px;border:1.5px solid #333">`);
await f.evaluate(()=>document.fonts.ready);await w(150);await f.screenshot({path:dir+s.prefix+out+'.png'})}}

const img=fs.readFileSync(O+'goal.png').toString('base64'),icon=fs.readFileSync(ROOT+'app-rn/assets/icon.png').toString('base64');
const q=await (await b.newContext({viewport:{width:1024,height:500}})).newPage();
await q.setContent(`<style>@font-face{font-family:P;src:url(${font('ExtraBold')})}@font-face{font-family:M;src:url(${font('Medium')||''})}*{margin:0}body{width:1024px;height:500px;background:#0b0b0b;color:#fafafa;overflow:hidden;position:relative}</style><img src="data:image/png;base64,${icon}" style="position:absolute;left:72px;top:92px;width:84px;border-radius:20px"><div style="position:absolute;left:72px;top:196px;font:72px P;letter-spacing:-2.5px">만다메</div><div style="position:absolute;left:72px;top:292px;font:27px/1.5 M;color:#b9b9b9;letter-spacing:-.8px">목표도, 기록도, 생각 정리도<br>9×9 한 판에</div><div style="position:absolute;left:560px;top:36px;width:500px;height:530px;overflow:hidden;border-radius:26px;transform:rotate(-4deg)"><img src="data:image/png;base64,${img}" style="width:500px;margin-top:-250px"></div>`);await w(300);await q.evaluate(()=>document.fonts.ready);await q.screenshot({path:ROOT+'store-assets/play/feature-graphic-1024x500.png'});
const r=await (await b.newContext({viewport:{width:512,height:512}})).newPage();await r.setContent(`<body style="margin:0"><img src="data:image/png;base64,${icon}" style="width:512px;display:block">`);await w(200);await r.screenshot({path:ROOT+'store-assets/play/icon-512.png'});
await b.close();console.log('done')})().catch(e=>{console.log('FAIL',e.message.slice(0,500));process.exit(1)})
