const $ = selector => document.querySelector(selector);
const canvas = $('canvas');
const ctx = canvas.getContext('2d');
const {sin, cos, PI} = Math;

// Project a stack of fluted discs along a closed 3D curve, back to front.
function sculpture(mode) {
  const curve = t => {
    const r = 2 + cos(3*t);
    if (mode === 1) return [3*sin(t), 1.7*sin(2*t), 1.6*cos(t)];
    if (mode === 2) return [2.5*cos(t), 2.3*sin(t), 2*sin(4*t)];
    return [r*cos(2*t), r*sin(2*t), 1.65*sin(3*t)];
  };
  ctx.clearRect(0, 0, 1200, 1080);
  const discs = [];
  for(let n=0;n<320;n++) {
    const t = n*2*PI/320;
    const [x,y,z] = curve(t);
    const [u,v,w] = curve(t+.001);
    const angle = Math.atan2(v-y,u-x);
    const tilt = Math.abs(w-z)/Math.hypot(u-x,v-y,w-z);
    discs.push({x,y,z,angle,tilt});
  }
  for(const {x,y,z,angle,tilt} of discs.sort((a,b)=>a.z-b.z)) {
    ctx.save();
    ctx.translate(600,495);
    ctx.scale(.91,.91);
    ctx.rotate(-.42);
    const scale = mode ? 146 : 144;
    ctx.translate(x*scale+ (mode ? 0 : -42),y*scale);
    const light = ctx.createLinearGradient(-86,-112,86,112);
    const l = z*7;
    light.addColorStop(0,'#c0d8ff');
    light.addColorStop(.23,'hsl(232 100% '+(70+l)+'%)');
    light.addColorStop(.6,'hsl(240 97% '+(48+l)+'%)');
    light.addColorStop(1,'#080a72');
    ctx.fillStyle = light;
    ctx.strokeStyle = 'rgba(188,215,255,.73)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(0,0,Math.max(9,128*tilt),128,angle,0,2*PI);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
  $('output').textContent = '0'+(mode+1)+' / 03　 '+['LOOP','FLOW','WAVE'][mode];
}
let mode = 0;
document.querySelectorAll('figcaption button').forEach((button,i) => {
  button.onclick = () => sculpture(mode = (mode+(i ? 1 : 2))%3);
});

const courses = [
  ['학교·청소년','AI와 만드는 우리 학교 뉴스','학교 소식을 기사로 쓰며 AI가 지어낸 사실을 가려내고, 출처를 밝히는 법을 익힙니다.','인터뷰 메모에서 핵심 내용 찾기','기사 초안과 원본 자료 대조하기','출처를 표시한 학급 뉴스레터 완성하기'],
  ['대학·청년','아이디어를 설득력 있는 발표로','관심 있는 문제를 한 가지 정하고, 자료 조사부터 발표 리허설까지 AI와 함께 준비합니다.','주제를 좁히고 조사 질문 만들기','근거를 검토하고 발표 흐름 설계하기','예상 질문을 반영해 발표 자료 고치기'],
  ['기업·기관','회의 메모에서 실행 계획까지','가상의 회의 자료로 반복 업무를 줄이는 연습을 합니다. 실제 업무에 쓸 수 있는 지시문을 완성합니다.','민감한 정보를 제거하고 입력 기준 정하기','담당자와 기한을 뽑아 업무표 만들기','누락을 점검하고 후속 메일 작성하기']
];
const form = $('form');
const program = form.elements.program;
function showCourse(i) {
  const [group,title,copy,...steps] = courses[i];
  [...$('#filters').children].forEach((button,j)=>button.setAttribute('aria-pressed',i===j));
  $('#course').innerHTML = `<div><b>WORKSHOP 0${i+1}</b><h3>${title}</h3><p>${copy}</p><a href="#contact">이 과정 문의하기 ↗</a></div><ol>${steps.map(step=>'<li>'+step+'</li>').join('')}</ol>`;
  $('#course a').onclick = () => { program.selectedIndex = i; };
}
courses.forEach(([group,title],i)=>{
  program.add(new Option(group+' · '+title,i));
  const button = document.createElement('button');
  button.textContent = group;
  button.onclick = () => showCourse(i);
  $('#filters').append(button);
});
program.add(new Option('맞춤 교육 상담',3,true,true));
showCourse(0);
form.onsubmit = async event => {
  event.preventDefault();
  const status = $('[role=status]');
  const data = Object.fromEntries(new FormData(form));
  if(!/^010\d{7,8}$/.test(data.phoneNumber.replace(/[ -]/g,''))) {
    status.textContent = '010으로 시작하는 휴대전화 번호를 확인해 주세요.';
    form.elements.phoneNumber.focus();
    return;
  }
  const submit = $('form button');
  if(submit.disabled) return;
  submit.disabled = true;
  status.textContent = '전송 중입니다…';
  try {
    const res = await fetch(form.action,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});
    if(res.status===400) {
      status.textContent = '기관명, 담당자명, 연락처와 문의 내용을 확인해 주세요.';
    } else if(res.ok && (await res.json()).success) {
      form.reset();
      status.textContent = '문의가 접수되었습니다. 남겨주신 연락처로 답변드릴게요.';
    } else throw Error();
  } catch {
    status.textContent = '접수 여부를 확인하지 못했습니다. 중복 접수를 피하려면 contact@youthfinlab.com으로 확인해 주세요.';
  } finally {
    submit.disabled = false;
  }
};
sculpture(0);
