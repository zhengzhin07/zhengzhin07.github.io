
/* apple-v3: Liquid Glass tùy chọn (Tắt/Nhẹ/Liquid Glass + thanh kéo mờ), lưu lựa chọn.
   Máy yếu mặc định Nhẹ; chỉ transform/opacity, không thêm blur lên thẻ. */
(function(){
  var weak=(navigator.connection&&navigator.connection.saveData)||(navigator.hardwareConcurrency||8)<=4||(navigator.deviceMemory||8)<=2;
  var mode='full',blur=20;
  try{mode=localStorage.getItem('zz-glass')||(weak?'lite':'full');blur=+localStorage.getItem('zz-blur')||20;}catch(e){mode=weak?'lite':'full';}
  function apply(){
    document.documentElement.dataset.glass=mode;
    document.documentElement.style.setProperty('--zz-blur',(mode==='lite'?Math.min(blur,8):blur)+'px');
    try{localStorage.setItem('zz-glass',mode);localStorage.setItem('zz-blur',blur);}catch(e){}
    document.querySelectorAll('.zz-glass-opts button').forEach(function(b){b.setAttribute('aria-pressed',b.dataset.mode===mode?'true':'false');});
    var r=document.getElementById('zz-blur-range'),v=document.getElementById('zz-blur-val');
    if(r)r.value=blur; if(v)v.textContent=blur+'px';
  }
  apply();
  function build(){
    if(document.querySelector('.zz-glass-fab'))return;
    var fab=document.createElement('button');fab.type='button';fab.className='zz-glass-fab';
    fab.textContent='Liquid Glass';fab.setAttribute('aria-haspopup','dialog');fab.setAttribute('aria-expanded','false');
    var panel=document.createElement('section');panel.className='zz-glass-panel';panel.setAttribute('role','dialog');
    panel.setAttribute('aria-label','Liquid Glass');
    panel.innerHTML='<h2>Liquid Glass</h2><p>Chọn mức hiệu ứng phù hợp. Thiết lập được lưu cho lần truy cập tiếp theo. Thiết bị yếu tự động chuyển sang chế độ nhẹ.</p>'+
      '<div class="zz-glass-opts">'+
      '<button type="button" data-mode="off">Tắt kính</button>'+
      '<button type="button" data-mode="lite">Nhẹ</button>'+
      '<button type="button" data-mode="full">Liquid Glass</button></div>'+
      '<label for="zz-blur-range"><span>Độ mờ</span><span id="zz-blur-val">20px</span></label>'+
      '<input id="zz-blur-range" type="range" min="0" max="30" step="1" value="20" aria-label="Độ mờ">'+
      '<div class="zz-glass-scale"><span>Trong suốt</span><span>Mờ đục</span></div>';
    document.body.appendChild(panel);document.body.appendChild(fab);
    fab.addEventListener('click',function(){
      var open=panel.classList.toggle('zz-open');fab.setAttribute('aria-expanded',open?'true':'false');
    });
    panel.querySelectorAll('.zz-glass-opts button').forEach(function(b){
      b.addEventListener('click',function(){mode=b.dataset.mode;if(mode==='full'&&blur<12)blur=20;apply();});
    });
    panel.querySelector('#zz-blur-range').addEventListener('input',function(e){
      blur=+e.target.value;if(mode==='off')mode='full';apply();
    });
    apply();
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',build);else build();
})();
