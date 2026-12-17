'use strict';
const $=id=>document.getElementById(id), el=(tag,txt,cls)=>{const n=document.createElement(tag);if(txt!==undefined)n.textContent=txt;if(cls)n.className=cls;return n};
let data,pages=[],at=0,answers={},draftId='',storageKey='',busy=false;
const NESTED_SWOT_ROWS={
  W10:{
    key:'swot_w10_subs',
    otherKey:'swot_w10_other',
    label:'ตัวเลือกย่อยของข้อ W10',
    note:'เลือกได้มากกว่า 1 ข้อ',
    options:[
      'ไม่มีขนส่งสาธารณะ',
      'มีขนส่งสาธารณะในถนนสายหลัก ไม่มีขนส่งสาธารณะลำดับรอง',
      'ไม่มีการกำหนดจุดจอดรถที่ชัดเจน เป็นระเบียบ โดยเฉพาะในพื้นที่ที่มีการใช้งานสูง เช่น ตลาด ฯลฯ',
      'การเข้าถึงระบบขนส่งสาธารณะ รวมทั้งจุดจอด สถานีขนส่งสาธารณะ (รถไฟฟ้า รถโดยสารประจำทาง รถสองแถว ฯลฯ) ยากต่อการเข้าถึง'
    ]
  },
  W18:{
    key:'swot_w18_subs',
    otherKey:'swot_w18_other',
    label:'ตัวเลือกย่อยของข้อ W18',
    note:'เลือกได้มากกว่า 1 ข้อ',
    options:[
      'ระบบบำบัดน้ำเสียรวมชุมชน',
      'ระบบบำบัดน้ำเสียติดกับที่',
      'บึงประดิษฐ์'
    ]
  }
};
const isQuestion=q=>!['head','page'].includes(q.kind);
function normalizeLocalType(a){if(a&&a.q003==='องค์กรบริหารส่วนตำบล')a.q003='องค์การบริหารส่วนตำบล';return a}
function save(){if(confirmed||!surveyConsent)return;try{localStorage.setItem(storageKey,JSON.stringify({answers:pending?pending.answers:answers,at,draftId,consent:surveyConsent,pending:pending?{version:pending.version,id:pending.id,trap:pending.trap,consent:pending.consent||surveyConsent}:null}));$('saved').textContent='บันทึกร่างในเครื่องแล้ว'}catch(e){$('saved').textContent='ไม่สามารถบันทึกร่างได้'}}
function update(){let total=0,done=0;for(const q of data.items.filter(isQuestion)){const keys=q.kind==='grid'?q.rows.map((_,i)=>q.id+'_'+(i+1)):[q.id];for(const k of keys){total++;if(filled(answers[k]))done++}}$('bar').style.width=(total?done/total*100:0)+'%';$('progress').textContent=`หน้า ${at+1} / ${pages.length} • ตอบแล้ว ${done}/${total} ช่อง`}
function filled(v){return Array.isArray(v)?v.length>0:typeof v==='string'&&v.trim().length>0}
function set(k,v){if(!surveyConsent||busy||pending)return;answers[k]=v;save();update()}
function toggleCheckValue(key,value,checked){const a=new Set(Array.isArray(answers[key])?answers[key]:[]);checked?a.add(value):a.delete(value);set(key,[...a])}
function option(parent,k,value,type){const l=el('label',undefined,'option'),i=el('input');i.type=type;i.name=k;i.value=value;i.checked=type==='checkbox'?(answers[k]||[]).includes(value):answers[k]===value;i.addEventListener('change',()=>{if(type==='checkbox'){const a=new Set(answers[k]||[]);i.checked?a.add(value):a.delete(value);set(k,[...a])}else set(k,value)});l.append(i,el('span',value));parent.append(l)}
function nestedSwotInputs(code){const cfg=NESTED_SWOT_ROWS[code];if(!cfg)return null;const box=el('div',undefined,'nested-suboptions');box.append(el('div',cfg.label,'nested-title'));if(cfg.note)box.append(el('div','*** '+cfg.note,'nested-note'));const list=el('div',undefined,'nested-list');cfg.options.forEach(value=>{const row=el('label',undefined,'nested-item');const input=el('input');input.type='checkbox';input.name=cfg.key;input.value=value;input.checked=(answers[cfg.key]||[]).includes(value);input.onchange=()=>toggleCheckValue(cfg.key,value,input.checked);row.append(input,el('span',value));list.append(row)});const other=el('div',undefined,'nested-other');const otherCheck=el('label',undefined,'nested-item nested-other-toggle');const otherInput=el('input');otherInput.type='checkbox';otherInput.name=cfg.key;otherInput.value='อื่น ๆ';otherInput.checked=(answers[cfg.key]||[]).includes('อื่น ๆ');otherInput.onchange=()=>toggleCheckValue(cfg.key,'อื่น ๆ',otherInput.checked);otherCheck.append(otherInput,el('span','อื่น ๆ (ระบุ)'));const text=el('input');text.type='text';text.placeholder='โปรดระบุ';text.value=answers[cfg.otherKey]||'';text.oninput=()=>set(cfg.otherKey,text.value);other.append(otherCheck,text);list.append(other);box.append(list);return box}
// Display SWOT descriptions without changing stored option values.
let swotRankingLabels=null;
function swotOptionLabel(q,code){
  if(q.part!==3 || q.kind!=='list' || !/^(?:[SWOT]|SWOT รวม) — ลำดับความสำคัญที่ [1-5]$/.test(q.title))return code;
  if(!swotRankingLabels){
    swotRankingLabels=new Map();
    for(const item of data.items){
      if(item.part!==3 || item.kind!=='grid' || !item.title.endsWith(' — ความเห็น'))continue;
      const dict=swotTexts(item);
      for(const row of item.rows){
        const original=row.includes('ต้นฉบับ S20')?'S20':row;
        const text=dict[original]||dict[row];
        if(text)swotRankingLabels.set(row,row+' — '+text.replace(/^[SWOT]\d+\s*/,'').replace(/\s+/g,' ').trim());
      }
    }
  }
  return swotRankingLabels.get(code)||code;
}
// Use a wrapping, scrollable choice list for SWOT rankings only.
function isSwotRanking(q){return q.part===3&&q.kind==='list'&&/^(?:[SWOT]|SWOT รวม) — ลำดับความสำคัญที่ [1-5]$/.test(q.title)}
function renderSwotRanking(q){
  const box=el('div');box.style.cssText='min-width:0;max-width:100%;position:relative';
  const trigger=el('button');trigger.type='button';trigger.setAttribute('aria-expanded','false');trigger.setAttribute('aria-controls',q.id+'-swot-choices');
  trigger.style.cssText='display:flex;align-items:center;justify-content:space-between;gap:12px;width:100%;min-width:0;max-width:100%;box-sizing:border-box;padding:12px;text-align:left;white-space:normal;overflow-wrap:anywhere;word-break:normal;background:#fff;color:#20332b;border:1px solid #9baea3;border-radius:6px;font:inherit;cursor:pointer';
  const label=el('span');label.style.cssText='min-width:0;flex:1;white-space:normal;overflow-wrap:anywhere;line-height:1.6';
  const arrow=el('span','▾');arrow.setAttribute('aria-hidden','true');trigger.append(label,arrow);
  const panel=el('div');panel.id=q.id+'-swot-choices';panel.setAttribute('role','group');panel.setAttribute('aria-label',q.title);
  panel.style.cssText='display:none;max-height:min(48vh,420px);overflow-y:auto;overflow-x:hidden;box-sizing:border-box;width:100%;min-width:0;max-width:100%;margin-top:5px;border:1px solid #9baea3;border-radius:6px;background:#fff;overscroll-behavior:contain';
  const entries=[];
  let value=q.options.includes(answers[q.id])?answers[q.id]:'';
  function refresh(){
    const text=value?swotOptionLabel(q,value):'— เลือกคำตอบ —';label.textContent=text;trigger.setAttribute('aria-label',q.title+': '+text);
    for(const {code,b} of entries){const selected=code===value;b.setAttribute('aria-pressed',String(selected));b.style.background=selected?'#e0eee5':'#fff';b.style.color='#20332b';}
  }
  function open(v){panel.style.display=v?'block':'none';trigger.setAttribute('aria-expanded',String(v));arrow.textContent=v?'▴':'▾';}
  for(const code of ['',...q.options]){
    const b=el('button',code?swotOptionLabel(q,code):'— เลือกคำตอบ —');b.type='button';
    b.style.cssText='display:block;width:100%;min-width:0;max-width:100%;box-sizing:border-box;padding:11px 12px;margin:0;border:0;border-bottom:1px solid #e4ebe6;border-radius:0;text-align:left;white-space:normal;overflow-wrap:anywhere;word-break:normal;line-height:1.6;font:inherit;line-height:1.6;cursor:pointer';
    b.onclick=()=>{if(!surveyConsent||busy||pending)return;set(q.id,code);value=code;refresh();open(false);trigger.focus();};
    b.onmouseenter=()=>{b.style.background=code===value?'#e0eee5':'#f1f6f3'};b.onmouseleave=()=>{b.style.background=code===value?'#e0eee5':'#fff'};
    entries.push({code,b});panel.append(b);
  }
  trigger.onclick=()=>{if(!surveyConsent||busy||pending)return;const opening=trigger.getAttribute('aria-expanded')!=='true';open(opening);if(opening){const current=entries.find(x=>x.code===value);if(current)panel.scrollTop=current.b.offsetTop-panel.offsetTop;}};
  box.addEventListener('keydown',e=>{if(e.key==='Escape'&&trigger.getAttribute('aria-expanded')==='true'){e.preventDefault();open(false);trigger.focus();}else if(['ArrowDown','ArrowUp','Home','End'].includes(e.key)&&(e.target===trigger||entries.some(x=>x.b===e.target))){if(e.target===trigger&&(e.key==='Home'||e.key==='End'))return;e.preventDefault();open(true);const i=entries.findIndex(x=>x.b===e.target);const j=e.key==='Home'?0:e.key==='End'?entries.length-1:i<0?(e.key==='ArrowDown'?0:entries.length-1):Math.max(0,Math.min(entries.length-1,i+(e.key==='ArrowDown'?1:-1)));entries[j].b.focus();}});
  box.addEventListener('focusout',e=>{if(e.relatedTarget&&!box.contains(e.relatedTarget))open(false);});
  refresh();box.append(trigger,panel);return box;
}
function renderQ(q){const c=el('div',undefined,'question');c.dataset.id=q.id;const h=el('h3',q.title);if(q.required)h.append(el('span',' *','required'));c.append(h);if(q.help)c.append(el('div',q.help,'help'));
if(q.kind==='grid'){q.rows.forEach((r,i)=>{const row=el('div',undefined,'gridrow'),key=q.id+'_'+(i+1);row.append(el('strong',r));const choices=el('div',undefined,'choices');q.options.forEach(o=>option(choices,key,o,'radio'));row.append(choices);c.append(row)})}
else if(q.kind==='mc'||q.kind==='check'){q.options.forEach(o=>option(c,q.id,o,q.kind==='check'?'checkbox':'radio'))}
else if(isSwotRanking(q)){c.append(renderSwotRanking(q))}
else if(q.kind==='list'){const s=el('select');s.setAttribute('aria-label',q.title);s.append(new Option('— เลือกคำตอบ —',''));q.options.forEach(o=>s.append(new Option(swotOptionLabel(q,o),o)));s.value=answers[q.id]||'';c.append(s);const detail=el('div',undefined,'doc-text');detail.style.overflowWrap='anywhere';const showDetail=()=>{const label=swotOptionLabel(q,s.value);detail.textContent=label!==s.value?label:'';detail.hidden=!detail.textContent};s.onchange=()=>{set(q.id,s.value);showDetail()};if(q.part===3){c.append(detail);showDetail()}}
else {const t=el(q.kind==='para'?'textarea':'input');t.setAttribute('aria-label',q.title);t.placeholder='กรอกคำตอบ';t.value=answers[q.id]||'';t.maxLength=20000;t.oninput=()=>set(q.id,t.value);c.append(t)}return c}
// Document-style views retain the original answer keys and option values.
function inputCell(q,key,value){const td=el('td',undefined,'rating-cell');const l=el('label',undefined,'rating-hit');const i=el('input');i.type='radio';i.name=key;i.value=value;i.checked=answers[key]===value;i.setAttribute('aria-label',q.title+' '+value);i.onchange=()=>set(key,value);l.append(i,el('span',value,'mobile-label'));td.append(l);return td}
function cell(tag,txt,span=1){const c=el(tag,txt);if(span>1)c.colSpan=span;return c}
function tableWrap(cls){const wrap=el('div',undefined,'table-wrap');wrap.tabIndex=0;wrap.setAttribute('aria-label','ตารางแบบสอบถาม เลื่อนแนวนอนได้');const t=el('table',undefined,'doc-table '+cls);const h=el('thead'),body=el('tbody');t.append(h,body);wrap.append(t);return {wrap,t,h,body}}
function addHeaders(h,labels){const r=el('tr');labels.forEach(x=>r.append(cell('th',x)));h.append(r)}
function fieldInCell(q){const td=el('td');td.dataset.id=q.id;const t=el(q.kind==='para'?'textarea':'input');t.setAttribute('aria-label',q.title);t.placeholder='กรอกข้อมูล';t.value=answers[q.id]||'';t.maxLength=20000;t.oninput=()=>set(q.id,t.value);td.append(t);return td}
function problems(items){const {wrap,h,body}=tableWrap('problem-table');addHeaders(h,['ลำดับที่','เรื่อง/ประเด็น','ปัญหา อุปสรรค','แนวทางการแก้ไขและปัจจัยแห่งความสำเร็จ','ข้อเสนอแนะ']);for(let i=0;i<items.length;i+=5){const qs=items.slice(i,i+5),r=el('tr');r.append(cell('th',String(i/5+1)));r.append(fieldInCell(qs[0]),fieldInCell(qs[1]));const pair=el('td');for(const q of qs.slice(2,4)){const c=fieldInCell(q),l=el('label',q.title.split(' — ').pop(),'inline-caption');l.dataset.id=q.id;l.append(c.firstChild);pair.append(l)}r.append(pair,fieldInCell(qs[4]));body.append(r)}return wrap}
function phaseText(q){const out=['','',''];const chunks=q.help.split(/(?:^|\n)มาตรการ\/แนวทางระยะ(สั้น|ปานกลาง|ยาว)\s*[^\n]*\n/);for(let i=1;i<chunks.length;i+=2){const j=['สั้น','ปานกลาง','ยาว'].indexOf(chunks[i]);if(j>=0)out[j]=chunks[i+1].trim()}return out}
function measureTable(qs,p){const {wrap,h,body}=tableWrap('measure-table');const r=el('tr');for(const x of ['ข้อ','มาตรการ/แนวทางระยะสั้น\nพ.ศ. 2563–2565','มาตรการ/แนวทางระยะปานกลาง\nพ.ศ. 2566–2570','มาตรการ/แนวทางระยะยาว\nพ.ศ. 2571–2580','หน่วยงานรับผิดชอบหลัก','หน่วยงานสนับสนุน']){const th=cell('th',x);th.rowSpan=2;r.append(th)}r.append(cell('th','ความคิดเห็น',qs[0].options.length));h.append(r);addHeaders(h,qs[0].options);for(const q of qs){const row=el('tr');row.dataset.id=q.id;const phases=phaseText(q);row.append(cell('th',q.title.match(/มาตรการข้อ\s*(.+)$/)?.[1]||q.title));phases.forEach(v=>row.append(cell('td',v||'—')));row.append(cell('td',p.agencyMain||'—'),cell('td',p.agencySupport||'—'));q.options.forEach(o=>row.append(inputCell(q,q.id,o)));body.append(row)}return wrap}
function plainRatingTable(qs){const {wrap,h,body}=tableWrap('plain-rating');addHeaders(h,['ประเด็น',...qs[0].options]);for(const q of qs){const r=el('tr');r.dataset.id=q.id;const td=el('td');td.append(el('strong',q.title),el('div',q.help,'doc-text'));r.append(td);q.options.forEach(o=>r.append(inputCell(q,q.id,o)));body.append(r)}return wrap}
function swotTexts(q){const blocks=(q.help||'').split(/\n\s*\n/).filter(Boolean);return Object.fromEntries(blocks.map(b=>[b.match(/^[SWOT]\d+/)?.[0]||'',b]));}
function swotTable(q,a){const {wrap,h,body}=tableWrap('swot-table');const r=el('tr');const th=cell('th','ประเด็นพิจารณา');th.rowSpan=2;r.append(th,cell('th','ความเห็น',q.options.length),cell('th','การดำเนินงานของหน่วยงานท่าน',a.options.length));h.append(r);addHeaders(h,[...q.options,...a.options.map((v,i)=>v+' — '+(['ไม่เกี่ยวข้อง','ต่ำ','ปานกลาง','สูง','สูงมาก'][i]||''))]);const dict=swotTexts(q);for(let i=0;i<q.rows.length;i++){const code=q.rows[i];const original=code.includes('ต้นฉบับ S20')?'S20':code;const row=el('tr');row.dataset.id=q.id;const desc=el('td',undefined,'swot-text');desc.append(el('strong',code),el('div',(dict[original]||dict[code]||code).replace(/^[SWOT]\d+\s*/,''),'doc-text'));const nested=nestedSwotInputs(original);if(nested)desc.append(nested);row.append(desc);q.options.forEach(o=>row.append(inputCell(q,q.id+'_'+(i+1),o)));a.options.forEach(o=>row.append(inputCell(a,a.id+'_'+(i+1),o)));body.append(row)}const outer=el('section',undefined,'doc-block');outer.dataset.id=a.id;outer.append(el('h3',q.title.replace(/ — ความเห็น$/,''),'doc-heading'),wrap);return outer}
function sameOptions(a,b){return JSON.stringify(a.options)===JSON.stringify(b.options)}
function renderItems(p,root){const arr=p.items; if(p.part===1&&arr.length===25&&arr.every((q,i)=>q.kind==='para'&&q.title.startsWith('ลำดับที่ '+(Math.floor(i/5)+1)+' — '))){root.append(problems(arr));return}if(p.part===1){const g=el('div',undefined,'agency-grid');for(const q of arr){if(q.kind==='head'){g.append(el('h2',q.title,'full'));if(q.help)g.append(el('p',q.help,'full'));continue}const c=renderQ(q);if(q.kind!=='text'||['q002','q005','q006','q013'].includes(q.id))c.classList.add('full');g.append(c)}root.append(g);return}for(let i=0;i<arr.length;i++){const q=arr[i],next=arr[i+1];if(q.kind==='head'){root.append(el('h2',q.title,'doc-heading'));if(q.help)root.append(el('p',q.help));continue}if(p.part===3&&q.kind==='grid'&&next?.kind==='grid'&&q.title.endsWith(' — ความเห็น')&&next.title.endsWith(' — การดำเนินงานของหน่วยงานท่าน')&&q.title.replace(/ — ความเห็น$/,'')===next.title.replace(/ — การดำเนินงานของหน่วยงานท่าน$/,'')&&JSON.stringify(q.rows)===JSON.stringify(next.rows)&&q.rows.every(code=>swotTexts(q)[code.includes('ต้นฉบับ S20')?'S20':code])){root.append(swotTable(q,next));i++;continue}if(p.part===2&&q.kind==='mc'){const isMeasure=x=>x?.kind==='mc'&&x.title.includes('มาตรการข้อ')&&phaseText(x).some(Boolean);const mode=isMeasure(q);const qs=[q];while(arr[i+1]?.kind==='mc'&&isMeasure(arr[i+1])===mode&&sameOptions(q,arr[i+1]))qs.push(arr[++i]);root.append(mode?measureTable(qs,p):plainRatingTable(qs));continue}root.append(renderQ(q))}}
function render(scroll=true){const root=$('page');root.replaceChildren();const p=pages[at];const s=el('div',undefined,'section');s.append(el('div','ส่วนที่ '+p.part,'eyebrow'),el('h2',p.title));if(p.help)s.append(el('p',p.help,'doc-text'));root.append(s);const context=el('section',undefined,'response-context');context.append(el('strong','คำแนะนำในการให้ความคิดเห็น'),el('p','ให้ความเห็นในฐานะหน่วยงานของท่านมีการดำเนินงานเกี่ยวข้องกับด้านสิ่งแวดล้อมชุมชนในระดับพื้นที่ แม้ไม่ปรากฎชื่อเป็นหน่วยงานรับผิดชอบหลัก หรือหน่วยงานสนับสนุนภายใต้แนวทางฯ'));root.append(context);if(p.part===3&&p.items.some(q=>q.kind==='grid')){const g=p.items.find(q=>q.kind==='grid'&&q.title.endsWith('การดำเนินงานของหน่วยงานท่าน'));if(g){const intro=(g.help||'').split(/\n\s*\n/)[0].replace(/\n(?=\/)/g,' ');const guide=el('div',undefined,'scale-guide');guide.append(el('strong','เกณฑ์การดำเนินงานของหน่วยงาน (0–4)'));const scores=el('div',undefined,'score-guide');intro.split(/\n(?=[0-4] —)/).forEach(v=>scores.append(el('div',v)));guide.append(scores);root.append(guide)}}renderItems(p,root);$('prev').disabled=at===0;$('next').hidden=at===pages.length-1;$('submit').hidden=at!==pages.length-1;document.querySelectorAll('nav button').forEach((b,i)=>{b.classList.toggle('active',i===at);b.setAttribute('aria-current',i===at?'page':'false')});const active=document.querySelector('nav button.active');if(active){document.querySelectorAll('nav details').forEach(d=>d.open=d===active.closest('details'))}update();save();if(scroll)window.scrollTo({top:0,behavior:'instant'})}
function go(i){if(busy||pending)return;at=Math.min(pages.length-1,Math.max(0,i));$('intro').open=at===0;$('message').textContent='';render()}
function missing(){for(let i=0;i<pages.length;i++)for(const q of pages[i].items){if(!q.required||!isQuestion(q))continue;const keys=q.kind==='grid'?q.rows.map((_,j)=>q.id+'_'+(j+1)):[q.id];if(keys.some(k=>!filled(answers[k])))return {i,q}}return null}
// Reliable delivery: keep an immutable submission until server acknowledges its ID.
let pending=null, accessCode='', confirmed=false;
const retryMax=6, requestTimeout=30000;
const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
function deliveryError(message,retryable=false,code=''){return Object.assign(new Error(message),{retryable,code})}
function snapshot(){return JSON.parse(JSON.stringify({version:data.version,id:draftId,answers:answers,trap:$('website_check').value||'',consent:surveyConsent}))}
function exportBackup(){if(!data||confirmed)return;const p=pending||snapshot();const backup={format:'community-survey-backup-v1',exportedAt:new Date().toISOString(),status:pending?'unconfirmed':'draft',version:p.version,id:p.id,answers:p.answers,consent:p.consent||surveyConsent};const url=URL.createObjectURL(new Blob([JSON.stringify(backup,null,2)],{type:'application/json;charset=utf-8'}));const a=el('a');a.href=url;a.download='survey-'+p.version+'-'+p.id+'.json';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000)}
function setLocked(){const locked=busy||!!pending;$('page').querySelectorAll('input,textarea,select,button').forEach(x=>x.disabled=locked);$('prev').disabled=locked||at===0;$('next').disabled=locked;$('submit').disabled=locked;$('clear').disabled=locked;$('nav').querySelectorAll('button').forEach(x=>x.disabled=locked);$('delivery').hidden=!pending;$('retry-send').disabled=busy;$('unlock-send').disabled=busy;$('backup').disabled=!data||confirmed;}
function showDelivery(text){$('delivery-text').textContent=text;$('message').textContent=text;setLocked()}
function restorePending(p){if(p&&p.version===data.version&&p.id===draftId&&p.answers&&typeof p.answers==='object'&&!Array.isArray(p.answers)){pending={...p,consent:p.consent||surveyConsent};answers=JSON.parse(JSON.stringify(p.answers));at=pages.length-1;}}
async function postOnce(payload){const controller=new AbortController();const timer=setTimeout(()=>controller.abort(),requestTimeout);try{const r=await fetch(window.SURVEY_ENDPOINT,{method:'POST',headers:{'Content-Type':'text/plain;charset=UTF-8'},body:JSON.stringify({...payload, ...(accessCode?{accessCode}:{} )}),redirect:'follow',signal:controller.signal});if(!r.ok){const retryable=r.status===408||r.status===429||r.status>=500;throw deliveryError('เซิร์ฟเวอร์ตอบ HTTP '+r.status,retryable,'HTTP_'+r.status)}let j;try{j=await r.json()}catch(e){throw deliveryError('ไม่ได้รับผลยืนยันจากเซิร์ฟเวอร์',true,'BAD_RESPONSE')}if(j.ok===true&&j.id===payload.id)return j;if(j.ok===true)throw deliveryError('รหัสยืนยันไม่ตรงกับคำตอบ',true,'BAD_ID');const message=String(j.error||'ไม่ได้รับผลยืนยัน');const retryable=typeof j.retryable==='boolean'?j.retryable:!/เวอร์ชัน|รหัสคำถาม|ตัวเลือกไม่ถูกต้อง|กรุณาตอบ|คำตอบไม่ถูกต้อง|ข้อมูลใหญ่|setupSurvey/.test(message);throw deliveryError(message,retryable,j.code||'')}catch(e){if(e.name==='AbortError')throw deliveryError('หมดเวลารอผลยืนยัน',true,'TIMEOUT');if(typeof e.retryable==='boolean')throw e;throw deliveryError('การเชื่อมต่อขัดข้องหรืออินเทอร์เน็ตไม่พร้อม',true,'NETWORK')}finally{clearTimeout(timer)}}
async function deliver(){if(!surveyConsent||busy||!pending)return;if(!window.SURVEY_ENDPOINT){showDelivery('ยังไม่ได้ตั้งค่า URL ของระบบรับคำตอบ กรุณาแจ้งผู้ดูแล');return}busy=true;save();setLocked();let error;try{await sleep(Math.random()*1200);for(let i=0;i<retryMax;i++){showDelivery('กำลังส่งคำตอบ ครั้งที่ '+(i+1)+' / '+retryMax+' — โปรดอย่าปิดหน้านี้');try{await postOnce(pending);confirmed=true;const id=pending.id;pending=null;accessCode='';try{localStorage.removeItem(storageKey)}catch(e){}$('form').hidden=true;$('intro').hidden=true;$('nav').hidden=true;$('clear').hidden=true;$('backup').hidden=true;$('delivery').hidden=true;$('message').replaceChildren(el('h2','ส่งคำตอบสำเร็จ'),el('p',data.thanks),el('p','รหัสอ้างอิง: '+id));$('message').style.color='#195b46';window.scrollTo({top:0,behavior:'instant'});return}catch(e){error=e;if(e.code==='ACCESS_CODE'){const code=prompt('แบบสอบถามนี้ต้องใช้รหัสเข้าถึง กรุณากรอกรหัสที่ผู้ดูแลแจ้งให้ทราบ');if(!code)break;accessCode=code;if(i===retryMax-1)break;continue}if(!e.retryable||i===retryMax-1)break;const delay=Math.min(30000,2000*Math.pow(2,i))*(0.5+Math.random()*0.5);showDelivery('ยังไม่ได้รับผลยืนยัน: '+e.message+'\nระบบจะลองส่งใหม่อัตโนมัติใน '+Math.ceil(delay/1000)+' วินาที');await sleep(delay)}}}finally{busy=false;if(!confirmed){save();showDelivery('ยังยืนยันการบันทึกไม่ได้: '+(error?.message||'ไม่ทราบสถานะ')+'\nคำตอบชุดเดิมและรหัสอ้างอิงถูกเก็บไว้ (หากเบราว์เซอร์อนุญาต) กดส่งซ้ำหรือดาวน์โหลดสำรองได้ ห้ามกรอกใหม่เพื่อหลีกเลี่ยงรายการซ้ำ');$('delivery').scrollIntoView({block:'nearest'});}}}
async function submit(e){e.preventDefault();if(!surveyConsent||busy||confirmed)return;if(pending){await deliver();return}const m=missing();if(m){go(m.i);$('message').textContent='กรุณาตอบข้อบังคับ: '+m.q.title;document.querySelector(`[data-id="${m.q.id}"]`)?.scrollIntoView({behavior:'smooth'});return}if(!window.SURVEY_ENDPOINT){$('message').textContent='โหมดทดลอง: ยังไม่ได้ตั้งค่า Google Apps Script ใน config.js จึงยังไม่ส่งข้อมูล';return}if(!confirm('ยืนยันส่งคำตอบไปยังผู้ดูแลแบบสอบถาม?'))return;pending=snapshot();save();await deliver()}
function installDelivery(restored){window.addEventListener('beforeunload',e=>{if(!confirmed&&(busy||pending)){e.preventDefault();e.returnValue='';}});$('backup').onclick=()=>{if(confirm('ไฟล์สำรองมีข้อมูลคำตอบและอาจมีข้อมูลส่วนบุคคล กรุณาเก็บไว้ในที่ปลอดภัย ต้องการดาวน์โหลดหรือไม่?'))exportBackup()};$('backup-pending').onclick=$('backup').onclick;$('retry-send').onclick=()=>deliver();$('unlock-send').onclick=()=>{if(busy||!pending)return;if(!confirm('คำตอบเดิมอาจถูกบันทึกแล้ว หากแก้ไขและส่งด้วยรหัสใหม่อาจเกิดรายการซ้ำ กรุณาตรวจสอบกับผู้ดูแลก่อน ต้องการยกเลิกการส่งที่ยังไม่ยืนยันและสร้างรหัสใหม่หรือไม่?'))return;pending=null;answers=normalizeLocalType(answers);accessCode='';draftId=crypto.randomUUID?crypto.randomUUID():Date.now()+'-'+Math.random().toString(36).slice(2);$('message').textContent='';save();render(false);setLocked()};restorePending(restored);if(pending){showDelivery('พบคำตอบที่ยังไม่ได้รับการยืนยันจากครั้งก่อน กดส่งซ้ำเพื่อใช้รหัสอ้างอิงเดิม หรือดาวน์โหลดสำรอง')};}
async function init(){let restored=null;try{const r=await fetch('questions.json?v=guideline-20261203',{cache:'no-cache'});if(!r.ok)throw Error('โหลดไฟล์คำถามไม่ได้');data=await r.json();storageKey='community-survey-'+data.version;draftId=crypto.randomUUID?crypto.randomUUID():Date.now()+'-'+Math.random().toString(36).slice(2);try{const a=JSON.parse(localStorage.getItem(storageKey)||'null');if(a){answers=a.pending?(a.answers||{}):normalizeLocalType(a.answers||{});at=a.at||0;draftId=a.draftId||draftId;restored=a.pending?{...a.pending,answers:a.pending.answers||a.answers}:null}}catch(e){}$('intro').open=at===0;$('title').textContent=data.title;$('description').textContent=data.description;let p={part:1,title:'รายละเอียดหน่วยงานและผู้ให้ข้อมูล',items:[]};pages.push(p);for(const q of data.items){if(q.kind==='page'){p={part:q.part,title:q.title,help:q.help,agencyMain:q.agencyMain,agencySupport:q.agencySupport,items:[]};pages.push(p)}else {if(q.part!==p.part){p={part:q.part,title:'ส่วนที่ '+q.part,items:[]};pages.push(p)}p.items.push(q)}}at=Math.max(0,Math.min(at,pages.length-1));const names=['ข้อมูลหน่วยงาน','แนวทางการจัดการ','ทวนสอบ SWOT','ทิศทางอนาคต'];for(let part=1;part<=4;part++){const d=el('details'),s=el('summary',`${part}. ${names[part-1]}`);d.append(s);pages.forEach((p,i)=>{if(p.part===part){const b=el('button',`${i+1}. ${p.title}`);b.type='button';b.onclick=()=>go(i);d.append(b)}});$('nav').append(d)}$('prev').onclick=()=>go(at-1);$('next').onclick=()=>go(at+1);$('form').onsubmit=submit;$('clear').onclick=()=>{if(!busy&&!pending&&confirm('ลบร่างทั้งหมดในอุปกรณ์นี้หรือไม่?')){answers={};draftId=crypto.randomUUID?crypto.randomUUID():Date.now()+'-'+Math.random().toString(36).slice(2);go(0)}};installDelivery(restored);render(false);setLocked()}catch(e){$('message').textContent=e.message+' — เปิดผ่าน Live Server ไม่ใช่เปิดไฟล์ HTML โดยตรง'}}
// Consent is collected before init reads or writes the existing local draft.
const consentVersion='2026-12-03-v1';
let surveyConsent=null;
function startOnboarding(){
 const dialog=$('onboarding'), checkbox=$('consent-check'), accept=$('consent-yes');
 let step=1;
 function showStep(n){step=n;const first=n===1;$('onboard-guide').hidden=!first;$('onboard-consent').hidden=first;$('guide-actions').hidden=!first;$('consent-actions').hidden=first;$('onboard-step').textContent='ขั้นตอนที่ '+n+' / 2';$('onboard-title').textContent=first?'คำแนะนำการใช้งานระบบแบบสอบถาม':'การให้ความยินยอมในการเก็บรวบรวมและใช้ข้อมูลส่วนบุคคล';$('onboard-content').scrollTop=0;if(first){$('guide-next').focus()}else{$('onboard-content').focus()}}
 checkbox.checked=false;accept.disabled=true;
 checkbox.addEventListener('change',()=>{accept.disabled=!checkbox.checked});
 $('guide-next').onclick=()=>showStep(2);$('consent-back').onclick=()=>showStep(1);
 dialog.addEventListener('cancel',e=>e.preventDefault());
 accept.onclick=()=>{if(step!==2||!checkbox.checked||surveyConsent)return;surveyConsent={accepted:true,version:consentVersion,acceptedAt:new Date().toISOString()};dialog.close();document.body.classList.remove('onboarding-active');init()};
 document.body.classList.add('onboarding-active');dialog.showModal();showStep(1);
}
startOnboarding();
