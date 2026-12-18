/* apple-v6: Liquid Glass nằm trong Tùy chọn giao diện (không nút nổi).
   Máy yếu mặc định Nhẹ; lựa chọn lưu localStorage. */
(function(){
  var weak=(navigator.connection&&navigator.connection.saveData)||(navigator.hardwareConcurrency||8)<=4||(navigator.deviceMemory||8)<=2;
  var mode='full',blur=20;
  try{mode=localStorage.getItem('zz-glass')||(weak?'lite':'full');blur=Math.max(12,+localStorage.getItem('zz-blur')||20);}catch(e){mode=weak?'lite':'full';}
  function apply(){
    document.documentElement.dataset.glass=mode;
    document.documentElement.style.setProperty('--zz-blur',(mode==='lite'?Math.min(blur,8):blur)+'px');
    try{localStorage.setItem('zz-glass',mode);localStorage.setItem('zz-blur',blur);}catch(e){}
    document.querySelectorAll('.zz-glass-opts button').forEach(function(b){b.setAttribute('aria-pressed',b.dataset.mode===mode?'true':'false');});
    var r=document.getElementById('zz-blur-range'),v=document.getElementById('zz-blur-val');
    if(r)r.value=blur; if(v)v.textContent=blur+'px';
  }
  apply();
  function section(){
    var s=document.createElement('section');s.className='zz-glass-settings';
    s.innerHTML='<h3>Liquid Glass</h3><p>Chọn mức hiệu ứng kính cho thanh điều hướng. Thiết lập được lưu cho lần truy cập tiếp theo. Thiết bị yếu tự động chuyển sang chế độ nhẹ.</p>'+
      '<div class="zz-glass-opts" role="group" aria-label="Mức Liquid Glass">'+
      '<button type="button" data-mode="off">Tắt kính</button>'+
      '<button type="button" data-mode="lite">Nhẹ</button>'+
      '<button type="button" data-mode="full">Liquid Glass</button></div>'+
      '<label for="zz-blur-range"><span>Độ mờ</span><span id="zz-blur-val">20px</span></label>'+
      '<input id="zz-blur-range" type="range" min="0" max="30" step="1" value="20" aria-label="Độ mờ">'+
      '<div class="zz-glass-scale"><span>Trong suốt</span><span>Mờ đục</span></div>';
    s.querySelectorAll('.zz-glass-opts button').forEach(function(b){
      b.addEventListener('click',function(){mode=b.dataset.mode;if(mode==='full'&&blur<12)blur=20;apply();});
    });
    s.querySelector('#zz-blur-range').addEventListener('input',function(e){
      blur=Math.max(0,+e.target.value);if(mode==='full'&&blur<12)blur=12;if(mode==='off')mode='full';apply();
    });
    return s;
  }
  function inject(){
    var dlg=document.getElementById('display-preferences');
    if(dlg){
      if(!dlg.querySelector('.zz-glass-settings')){dlg.appendChild(section());apply();}
      return true;
    }
    return false;
  }
  function fallback(){
    if(document.getElementById('display-preferences')||document.querySelector('[data-preferences]'))return;
    var host=document.querySelector('.header-tools')||document.querySelector('.public-catalog-header')||document.querySelector('.masthead');
    if(!host||document.querySelector('.zz-settings-btn'))return;
    var btn=document.createElement('button');btn.type='button';
    btn.className='header-button zz-settings-btn';btn.setAttribute('aria-label','Tùy chọn giao diện');
    btn.setAttribute('aria-haspopup','dialog');
    btn.innerHTML='<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 7h16M4 17h16"/><circle cx="8" cy="7" r="2"/><circle cx="16" cy="17" r="2"/></svg>';
    var dlg=document.createElement('dialog');
    dlg.id='display-preferences';dlg.className='tool-dialog preferences-dialog';
    dlg.setAttribute('aria-labelledby','preferences-title');
    dlg.innerHTML='<div class="dialog-top"><h2 id="preferences-title">Tùy chọn giao diện</h2><form method="dialog"><button class="icon-button" aria-label="Đóng tùy chọn">×</button></form></div>';
    dlg.appendChild(section());
    document.body.appendChild(dlg);
    btn.addEventListener('click',function(){apply();if(dlg.showModal)dlg.showModal();});
    host.appendChild(btn);
    apply();
  }
  function build(){var mp=document.getElementById('menu-panel');if(mp&&mp.parentNode!==document.body)document.body.appendChild(mp);
    if(inject())return;
    var tries=0;
    var iv=setInterval(function(){
      if(inject()||++tries>20){clearInterval(iv);if(tries>20)fallback();}
    },150);
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',build);else build();
})();
