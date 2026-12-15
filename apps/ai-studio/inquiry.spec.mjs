import {test} from 'node:test';
import assert from 'node:assert/strict';
import {handle} from './worker.js';

const valid = {
  organization:'테스트',name:'담당자',phoneNumber:'01012345678',budget:'미정',
  details:'<!channel> 강의 문의',program:'1',agreement:'on'
};
function post(data,send,origin='https://example.org') {
  return handle(new Request('https://example.org/api/inquiry',{
    method:'POST',headers:{origin,'content-type':'application/json'},body:JSON.stringify(data)
  }),send);
}
test('기존 교육 문의 API로 AI 접수 정보만 전달',async()=>{
  let captured;
  const response = await post({...valid,webhook:'ignore'},async(url,options)=>{
    captured = [url,JSON.parse(options.body)];
    return Response.json({success:true});
  });
  assert.equal(response.status,200);
  const [url,data] = captured;
  assert.equal(url,'https://www.youthfinlab.com/api/education-inquiry');
  assert.equal(data.phoneNumber,'010-1234-5678');
  assert.equal(data.target,'청년/사회초년생/대학생');
  assert.match(data.details,/Loop AI.*스테이지/);
  assert.ok(data.details.includes('&lt;!channel&gt;'));
  assert.ok(!('webhook' in data));
});
test('동의 누락·입력 오류·타 출처 요청 차단',async()=>{
  let calls = 0;
  const send = ()=>{ calls++; };
  for(const change of [{agreement:false},{program:'9'},{details:' '},{phoneNumber:'123'},{name:42},{details:'a'.repeat(1001)}]){
    assert.equal((await post({...valid,...change},send)).status,400);
  }
  assert.equal((await post(valid,send,'https://other.example')).status,403);
  assert.equal(calls,0);
});
test('상위 API 실패를 성공으로 표시하지 않음',async()=>{
  for(const send of [()=>Response.json({success:false}),()=>new Response('fail',{status:500}),()=>{throw Error()}]){
    assert.equal((await post(valid,send)).status,502);
  }
});
