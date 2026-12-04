import {analyze,exportIcs} from './engine.mjs';
const get=id=>document.getElementById(id);
const sample={title:'겨울 작업실 모집',text:'접수 기간: 2026. 12. 14.(월) ~ 2027. 1. 8.(금) 오후 6시 도착분까지\n결과 발표: 2027년 1월 15일(금)\n온라인 설명회: 2027. 1. 18. 오후 2시\n추가 모집: 추후 공지'};
let rows=[],dirty=false;const make=tag=>document.createElement(tag);
get('year').value=new Date().getFullYear();
function sync(message=''){
 const count=rows.filter(r=>r.checked&&r.date).length;
 get('save').disabled=dirty||!count||!get('title').value.trim();get('count').textContent=rows.length?rows.length+'개 항목':'';
 get('feedback').textContent=message||(dirty?'원문이나 기준 연도가 바뀌었습니다. 일정 읽기를 다시 눌러 주세요.':rows.length?count+'개 일정 선택됨':'');
}
function field(type,value,label,change){
 const box=make('label'),inp=make('input');box.textContent=label;inp.type=type;inp.value=value;inp.addEventListener('input',()=>change(inp.value));box.append(inp);return box;
}
function render(){
 const target=get('results');target.replaceChildren();
 if(!rows.length){const p=make('p');p.className='empty';p.textContent='인식한 날짜가 없습니다. 연·월·일이 포함된 일정 문장인지 확인해 주세요.';target.append(p);}
 for(const r of rows){
   const card=make('article'), head=make('div'),check=make('input'),name=make('input'), fields=make('div'),source=make('p');
   card.className='card';head.className='row';check.type='checkbox';check.checked=r.checked;check.disabled=!r.date;
   check.setAttribute('aria-label',r.kind+' 선택');check.onchange=()=>{r.checked=check.checked;sync()};name.className='name';name.value=r.kind;name.setAttribute('aria-label','일정 이름');name.oninput=()=>{r.kind=name.value.trim()||'일정';check.setAttribute('aria-label',r.kind+' 선택')};
   head.append(check,name);fields.className='fields';fields.append(field('date',r.date,'날짜',v=>{r.date=v;check.disabled=!v;if(!v){r.checked=false;check.checked=false}sync()}),field('time',r.time,'시각 · 한국시간',v=>{r.time=v;sync()}));
   source.className='source';source.textContent=r.line;card.append(head,fields,source);if(r.note){const msg=make('p');msg.className='note';msg.textContent=r.note;card.append(msg);}target.append(card);
 }
 sync();
}
get('analyze').onclick=()=>{if(!get('body').value.trim()){get('feedback').textContent='공고 원문을 입력해 주세요.';get('body').focus();return}if(!get('year').reportValidity())return;rows=analyze(get('body').value,Number(get('year').value));dirty=false;render();};
get('sample').onclick=()=>{get('title').value=sample.title;get('body').value=sample.text;get('year').value=2026;get('analyze').click()};
for(const id of ['body','year'])get(id).oninput=()=>{dirty=rows.length>0;sync()};
get('title').oninput=()=>sync();
get('save').onclick=()=>{const title=get('title').value.trim();if(!title||dirty)return;const data=exportIcs(title,rows),url=URL.createObjectURL(new Blob([data],{type:'text/calendar;charset=utf-8'}));const a=make('a');a.href=url;a.download=(title.replace(/[\\/:*?"<>|]/g,'_')||'날짜책갈피')+'.ics';a.click();setTimeout(()=>URL.revokeObjectURL(url),5000);sync('달력 파일을 만들었습니다. 다운로드한 파일을 달력에서 열어 주세요.');};
