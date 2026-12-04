import assert from 'node:assert/strict';
import {analyze,classify,exportIcs} from './docs/engine.mjs';
const samples=[
 ['작품을 이메일로 제출해 주세요','접수'],['신청서를 받는 기간','접수'],['지원 마감일 안내','접수'],['온라인 접수를 시작합니다','접수'],
 ['최종 합격 결과를 개별 안내합니다','결과 발표'],['공식 홈페이지에 선정자 발표','결과 발표'],['심사 결과를 공개합니다','결과 발표'],['최종 합격 안내','결과 발표'],
 ['참가자 온라인 설명회 일정','행사'],['우수작 전시 개막식','행사'],['대면 면접을 진행합니다','행사'],['현장 워크숍 안내','행사'],
 ['우리 기관 설립일','기타'],['보도자료 배포 일자','기타'],['게시물 작성일','기타'],['담당자 연락처 안내','기타']
];
const result=samples.map(([s,expected])=>({s,expected,actual:classify(s)}));
console.table(result); console.log('일치',result.filter(x=>x.actual===x.expected).length,'/',result.length);
const parse=(s)=>analyze(s,2026);
const range=parse('접수 기간: 2026. 12. 14.(월) ~ 2027. 1. 8.(금) 오후 6시 도착분까지');
assert.deepEqual(range.map(r=>[r.date,r.time,r.kind,r.checked]),[['2026-12-14','','접수 시작',false],['2027-01-08','18:00','접수 마감',true]]);
assert.equal(parse('접수: 12월 30일 ~ 1월 3일')[1].date,'2027-01-03');
assert.equal(parse('접수: 5월 3일 ~ 8일')[1].date,'2026-05-08');
assert.equal(parse('신청 마감 12/31 24:00')[0].date,'2027-01-01');
assert.equal(parse('신청 마감 2월 30일')[0].checked,false);
assert.equal(parse('신청 마감 12/3 25:00')[0].checked,false);
assert.equal(parse('최종 결과는 추후 공지')[0].checked,false);
assert.equal(parse('작성일: 2026. 12. 3.')[0].checked,false);
assert.equal(parse('날씨가 맑습니다').length,0);
const out=exportIcs('함께, 걷기',range.concat(parse('결과 발표 2027년 1월 15일')),new Date('2026-12-02T10:00Z'),()=>'test');
assert.match(out,/DTSTART:20270108T090000Z/);
assert.match(out,/DTSTART;VALUE=DATE:20270115/);
assert.match(out,/DTEND;VALUE=DATE:20270116/);
assert.match(out,/함께\\, 걷기/);
assert(out.split('\r\n').every(x=>Buffer.byteLength(x)<=75));
console.log('날짜·내보내기 사례 통과');
