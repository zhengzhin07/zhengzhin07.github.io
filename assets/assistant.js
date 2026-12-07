(()=>{'use strict';
const doc=document,$=(s,r=doc)=>r.querySelector(s);
const cfg=Object.assign({enabled:true,name:'Trợ lý Zhengzhin',endpoint:'',telegram:'https://t.me/zhengzhin',welcome:'Xin chào! Mình là trợ lý AI của Zhengzhin. Mình hướng dẫn cài IPA, giải thích chứng chỉ, hỗ trợ khi gặp lỗi và tìm ứng dụng trong thư viện.',suggestions:['Cài IPA lên iPhone thế nào?','Chứng chỉ là gì?','Ứng dụng mở lên rồi thoát','Có ứng dụng nào mới?'],maxHistory:10,maxLength:1000,cooldownMs:2000},(window.ZZ_SITE||{}).ai||{});
if(!cfg.enabled)return;
const esc=escapeText,N=normalize,KEY='zz-ai-chat-v1';
const list=Array.isArray(apps)?apps:[];
let hist=safeStorage.get(KEY,[]);if(!Array.isArray(hist))hist=[];
hist=hist.filter(m=>m&&(m.role==='user'||m.role==='assistant')&&typeof m.text==='string').slice(-20);
let busy=false,last=0;

/* ---------- UI ---------- */
const fab=doc.createElement('button');fab.id='zz-ai-fab';fab.type='button';fab.className='header-button';fab.setAttribute('aria-label','Hỏi trợ lý Zhengzhin');fab.setAttribute('aria-controls','zz-ai-panel');fab.setAttribute('aria-haspopup','dialog');fab.setAttribute('aria-expanded','false');
fab.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3l1.8 4.7L18.5 9.5l-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8z"/><path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z"/></svg><span>Hỏi AI</span>';
const panel=doc.createElement('section');panel.id='zz-ai-panel';panel.hidden=true;panel.setAttribute('role','dialog');panel.setAttribute('aria-label',cfg.name);
panel.innerHTML=`<div class="zzai-head"><b>${esc(cfg.name)}<small>Cài IPA và tìm ứng dụng</small></b><button type="button" id="zz-ai-clear" aria-label="Xóa cuộc trò chuyện" title="Xóa cuộc trò chuyện">↺</button><button type="button" id="zz-ai-close" aria-label="Đóng">✕</button></div><div id="zz-ai-log" role="log" aria-live="polite"></div><div class="zzai-chips" id="zz-ai-chips"></div><form class="zzai-form" id="zz-ai-form"><textarea id="zz-ai-input" rows="1" maxlength="${cfg.maxLength}" placeholder="Hỏi mình bất cứ điều gì…" aria-label="Câu hỏi của bạn"></textarea><button type="submit" id="zz-ai-send">Gửi</button></form><div class="zzai-note">Trợ lý AI có thể nhầm, hãy kiểm tra lại thông tin quan trọng. Không gửi mật khẩu Apple ID hay mã xác thực.</div>`;
const menuToggle=$('#menu-toggle');menuToggle.before(fab);menuToggle.closest('.masthead').append(panel);
const log=$('#zz-ai-log'),input=$('#zz-ai-input'),sendBtn=$('#zz-ai-send'),chips=$('#zz-ai-chips');

/* ---------- Định dạng tin nhắn (an toàn: escape trước, chỉ cho phép vài thẻ) ---------- */
function inline(s){let h=esc(s).replace(/\*\*(.+?)\*\*/g,'<strong>$1</strong>').replace(/`([^`]+)`/g,'<code>$1</code>');
 return h.replace(/https?:\/\/[^\s<]+/g,u=>{const c=u.replace(/(?:[.,;:!?)]|&quot;|&#39;)+$/,''),tail=u.slice(c.length),raw=c.replace(/&amp;/g,'&'),href=safeUrl(raw);return href?`<a href="${esc(href)}" target="_blank" rel="noopener noreferrer">${esc(raw)}</a>${tail}`:u});}
function fmt(t){let out='',ul=false;for(const line of String(t).split('\n')){const m=line.match(/^\s*(?:[-•*]|\d+[.)])\s+(.*)$/);
 if(m){if(!ul){out+='<ul>';ul=true}out+=`<li>${inline(m[1])}</li>`}else{if(ul){out+='</ul>';ul=false}if(line.trim())out+=`<p>${inline(line)}</p>`}}
 return out+(ul?'</ul>':'');}
function add(role,text,opts={}){const el=doc.createElement('div');el.className='zzai-m '+(role==='user'?'me':'bot');el.innerHTML=role==='user'?`<p>${esc(text)}</p>`:fmt(text);
 const cards=(opts.cards||[]).slice(0,3);if(cards.length){const box=doc.createElement('div');box.className='zzai-cards';
  for(const a of cards){const b=doc.createElement('button');b.type='button';b.className='zzai-card';const src=safeUrl(a.icon)||(String(a.icon||'').startsWith('data:image/')?a.icon:'');
   b.innerHTML=`${src?`<img src="${esc(src)}" alt="" width="36" height="36">`:''}<span><b>${esc(a.name)}</b>${esc(ver(a))} · Xem chi tiết &amp; tải</span>`;
   b.addEventListener('click',()=>{if(typeof openApp==='function')openApp(a)});box.append(b)}el.append(box)}
 if(opts.handoff){const a=doc.createElement('a');a.className='zzai-card';a.href=safeUrl(cfg.telegram);a.target='_blank';a.rel='noopener noreferrer';a.innerHTML='<span><b>Nhắn Zhengzhin trên Telegram</b>Gửi tên ứng dụng, bản iOS và ảnh lỗi</span>';el.append(a)}
 log.append(el);log.scrollTop=log.scrollHeight;return el;}
function save(){safeStorage.set(KEY,hist.slice(-20))}
function typing(){const e=doc.createElement('div');e.className='zzai-m bot';e.innerHTML='<span class="zzai-typing" aria-label="Đang trả lời"><i></i><i></i><i></i></span>';log.append(e);log.scrollTop=log.scrollHeight;return e}

/* ---------- Trả lời nhanh tại chỗ (dùng khi chưa có endpoint AI hoặc AI lỗi) ---------- */
const STOP=new Set('ung dung app ipa tai cai dat ve cho iphone nao khong the nhu lam sao co la moi hay cua minh toi ban xin chao link cac nhung mot tim muon can hoi giup duoc roi bi loi game tool'.split(' '));
function steps(key){const g=typeof guides!=='undefined'&&guides[key];if(!g)return '';const d=doc.createElement('div');d.innerHTML=g.body;
 const intro=d.querySelector('p')?.textContent.trim();const li=[...d.querySelectorAll('li')].map(x=>'- '+x.textContent.replace(/\s+/g,' ').trim());return `**${g.title}**\n${intro&&!g.body.startsWith('<ol')?intro+'\n':''}${li.join('\n')}`}
const ver=a=>/\d/.test(a.version||'')?'v'+a.version:'IPA';
function byName(nq){const w=new Set(nq.split(/[^a-z0-9]+/));return list.filter(a=>nq.includes(N(a.name))||N(a.name).split(/[^a-z0-9]+/).some(x=>x.length>=4&&w.has(x)))}
function byTokens(nq){const t=nq.split(/[^a-z0-9]+/).filter(x=>x.length>=3&&!STOP.has(x));if(!t.length)return[];return list.filter(a=>{const h=N(a.name+' '+(a.description||''));return t.some(x=>h.includes(x))})}
function local(q){const nq=N(q),r={text:'',cards:[],handoff:false},named=byName(nq),P=[];
 const has=re=>re.test(nq);
 if(has(/^(hi|hello|hey|alo|chao|xin chao)\b/)&&nq.split(' ').length<=4)return{text:cfg.welcome,cards:[],handoff:false};
 if(has(/cam on|thanks|thank/))return{text:'Không có gì! Cần gì thêm cứ hỏi mình nhé.',cards:[],handoff:false};
 if(has(/(link|tai).*(loi|hong|die|chet)|(khong|ko|k) (tai|vao|mo) duoc/)){P.push('Nếu link tải lỗi: thử mở lại bằng trình duyệt khác hoặc đổi mạng (Wi‑Fi/4G), rồi báo Zhengzhin để cập nhật link.');r.handoff=true}
 if(has(/chung chi|certificate|het han|thu hoi|revoke/))P.push(steps('certificate'));
 else if(has(/mo len|thoat|crash|vang ra|treo|khong cai duoc|loi cai/)){P.push(steps('help'));r.handoff=true}
 else if(has(/\bcai\b|install|sideload|\bky\b|\bsign\b|tin cay/))P.push(steps('install'));
 if(has(/telegram|lien he|admin|ho tro|nhan tin/)){P.push('Bạn có thể nhắn trực tiếp Zhengzhin trên Telegram để được hỗ trợ đúng trường hợp.');r.handoff=true}
 if(named.length){r.cards=named;P.push(named.map(a=>`**${a.name}** — ${ver(a)}. ${a.description||''}`).join('\n'))}
 if(!P.length){let pick=[];
  if(has(/game|tro choi/))pick=list.filter(a=>a.group==='game');else if(has(/cong cu|tool/))pick=list.filter(a=>a.group==='tool');
  else if(has(/ung dung|app|danh sach|co gi|moi nhat|kho/))pick=[...list].sort((a,b)=>(Date.parse(b.date)||0)-(Date.parse(a.date)||0));
  else pick=byTokens(nq);
  const cat=has(/game|tro choi/)?'game':has(/cong cu|tool/)?'công cụ':'';
  if(!pick.length&&cat){P.push(`Hiện kho chưa có ${cat} nào. Theo dõi Telegram để biết khi có bản mới.`);r.handoff=true}
  else if(pick.length){r.cards=pick.slice(0,3);P.push(`Mình tìm thấy ${pick.length} ứng dụng phù hợp${pick.length>3?', đây là 3 cái nổi bật':''}. Bấm vào thẻ để xem chi tiết và tải.`)}
  else{P.push('Câu này cần AI để trả lời, nhưng AI chưa được kết nối hoặc đang bận. Hiện mình chỉ giúp được về ứng dụng, cách cài IPA, chứng chỉ và lỗi thường gặp, hoặc bạn nhắn thẳng Zhengzhin nhé.');r.handoff=true}}
 r.text=P.join('\n\n');return r}

/* ---------- AI thật qua endpoint (Cloudflare Worker, API key nằm ở server) ---------- */
function plain(k){const g=typeof guides!=='undefined'&&guides[k];if(!g)return '';const d=doc.createElement('div');d.innerHTML=g.body;return g.title+': '+d.textContent.replace(/\s+/g,' ').trim()}
function context(){const a=list.slice(0,40).map(x=>`- ${x.name} | ${x.category||''} | v${x.version||''} | ${(x.description||'').slice(0,160)}`).join('\n');
 return `ỨNG DỤNG TRONG KHO:\n${a}\n\nHƯỚNG DẪN CÓ SẴN:\n${['install','certificate','help'].map(plain).join('\n')}\n\nTelegram hỗ trợ: ${cfg.telegram}`.slice(0,6000)}
async function remote(){const ac=new AbortController(),to=setTimeout(()=>ac.abort(),25000);
 try{const r=await fetch(cfg.endpoint,{method:'POST',headers:{'Content-Type':'application/json'},signal:ac.signal,body:JSON.stringify({messages:hist.slice(-cfg.maxHistory).map(m=>({role:m.role,content:m.text})),context:context()})});
  if(!r.ok)throw new Error('HTTP '+r.status);const j=await r.json(),text=String(j.reply||'').trim();if(!text)throw new Error('empty');
  const nr=N(text);return{text,cards:list.filter(a=>nr.includes(N(a.name))).slice(0,2),handoff:/telegram/.test(nr)}}
 finally{clearTimeout(to)}}

/* ---------- Gửi tin ---------- */
async function send(raw){const q=String(raw||'').trim().slice(0,cfg.maxLength);if(!q||busy)return;
 const wait=cfg.cooldownMs-(Date.now()-last);if(wait>0){toast('Bạn gửi hơi nhanh, đợi một chút nhé');return}
 busy=true;last=Date.now();sendBtn.disabled=true;chips.hidden=true;input.value='';resize();
 const message=add('user',q);hist.push({role:'user',text:q});const t=typing();let res;
 if(cfg.endpoint&&safeUrl(cfg.endpoint)){try{res=await remote()}catch{res=local(q);res.text+='\n\n(AI đang bận nên mình trả lời nhanh từ dữ liệu có sẵn.)'}}
 else{await new Promise(r=>setTimeout(r,350));res=local(q)}
 t.remove();if(log.contains(message)){add('assistant',res.text,res);hist.push({role:'assistant',text:res.text});save();}
 busy=false;sendBtn.disabled=false;if(!panel.hidden&&log.contains(message))input.focus({preventScroll:true})}

function resize(){input.style.height='auto';input.style.height=Math.min(input.scrollHeight,96)+'px'}
function showChips(){chips.innerHTML='';for(const s of cfg.suggestions.slice(0,4)){const b=doc.createElement('button');b.type='button';b.textContent=s;b.addEventListener('click',()=>send(s));chips.append(b)}chips.hidden=false}
function restore(){log.replaceChildren();add('assistant',cfg.welcome);for(const m of hist)add(m.role,m.text);hist.length?chips.hidden=true:showChips()}
function open(){setPopover(musicButton,musicMenu,false);setPopover(menuButton,menuPanel,false);panel.hidden=false;fab.setAttribute('aria-expanded','true');if(!log.children.length)restore();input.focus({preventScroll:true});log.scrollTop=log.scrollHeight}
function close(){panel.hidden=true;fab.setAttribute('aria-expanded','false');fab.focus({preventScroll:true})}
fab.addEventListener('click',()=>panel.hidden?open():close());
[musicButton,menuButton].forEach(button=>button.addEventListener('click',()=>{if(!panel.hidden){panel.hidden=true;fab.setAttribute('aria-expanded','false')}}));
$('#zz-ai-close').addEventListener('click',close);
$('#zz-ai-clear').addEventListener('click',()=>{hist=[];save();restore()});
$('#zz-ai-form').addEventListener('submit',e=>{e.preventDefault();send(input.value)});
input.addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();send(input.value)}});
input.addEventListener('input',resize);
panel.addEventListener('keydown',e=>{if(e.key==='Escape'){e.stopPropagation();close()}});
})();
