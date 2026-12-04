export const labels = ['접수', '결과 발표', '행사', '기타'];
// Synthetic training phrases. Character features cope with Korean particle endings.
const corpus = [
 '신청을 받습니다|서류 접수 마감|접수 기간|지원서 제출 기한|지원자를 모집합니다|원서 제출|온라인 신청|응모 마감|참여 신청 기간|참가자 모집 일정|작품 도착분|모집 종료|서류 도착 기준|우편 소인 유효|이메일로 제출|신청서 접수 시작|추가 신청 마감|원서접수|제출 기간|공모 기간|작품 접수|등록 마감',
 '결과 발표|심사 결과 안내|합격자 발표|선정자 개별 통보|수상작 발표|선정 결과 공지|합격 통보|당첨자 발표|최종 선정 안내|심사 발표|발표일|선발 결과|결과 통지|서류 통과자 발표|결과는 홈페이지 공개|수상자 명단 공개|선정 발표',
 '시상식 개최|시상식 일정|온라인 설명회|오리엔테이션 진행|공개 발표회|행사 일정|대면 면접|본선 경연|강연 일자|워크숍 개최|전시 개막|전시 일정|교육 일정|현장 행사|온라인 설명회 개최|교육 시작|면접 일정|세미나|상영회',
 '공고 게시일|작성일|문서 수정일|공고 등록일|홈페이지 개설|지난해 통계 기준|문의 가능 시간|보도자료 배포|문서 작성|법률 개정일|발행일|자료 기준일|설립일|자료 수집 기준|담당자 연락처|공고일|업데이트'
];
function features(s) {
 const word = s.normalize('NFC').replace(/[^가-힣a-zA-Z]/g,'');
 return [...new Set([...word].flatMap((c,i)=>[c,word.slice(i,i+2),word.slice(i,i+3)]))].filter(Boolean);
}
const trained = corpus.map(group=>{
 const counts = new Map(), docs = group.split('|');
 for(const doc of docs) for(const key of features(doc)) counts.set(key,(counts.get(key)||0)+1);
 return {counts,n:docs.length};
});
export function classify(sentence) {
 const keys=features(sentence);
 const scores=trained.map(({counts,n})=>keys.reduce((sum,k)=>{
   const hits=counts.get(k)||0;
   const df=trained.filter(m=>m.counts.has(k)).length;
   return sum+Math.log1p(hits)*Math.log(5/(df+0.3))*k.length/Math.sqrt(n);
 },0));
 const ranking=scores.map((score,i)=>({score,i})).sort((a,b)=>b.score-a.score);
 return ranking[0].score<0.4||ranking[0].score<ranking[1].score*1.12?'확인 필요':labels[ranking[0].i];
}
const pad = n=>String(n).padStart(2,'0');
const ymd=(y,m,d)=>[y,pad(m),pad(d)].join('-');
export function validDay(y,m,d) {
 const date=new Date(Date.UTC(y,m-1,d));
 return y>=1900&&y<=2200&&date.getUTCFullYear()===y&&date.getUTCMonth()===m-1&&date.getUTCDate()===d;
}
function clock(raw) {
 const found=raw.match(/(오전|오후)?\s*(\d{1,2})\s*(?::\s*(\d{2})(?!\d)|시(?:\s*(\d{1,2})\s*분)?)/);
 if(!found) return {time:'',roll:false};
 let h=+found[2], m=Number(found[3]||found[4]||0);
 if(found[1]) {
   if(h<1||h>12) return {error:true};
   h=h%12+(found[1]==='오후'?12:0);
 }
 if(h===24&&m===0)return {time:'00:00',roll:true};
 if(h>23||m>59)return {error:true};
 return {time:pad(h)+':'+pad(m),roll:false};
}
export function nextDay(date) {const day=new Date(date+'T00:00:00Z'); day.setUTCDate(day.getUTCDate()+1); return day.toISOString().slice(0,10);}
function dateMatches(line, base) {
 const pattern=/(?:(?<!\d)(20\d{2}|19\d{2})\s*(?:년|[./-])\s*)?(?<!\d)(\d{1,2})\s*(?:월\s*|[./-]\s*)(\d{1,2})(?!\d)\s*(?:일|\.)?/g;
 const matches=[];
 for(const x of line.matchAll(pattern)) {
   const prior=matches.at(-1);
   const between=prior?line.slice(prior.end,x.index):'';
   const range=!!prior&&/(?:~|～|–|—|부터|\s-\s)/.test(between);
   const year=x[1]?+x[1]:prior&&range?prior.y+(+x[2]<prior.m?1:0):base;
   const m=+x[2],d=+x[3]; matches.push({index:x.index,end:x.index+x[0].length,y:year,m,d,range});
 }
 const last=matches.at(-1);
 if(last){
   const rest=line.slice(last.end);
   const same=rest.match(/^\s*(?:\([가-힣]\))?\s*(?:~|～|–|—|부터|-)\s*(\d{1,2})\s*일/);
   if(same) matches.push({index:last.end+same.index,end:last.end+same[0].length,y:last.y,m:last.m,d:+same[1],range:true});
 }
 return matches;
}
export function analyze(text, baseYear) {
 const rows=[];
 for(const line of text.normalize('NFC').split(/\r?\n|[;；]|\s+[|｜]\s+|(?<=\S)\s+(?=(?:결과\s*발표|시상식|접수\s*기간|신청\s*기간)\s*[:：])/).map(s=>s.trim()).filter(Boolean)) {
   const dates=dateMatches(line,baseYear),kind=classify(line);
   if(!dates.length){
     if(kind!=='기타'&&/(추후|미정|별도\s*(?:안내|공지)|개별\s*(?:통보|안내)|익월|다음\s*달|이번\s*달|오늘|내일|금주)/.test(line))
       rows.push({kind,date:'',time:'',line,note:'정확한 날짜를 직접 확인해 주세요.',checked:false});
     continue;
   }
   for(let i=0;i<dates.length;i++){
     const dt=dates[i], next=dates[i+1], tail=line.slice(dt.end,next?.index);
     const t=clock(tail),valid=validDay(dt.y,dt.m,dt.d)&&!t.error;
     let date=valid?ymd(dt.y,dt.m,dt.d):'';
     if(valid&&t.roll)date=nextDay(date);
     const note=!valid?'날짜나 시각이 유효하지 않습니다.':t.roll?'24시는 다음 날 00시로 저장합니다.':(/소인/.test(line)?'우편 소인 기준':/도착/.test(line)?'도착 기준':'');
     const label=kind==='접수'?(next?.range?'접수 시작':dt.range?'접수 마감':'접수'):kind;
     rows.push({kind:label,date,time:valid?t.time:'',line,note,checked:valid&&kind!=='기타'&&kind!=='확인 필요'&&label!=='접수 시작'});
   }
 }
 return rows;
}
const escapeValue=x=>String(x).replace(/\\/g,'\\\\').replace(/\r?\n|\r/g,'\\n').replace(/,/g,'\\,').replace(/;/g,'\\;');
function fold(s) {
 const parts=[];let part='',length=0; const enc=new TextEncoder();
 for(const c of s){const n=enc.encode(c).length;if(length+n>75){parts.push(part);part=' ';length=1;}part+=c;length+=n;}
 parts.push(part);return parts.join('\r\n');
}
export function exportIcs(title,rows,now=new Date(),id=()=>crypto.randomUUID()){
 const stamp=d=>d.toISOString().replace(/[-:]/g,'').replace(/\.\d{3}/,'');
 const lines=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Date Bookmark//KO','CALSCALE:GREGORIAN','METHOD:PUBLISH'];
 for(const r of rows.filter(r=>r.checked&&r.date)){
   const day=r.date.replaceAll('-','');
   const times=r.time?['DTSTART:'+stamp(new Date(r.date+'T'+r.time+':00+09:00'))]:['DTSTART;VALUE=DATE:'+day,'DTEND;VALUE=DATE:'+nextDay(r.date).replaceAll('-','')];
   lines.push('BEGIN:VEVENT','UID:'+id()+'@date-bookmark','DTSTAMP:'+stamp(now),...times,'SUMMARY:'+escapeValue(title+' · '+r.kind),'DESCRIPTION:'+escapeValue(r.line+(r.note?'\n'+r.note:'')),'END:VEVENT');
 }
 lines.push('END:VCALENDAR'); return lines.map(fold).join('\r\n')+'\r\n';
}
