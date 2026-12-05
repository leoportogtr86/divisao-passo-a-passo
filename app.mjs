import { divisionSteps } from './engine.mjs';
const $ = (id) => document.getElementById(id);
let steps = [], position = 0;
const escape = (text) => String(text).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function svgBoard(s) {
  const top = s.displayOriginal ? s.originalA : s.dividend + '0'.repeat(s.zeros);
  const divisor = s.displayOriginal ? s.originalB : s.divisor;
  const cell = 29, left = 57, baseY = 54, rowH = 48, commaWidth = 13;
  const x = (i) => left + i * cell + (!s.displayOriginal && s.comma && i >= s.dividend.length ? commaWidth : 0);
  const rightEdge = x(top.length - 1) + 32;
  const keyX = rightEdge + 12, qX = keyX + 20;
  const width = Math.max(270, qX + Math.max(divisor.length, s.quotient.length, 2) * cell + 30);
  const height = Math.max(190, baseY + s.rows.length * rowH + 35);
  const elements = [];
  const txt = (value, tx, ty, fill, extra = '') => `<text x="${tx}" y="${ty}" fill="${fill}" ${extra}>${escape(value)}</text>`;
  const rect = (rx, ry, rw, rh) => `<rect x="${rx}" y="${ry}" width="${rw}" height="${rh}" rx="7" fill="#ffdf87"/>`;
  const active = s.active;
  if (active?.kind === 'top') elements.push(rect(x(active.start)-19,baseY-35,x(active.end)-x(active.start)+38,45));
  for (let i = 0; i < top.length; i++) elements.push(txt(top[i],x(i),baseY,'#0969f9','text-anchor="middle"'));
  if (s.comma && !s.displayOriginal) {
    if (active?.kind === 'comma') elements.push(rect(x(s.dividend.length-1)+13,baseY-29,19,42));
    elements.push(txt(',',x(s.dividend.length-1)+cell/2,baseY,'#0969f9'));
  }
  elements.push(`<path d="M${keyX} 15 V${baseY+72} M${keyX} ${baseY+16} H${width-20}" fill="none" stroke="#14203f" stroke-width="2.5" stroke-linecap="round"/>`);
  elements.push(txt(divisor,qX,baseY,'#087f71'));
  if (active?.kind === 'quotient' || active?.kind === 'comma') elements.push(rect(qX + (s.quotient.length - 1)*cell-3,baseY+29,cell+4,44));
  elements.push(txt(s.quotient,qX,baseY+64,'#7540bd',`aria-label="Quociente ${escape(s.quotient || 'ainda não calculado')}"`));
  if(s.repeatStart!==null) {
    const start=s.quotient.indexOf(',')+1+s.repeatStart;
    elements.push(`<path d="M${qX+start*cell} ${baseY+27} H${qX+s.quotient.length*cell-3}" stroke="#7540bd" stroke-width="2"/>`);
  }
  s.rows.forEach((row, i) => {
    const y = baseY + (i+1)*rowH, endX = x(row.end)+cell/2-1;
    const rowWidth = row.value.length*cell;
    if (active?.kind === 'row' && active.index === i) elements.push(rect(endX-rowWidth-5,y-35,rowWidth+10,45));
    const color = row.kind === 'product' ? '#283a5c' : '#bd5914';
    elements.push(txt(row.value,endX,y,color,'text-anchor="end"'));
    if(row.kind === 'product') {
      elements.push(txt('−',endX-rowWidth-6,y,'#516487','text-anchor="end"'));
      elements.push(`<path d="M${endX-rowWidth-30} ${y+10} H${endX+5}" stroke="#263a5d" stroke-width="2"/>`);
    }
    if(row.brought && active?.kind==='row' && active.index===i) elements.push(`<path d="M${endX+17} ${y-30} v20 m-5 -5 l5 5 5 -5" fill="none" stroke="#0969f9" stroke-width="2"/>`);
  });
  return `<svg xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Divisão na chave de ${escape(s.originalA)} por ${escape(s.originalB)}. Quociente até aqui: ${escape(s.quotient || 'ainda não calculado')}. ${escape(s.title)}" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" style="font-family:ui-monospace,'DejaVu Sans Mono',monospace;font-size:48px;font-variant-numeric:tabular-nums">${elements.join('')}</svg>`;
}
function render(scroll = true) {
  const s = steps[position];
  $('operation').textContent = `${s.originalA} ÷ ${s.originalB}`;
  $('board').innerHTML = svgBoard(s);
  $('explanation').innerHTML = `<p class="step-caption">${s.done ? 'Resultado' : 'Passo atual'}</p><div class="fresh"><div class="explanation-heading"><span class="step-bubble">${s.done ? '✓' : position + 1}</span><h2>${escape(s.title)}</h2></div><div class="equation">${escape(s.equation)}</div><p class="explanation-copy">${escape(s.text)}</p>${s.tip ? `<p class="tip">${escape(s.tip)}</p>` : ''}</div>`;
  $('step-counter').textContent = s.done ? `Conta explorada · ${position + 1} etapas` : `Etapa ${position+1} de ${steps.length}`;
  $('back').disabled = position === 0;
  $('next').disabled = s.done;
  $('next').innerHTML = s.done ? 'Concluído <span aria-hidden="true">✓</span>' : 'Próximo <span aria-hidden="true">→</span>';
  document.querySelectorAll('[data-phase]').forEach(el=>el.classList.toggle('current',el.dataset.phase === s.phase || (el.dataset.phase==='bring' && s.phase==='zero')));
  if(scroll) requestAnimationFrame(()=>{
    const scroller=$('board-scroll');
    if(s.active?.kind==='row') {
      const y=54+(s.active.index+1)*48;
      scroller.scrollTop=Math.max(0,y-scroller.clientHeight+55);
      const x=57+s.rows[s.active.index].end*29;
      scroller.scrollLeft=Math.max(0,x-scroller.clientWidth+130);
    } else { scroller.scrollTop=0; scroller.scrollLeft=(s.active?.kind==='quotient'||s.active?.kind==='comma'||s.done)?scroller.scrollWidth:0; }
  });
}
function start(a, b) {
  try {
    const nextSteps=divisionSteps(a,b);
    steps=nextSteps;position=0;$('form-error').hidden=true;
    $('dividend').removeAttribute('aria-invalid');$('divisor').removeAttribute('aria-invalid');
    render();
    return true;
  } catch(error) {
    $('form-error').textContent=error.message;$('form-error').hidden=false;
    const field=error.message.startsWith('Dividendo')?'dividend':'divisor';
    $(field).setAttribute('aria-invalid','true');$(field).focus();return false;
  }
}
$('division-form').addEventListener('submit',e=>{e.preventDefault();start($('dividend').value,$('divisor').value);});
$('next').addEventListener('click',()=>{if(position<steps.length-1){position++;render();}});
$('back').addEventListener('click',()=>{if(position>0){position--;render();}});
$('restart').addEventListener('click',()=>{position=0;render();});
document.querySelectorAll('[data-a]').forEach(button=>button.addEventListener('click',()=>{$('dividend').value=button.dataset.a;$('divisor').value=button.dataset.b;start(button.dataset.a,button.dataset.b);}));
document.addEventListener('keydown',e=>{
  if(e.target.closest('input,textarea,select,[contenteditable="true"],.board-scroll')||e.altKey||e.ctrlKey||e.metaKey)return;
  if(e.key==='ArrowRight'){e.preventDefault();$('next').click();}
  if(e.key==='ArrowLeft'){e.preventDefault();$('back').click();}
});
start('157','4');
