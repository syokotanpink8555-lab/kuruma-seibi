// 燃費記録ツール（seibi-note.com/nenpi/）。データはこの端末の localStorage だけに保存する
(function(){
  'use strict';
  var KEY='seibi-nenpi-v1';
  var $=function(id){return document.getElementById(id)};
  var esc=function(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})};
  var num=function(v){v=String(v==null?'':v).replace(/[,，\s]/g,'').replace(/[０-９．]/g,function(c){return String.fromCharCode(c.charCodeAt(0)-0xFEE0)});if(v==='')return null;var n=Number(v);return isFinite(n)?n:null};
  var c0=function(n){return Math.round(n).toLocaleString('ja-JP')};
  var c1=function(n){return (Math.round(n*10)/10).toFixed(1)};
  var c2=function(n){return (Math.round(n*100)/100).toFixed(2)};
  var todayStr=function(){var d=new Date();return d.getFullYear()+'-'+('0'+(d.getMonth()+1)).slice(-2)+'-'+('0'+d.getDate()).slice(-2)};
  var jd=function(s){var p=s.split('-');return +p[0]+'/'+(+p[1])+'/'+(+p[2])};

  // ---------- かんたん計算（記録しない） ----------
  var q=$('quick');
  function quick(){
    var km=num($('qkm').value),l=num($('ql').value),y=num($('qy').value),out=$('qout');
    if(!km||!l||km<=0||l<=0){out.innerHTML='<p class="small">走った距離と給油量を入れると、ここに燃費が出ます。</p>';return}
    var h='<div class="due"><div><span>燃費</span><b>'+c1(km/l)+' km/L</b></div>';
    if(y&&y>0)h+='<div><span>1kmあたりのガソリン代</span><b>'+c1(y/km)+' 円</b><small>1Lあたり '+c0(y/l)+' 円</small></div>';
    out.innerHTML=h+'</div>';
  }
  if(q){q.addEventListener('input',quick);quick()}

  // ---------- 記録 ----------
  var app=$('app');if(!app)return;
  var ok=true,db;
  try{db=JSON.parse(localStorage.getItem(KEY)||'null')}catch(e){db=null}
  try{localStorage.setItem(KEY+'-t','1');localStorage.removeItem(KEY+'-t')}catch(e){ok=false}
  if(!db||!db.cars||!db.cars.length)db={cars:[{id:'c1',name:'マイカー',recs:[]}],cur:'c1',n:1};
  function save(){try{localStorage.setItem(KEY,JSON.stringify(db));return true}catch(e){msg('保存できませんでした。ブラウザの設定（プライベートモードなど）を確認してください。','late');return false}}
  if(!ok)$('warn').hidden=false;
  if(navigator.storage&&navigator.storage.persist){try{navigator.storage.persist()}catch(e){}}
  function car(){for(var i=0;i<db.cars.length;i++)if(db.cars[i].id===db.cur)return db.cars[i];db.cur=db.cars[0].id;return db.cars[0]}
  function msg(t,cls){var m=$('msg');m.className='st st-'+(cls||'ok');m.innerHTML=t;m.hidden=false;clearTimeout(msg.t);msg.t=setTimeout(function(){m.hidden=true},6000)}

  // 走行距離 → 日付の順に並べて、満タンから満タンまでで燃費を出す（満タン法）
  function sorted(recs){return recs.slice().sort(function(a,b){return a.odo-b.odo||(a.date<b.date?-1:a.date>b.date?1:0)})}
  function calc(recs){
    var s=sorted(recs),last=-1,liters=0,yen=0,yenOk=true,out=[];
    for(var i=0;i<s.length;i++){
      var r=s[i],row={r:r,kml:null,dist:null};
      if(last>=0){liters+=r.l;if(r.yen==null)yenOk=false;else yen+=r.yen}
      if(r.full){
        if(last>=0&&liters>0){var d=r.odo-s[last].odo;if(d>0){row.kml=d/liters;row.dist=d;row.liters=liters;row.yen=yenOk?yen:null}}
        last=i;liters=0;yen=0;yenOk=true;
      }
      out.push(row);
    }
    return out;
  }

  function render(){
    var c=car(),rows=calc(c.recs);
    // 車の選択
    var sel=$('car');sel.innerHTML=db.cars.map(function(x){return '<option value="'+esc(x.id)+'"'+(x.id===db.cur?' selected':'')+'>'+esc(x.name)+'</option>'}).join('');
    $('delcar').hidden=db.cars.length<2;
    // まとめ
    var iv=rows.filter(function(x){return x.kml!=null});
    var sd=0,sl=0,sy=0,syd=0;iv.forEach(function(x){sd+=x.dist;sl+=x.liters;if(x.yen!=null){sy+=x.yen;syd+=x.dist}});
    var ym=todayStr().slice(0,7),mon=0,monL=0;c.recs.forEach(function(r){if(r.date.slice(0,7)===ym){if(r.yen!=null)mon+=r.yen;monL+=r.l}});
    var h='<div class="due">';
    h+='<div><span>前回の燃費</span><b>'+(iv.length?c1(iv[iv.length-1].kml)+' km/L':'—')+'</b>'+(iv.length?'<small>'+jd(iv[iv.length-1].r.date)+'の給油まで</small>':'')+'</div>';
    h+='<div><span>平均の燃費</span><b>'+(sl?c1(sd/sl)+' km/L':'—')+'</b>'+(sl?'<small>'+iv.length+'回分・'+c0(sd)+' km</small>':'')+'</div>';
    h+='<div><span>今月のガソリン代</span><b>'+c0(mon)+' 円</b><small>'+c1(monL)+' L</small></div>';
    h+='<div><span>1kmあたりのガソリン代</span><b>'+(syd?c1(sy/syd)+' 円':'—')+'</b></div>';
    h+='</div>';
    if(!c.recs.length)h+='<p class="small">まだ記録がありません。給油したら、上の欄に入れて「記録する」を押してください。燃費は<b>満タンにした給油が2回</b>たまると出ます。</p>';
    else if(!iv.length)h+='<p class="small">燃費は、<b>満タンにした給油が2回</b>たまると出ます（1回目の満タンから2回目の満タンまでに走った距離 ÷ その間に入れた量）。</p>';
    if(iv.length>=2){var a=sd/sl,lt=iv[iv.length-1].kml;if(lt<a*0.8)h+='<p class="st st-soon">前回の燃費が、平均より2割以上低くなっています。下の「燃費が急に落ちたときに見ること」を参考にしてください。</p>'}
    $('sum').innerHTML=h;
    chart(iv.slice(-20));
    // 一覧（新しい順）
    var list=rows.slice().reverse();
    $('list').innerHTML=list.length?'<table class="tbl nenpi-tbl"><thead><tr><th>日付</th><th>走行距離</th><th>給油</th><th>金額</th><th>燃費</th><th></th></tr></thead><tbody>'+list.map(function(x){var r=x.r;
      return '<tr><td>'+jd(r.date)+(r.memo?'<br><span class="small">'+esc(r.memo)+'</span>':'')+'</td><td>'+c0(r.odo)+'</td><td>'+c2(r.l)+' L'+(r.full?'':'<br><span class="small">途中</span>')+'</td><td>'+(r.yen!=null?c0(r.yen)+'円':'')+'</td><td>'+(x.kml!=null?'<b>'+c1(x.kml)+'</b>':'')+'</td><td><button type="button" class="q" data-del="'+esc(r.id)+'">削除</button></td></tr>'}).join('')+'</tbody></table>':'';
    // 月ごと
    var m={};c.recs.forEach(function(r){var k=r.date.slice(0,7);m[k]=m[k]||{y:0,l:0,n:0};if(r.yen!=null)m[k].y+=r.yen;m[k].l+=r.l;m[k].n++});
    var ks=Object.keys(m).sort().reverse().slice(0,12);
    $('month').innerHTML=ks.length?'<table class="tbl"><thead><tr><th>月</th><th>ガソリン代</th><th>給油量</th><th>回数</th></tr></thead><tbody>'+ks.map(function(k){return '<tr><td>'+(+k.slice(0,4))+'年'+(+k.slice(5))+'月</td><td>'+c0(m[k].y)+' 円</td><td>'+c1(m[k].l)+' L</td><td>'+m[k].n+'回</td></tr>'}).join('')+'</tbody></table>':'<p class="small">記録すると、月ごとのガソリン代が出ます。</p>';
    $('cnt').textContent=c.recs.length?'（'+c.recs.length+'件）':'';
  }

  function chart(iv){
    var el=$('chart');if(iv.length<2){el.innerHTML='';el.hidden=true;return}
    el.hidden=false;
    var W=640,H=200,pl=40,pr=12,pt=14,pb=26,vs=iv.map(function(x){return x.kml});
    var lo=Math.floor(Math.min.apply(null,vs)*0.9),hi=Math.ceil(Math.max.apply(null,vs)*1.1);if(hi-lo<2){hi+=1;lo=Math.max(0,lo-1)}
    var X=function(i){return pl+(W-pl-pr)*(iv.length===1?0.5:i/(iv.length-1))},Y=function(v){return pt+(H-pt-pb)*(1-(v-lo)/(hi-lo))};
    var s='<svg viewBox="0 0 '+W+' '+H+'" role="img" aria-label="燃費の推移"><g class="ax">';
    for(var k=0;k<=3;k++){var v=lo+(hi-lo)*k/3,y=Y(v);s+='<line x1="'+pl+'" x2="'+(W-pr)+'" y1="'+y+'" y2="'+y+'"/><text x="'+(pl-6)+'" y="'+(y+4)+'" text-anchor="end">'+c1(v)+'</text>'}
    s+='<text x="'+pl+'" y="'+(H-6)+'">'+jd(iv[0].r.date)+'</text><text x="'+(W-pr)+'" y="'+(H-6)+'" text-anchor="end">'+jd(iv[iv.length-1].r.date)+'</text></g>';
    s+='<polyline class="ln" points="'+iv.map(function(x,i){return X(i)+','+Y(x.kml)}).join(' ')+'"/>';
    s+=iv.map(function(x,i){return '<circle class="pt" cx="'+X(i)+'" cy="'+Y(x.kml)+'" r="4"><title>'+jd(x.r.date)+' '+c1(x.kml)+' km/L</title></circle>'}).join('');
    el.innerHTML='<p class="small" style="margin:0">燃費の推移（km/L、満タンごと・最新20回）</p>'+s+'</svg>';
  }

  // 入力欄：金額か単価のどちらかを入れれば、もう片方を出す
  function fillYen(){var l=num($('fl').value),p=num($('fp').value),y=num($('fy').value),h=$('fyhint');
    if(l&&p&&!$('fy').value)h.textContent='→ 金額 約'+c0(l*p)+'円';else if(l&&y&&!$('fp').value)h.textContent='→ 1Lあたり 約'+c1(y/l)+'円';else h.textContent=''}
  ['fl','fp','fy'].forEach(function(id){$(id).addEventListener('input',fillYen)});
  $('fd').value=todayStr();

  $('f').addEventListener('submit',function(ev){
    ev.preventDefault();
    var c=car(),d=$('fd').value,odo=num($('fo').value),l=num($('fl').value),p=num($('fp').value),y=num($('fy').value),err=[];
    if(!/^\d{4}-\d{2}-\d{2}$/.test(d))err.push('日付');
    if(odo==null||odo<0)err.push('走行距離（メーターの総走行距離）');
    if(l==null||l<=0||l>300)err.push('給油量');
    if(err.length){msg('「'+err.join('」「')+'」を確かめてください。','soon');return}
    if(y==null&&p!=null)y=Math.round(l*p);
    var prev=sorted(c.recs).filter(function(r){return r.date<=d}).pop();
    if(prev&&odo<prev.odo){msg('走行距離が、'+jd(prev.date)+'の記録（'+c0(prev.odo)+' km）より小さくなっています。数字か日付を確かめてください（総走行距離＝ODOの数字を入れます。トリップメーターではありません）。','soon');return}
    db.n=(db.n||1)+1;
    c.recs.push({id:'r'+Date.now().toString(36)+db.n,date:d,odo:odo,l:l,yen:y,full:$('ff').checked,memo:$('fm').value.trim().slice(0,60)});
    if(!save())return;
    var rows=calc(c.recs),me=rows.filter(function(x){return x.r.id===c.recs[c.recs.length-1].id})[0];
    msg('記録しました。'+(me&&me.kml!=null?'今回の燃費は <b>'+c1(me.kml)+' km/L</b> です。':($('ff').checked?'次に満タンにしたときに燃費が出ます。':'途中の給油として記録しました。次に満タンにしたとき、この分も入れて計算します。')));
    $('fo').value='';$('fl').value='';$('fy').value='';$('fm').value='';$('fyhint').textContent='';$('ff').checked=true;
    render();
  });

  // 削除は2回押し（1回目で「もう一度押すと削除」）
  $('list').addEventListener('click',function(ev){var b=ev.target.closest('[data-del]');if(!b)return;
    if(b.dataset.arm!=='1'){b.dataset.arm='1';b.textContent='もう一度押すと削除';setTimeout(function(){if(b.isConnected){b.dataset.arm='';b.textContent='削除'}},4000);return}
    var c=car();c.recs=c.recs.filter(function(r){return r.id!==b.dataset.del});save();render();msg('削除しました。')});

  // 車の追加・切り替え・名前変更・削除
  $('car').addEventListener('change',function(){db.cur=this.value;save();render()});
  $('addcar').addEventListener('click',function(){var box=$('carbox');box.hidden=!box.hidden;$('carname').value='';if(!box.hidden)$('carname').focus();$('carbox').dataset.mode='add';$('carok').textContent='追加する'});
  $('rencar').addEventListener('click',function(){var box=$('carbox');box.hidden=false;$('carname').value=car().name;$('carname').focus();box.dataset.mode='ren';$('carok').textContent='名前を変える'});
  $('carok').addEventListener('click',function(){var n=$('carname').value.trim().slice(0,20);if(!n)return;
    if($('carbox').dataset.mode==='ren'){car().name=n}else{db.n=(db.n||1)+1;var id='c'+db.n;db.cars.push({id:id,name:n,recs:[]});db.cur=id}
    $('carbox').hidden=true;save();render()});
  $('delcar').addEventListener('click',function(){var b=this,c=car();
    if(b.dataset.arm!=='1'){b.dataset.arm='1';b.textContent='「'+c.name+'」と記録'+c.recs.length+'件を削除（もう一度押す）';setTimeout(function(){b.dataset.arm='';b.textContent='この車を削除'},5000);return}
    db.cars=db.cars.filter(function(x){return x.id!==c.id});db.cur=db.cars[0].id;b.dataset.arm='';b.textContent='この車を削除';save();render();msg('削除しました。')});

  // CSV（Excel・Googleスプレッドシート・メンテ記録シートの「給油」に貼れる形）
  var HEAD=['日付','走行距離(km)','給油量(L)','金額(円)','満タン','メモ'];
  function q2(s){s=String(s==null?'':s);return /[",\n]/.test(s)?'"'+s.replace(/"/g,'""')+'"':s}
  $('csvout').addEventListener('click',function(){var c=car();if(!c.recs.length){msg('まだ記録がありません。','soon');return}
    var lines=[HEAD.join(',')].concat(sorted(c.recs).map(function(r){return [r.date.replace(/-/g,'/'),r.odo,r.l,r.yen==null?'':r.yen,r.full?'満タン':'途中',r.memo].map(q2).join(',')}));
    var blob=new Blob(['﻿'+lines.join('\r\n')+'\r\n'],{type:'text/csv'});
    var a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='燃費記録_'+c.name.replace(/[\\\/:*?"<>|]/g,'')+'_'+todayStr()+'.csv';document.body.appendChild(a);a.click();
    setTimeout(function(){URL.revokeObjectURL(a.href);a.remove()},1000);msg('CSVを書き出しました（'+c.recs.length+'件）。')});
  function parseCSV(t){var rows=[],row=[],f='',inq=false;t=t.replace(/^﻿/,'');
    for(var i=0;i<t.length;i++){var ch=t[i];
      if(inq){if(ch==='"'){if(t[i+1]==='"'){f+='"';i++}else inq=false}else f+=ch}
      else if(ch==='"')inq=true;else if(ch===','){row.push(f);f=''}else if(ch==='\n'||ch==='\r'){if(ch==='\r'&&t[i+1]==='\n')i++;row.push(f);rows.push(row);row=[];f=''}else f+=ch}
    if(f!==''||row.length){row.push(f);rows.push(row)}return rows}
  $('csvin').addEventListener('change',function(){var file=this.files[0],inp=this;if(!file)return;
    var rd=new FileReader();rd.onload=function(){var c=car(),add=0,skip=0,bad=0;
      parseCSV(String(rd.result)).forEach(function(r,i){if(!r.length||(i===0&&isNaN(num(r[1]))))return;
        var m=String(r[0]||'').trim().match(/^(\d{4})[\/\-.年](\d{1,2})[\/\-.月](\d{1,2})/);
        var odo=num(r[1]),l=num(r[2]),y=num(r[3]);
        if(!m||odo==null||!l){if(r.join('').trim())bad++;return}
        var d=m[1]+'-'+('0'+m[2]).slice(-2)+'-'+('0'+m[3]).slice(-2);
        if(c.recs.some(function(x){return x.date===d&&x.odo===odo&&x.l===l})){skip++;return}
        db.n=(db.n||1)+1;c.recs.push({id:'r'+Date.now().toString(36)+db.n,date:d,odo:odo,l:l,yen:y,full:!/途中|no|false|×/i.test(r[4]||''),memo:String(r[5]||'').slice(0,60)});add++});
      save();render();inp.value='';msg('「'+esc(c.name)+'」に'+add+'件読み込みました。'+(skip?'同じ記録'+skip+'件は飛ばしました。':'')+(bad?'読めない行が'+bad+'行ありました。':''),bad?'soon':'ok')};
    rd.readAsText(file,'utf-8')});

  // ---------- 写真から読み取る（Tesseract.js。写真は端末の外に送らない） ----------
  var TESS='https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js',workers={},busy=false;
  function loadTess(){if(window.Tesseract)return Promise.resolve();return new Promise(function(res,rej){var s=document.createElement('script');s.src=TESS;s.onload=res;s.onerror=function(){rej(new Error('load'))};document.head.appendChild(s)})}
  function getWorker(lang){if(!workers[lang])workers[lang]=loadTess().then(function(){return Tesseract.createWorker(lang)});return workers[lang]}
  // 白黒にして、明るさの幅を広げ、長い辺を1800pxにそろえる（invert で白黒反転＝液晶メーター用）
  function prep(file,invert){return new Promise(function(res,rej){var img=new Image(),u=URL.createObjectURL(file);
    img.onload=function(){var k=Math.min(1,1800/Math.max(img.width,img.height));if(Math.max(img.width,img.height)<900)k=900/Math.max(img.width,img.height);
      var cv=document.createElement('canvas');cv.width=Math.round(img.width*k);cv.height=Math.round(img.height*k);var x=cv.getContext('2d');x.drawImage(img,0,0,cv.width,cv.height);
      var d=x.getImageData(0,0,cv.width,cv.height),p=d.data,lo=255,hi=0,i,g;
      for(i=0;i<p.length;i+=4){g=0.299*p[i]+0.587*p[i+1]+0.114*p[i+2];p[i]=g;if(g<lo)lo=g;if(g>hi)hi=g}
      var sc=255/Math.max(1,hi-lo);for(i=0;i<p.length;i+=4){g=(p[i]-lo)*sc;if(invert)g=255-g;p[i]=p[i+1]=p[i+2]=g}
      x.putImageData(d,0,0);URL.revokeObjectURL(u);res(cv)};
    img.onerror=function(){URL.revokeObjectURL(u);rej(new Error('img'))};img.src=u})}
  function z2h(t){return t.replace(/[０-９．，：／]/g,function(c){return String.fromCharCode(c.charCodeAt(0)-0xFEE0)}).replace(/[ｌℓＬ]/g,'L').replace(/[￥]/g,'¥')}
  function pickOdo(text){var c=car(),prev=0;c.recs.forEach(function(r){if(r.odo>prev)prev=r.odo});
    var t=z2h(text).replace(/[Oo]/g,function(ch,i,s){return /\d/.test(s[i-1]||'')||/\d/.test(s[i+1]||'')?'0':ch});
    var ns=(t.match(/\d[\d ,.]{2,9}\d/g)||[]).map(function(s){return s.replace(/[ ,]/g,'')}).filter(function(s){return /^\d{3,7}$/.test(s)}).map(Number);
    var odo=t.match(/ODO[^\d]{0,6}([\d ,]{3,9}\d)/i);if(odo){var v=Number(odo[1].replace(/[ ,]/g,''));if(v>=prev)return v}
    var ok=ns.filter(function(n){return prev?n>=prev&&n<=prev+5000:n>=1000});
    if(!ok.length)return null;return Math.max.apply(null,ok)}
  function pickReceipt(text){var lines=z2h(text).split(/\n/).map(function(s){return s.replace(/\s+/g,'')}),r={};
    var dm=z2h(text).replace(/\s+/g,'').match(/(20\d{2})[\/年.\-](\d{1,2})[\/月.\-](\d{1,2})/);
    if(dm&&+dm[2]>=1&&+dm[2]<=12&&+dm[3]>=1&&+dm[3]<=31)r.date=dm[1]+'-'+('0'+dm[2]).slice(-2)+'-'+('0'+dm[3]).slice(-2);
    lines.forEach(function(s){var m;
      if(r.l==null&&/(数量|給油量|油量|ﾘｯﾄﾙ|リットル)/.test(s)&&(m=s.match(/(\d{1,3}\.\d{1,3})/))&&+m[1]>0.5&&+m[1]<200)r.l=+m[1];
      if(r.p==null&&/(単価|@)/.test(s)&&(m=s.match(/(?:単価|@)[^\d]{0,4}(\d{2,3}(?:\.\d{1,2})?)/))&&+m[1]>=80&&+m[1]<=400)r.p=+m[1];
      if(r.y==null&&/(合計|お買上|お買い上げ|現計|ご請求|金額)/.test(s)&&!/(預|釣|税対象|消費税)/.test(s)&&(m=s.match(/(\d{1,3}(?:,\d{3})+|\d{3,6})(?!\.\d)/)))r.y=+m[1].replace(/,/g,'')});
    if(r.l==null){lines.some(function(s){var m=s.match(/(\d{1,3}\.\d{1,3})L/);if(m&&+m[1]>0.5&&+m[1]<200){r.l=+m[1];return true}})}
    if(r.y!=null&&(r.y<100||r.y>60000))delete r.y;
    return r}
  function mark(id,v){var e=$(id);e.value=v;e.classList.add('ocrfill');e.dispatchEvent(new Event('input',{bubbles:true}))}
  ['fd','fo','fl','fy','fp'].forEach(function(id){$(id).addEventListener('input',function(ev){if(ev.isTrusted)this.classList.remove('ocrfill')})});
  function ocr(kind,file){if(busy||!file)return;busy=true;var om=$('ocrmsg');
    om.className='st st-ok';om.hidden=false;om.innerHTML='読み取っています…（はじめての読み取りは、読み取りの部品（数MB）を読み込むので少し時間がかかります）';
    var lang=kind==='odo'?'eng':'jpn';
    getWorker(lang).then(function(w){
      var run=function(inv){return prep(file,inv).then(function(cv){return w.recognize(cv)}).then(function(r){return r.data.text})};
      if(kind==='odo')return run(false).then(function(t){var v=pickOdo(t);return v!=null?v:run(true).then(pickOdo)}).then(function(v){
        if(v==null){om.className='st st-soon';om.innerHTML='メーターの数字を読み取れませんでした。手で入れてください。<br><span class="small">総走行距離（ODO）の数字が画面いっぱいに写るように、反射が入らない角度で撮ると読みやすくなります。</span>';return}
        mark('fo',v);om.innerHTML='走行距離を <b>'+c0(v)+' km</b> と読み取りました。<b>写真と合っているか確かめてから</b>「記録する」を押してください（トリップメーターの数字を読んでいることもあります）。'});
      return run(false).then(function(t){var r=pickReceipt(t),got=[];
        if(r.l!=null){mark('fl',r.l);got.push('給油量 '+r.l+' L')}
        if(r.y!=null){mark('fy',r.y);got.push('金額 '+c0(r.y)+' 円')}
        if(r.p!=null){mark('fp',r.p);got.push('単価 '+r.p+' 円')}
        if(r.date){mark('fd',r.date);got.push('日付 '+jd(r.date))}
        if(!got.length){om.className='st st-soon';om.innerHTML='レシートの数字を読み取れませんでした。手で入れてください。<br><span class="small">レシートを平らにして、明るい場所で、給油量と合計の欄が大きく写るように撮ると読みやすくなります。</span>';return}
        var warn='';if(r.l!=null&&r.p!=null&&r.y!=null&&Math.abs(r.l*r.p-r.y)>r.y*0.06)warn='<br>給油量×単価と金額が合いません。どれかの読み間違いかもしれません（値引きがあるときも合いません）。';
        om.className='st st-'+(warn?'soon':'ok');om.innerHTML='読み取りました：'+got.join('・')+'。<b>レシートと合っているか確かめてから</b>「記録する」を押してください。'+warn});
    }).catch(function(){om.className='st st-soon';om.innerHTML='読み取りの部品を読み込めませんでした。ネットにつながっているか確かめてください。手で入れることもできます。'})
    .then(function(){busy=false})}
  // メーターは AI（Cloudflare Workers AI）で読む。写真は長い辺1024pxのJPEGにして送る（640pxだと読み間違いが出た）
  function jpeg1024(file){return new Promise(function(res,rej){var img=new Image(),u=URL.createObjectURL(file);
    img.onload=function(){var k=Math.min(1,1024/Math.max(img.width,img.height)),cv=document.createElement('canvas');cv.width=Math.round(img.width*k);cv.height=Math.round(img.height*k);
      cv.getContext('2d').drawImage(img,0,0,cv.width,cv.height);URL.revokeObjectURL(u);cv.toBlob(function(b){b?res(b):rej(new Error('blob'))},'image/jpeg',0.85)};
    img.onerror=function(){URL.revokeObjectURL(u);rej(new Error('img'))};img.src=u})}
  function odoAI(file){var url=app.dataset.ocr,om=$('ocrmsg');if(busy||!file||!url)return;busy=true;
    om.className='st st-ok';om.hidden=false;om.innerHTML='メーターの写真を読み取っています…（数秒かかります）';
    jpeg1024(file).then(function(b){return fetch(url,{method:'POST',headers:{'Content-Type':'image/jpeg'},body:b})})
    .then(function(r){return r.json().then(function(j){return{st:r.status,j:j}})})
    .then(function(x){var v=x.j&&x.j.odo,c=car(),prev=0;c.recs.forEach(function(r){if(r.odo>prev)prev=r.odo});
      if(x.st===503){om.className='st st-soon';om.innerHTML='きょうの読み取りの回数がいっぱいになりました（無料の範囲で動かしているため）。手で入れてください。明日また使えます。';return}
      if(x.st!==200||v==null){om.className='st st-soon';om.innerHTML='メーターの数字を読み取れませんでした。手で入れてください。<br><span class="small">総走行距離（ODO）の数字がはっきり写るように、反射が入らない角度で撮ると読みやすくなります。</span>';return}
      mark('fo',v);var w=prev&&(v<prev||v>prev+5000)?'<br>前の記録（'+c0(prev)+' km）から見ると、ありえない数字かもしれません。':'';
      om.className='st st-'+(w?'soon':'ok');om.innerHTML='走行距離を <b>'+c0(v)+' km</b> と読み取りました。<b>メーターと合っているか確かめてから</b>「記録する」を押してください。'+w})
    .catch(function(){om.className='st st-soon';om.innerHTML='読み取りに失敗しました。ネットにつながっているか確かめてください。手で入れることもできます。'})
    .then(function(){busy=false})}
  if($('ocrodo'))$('ocrodo').addEventListener('change',function(){odoAI(this.files[0]);this.value=''});
  // レシートも AI で読む（12/26 合成4枚で AI は給油量4/4・金額3/4、Tesseract は3/4・2/4）。回数切れ・通信エラーのときは端末の Tesseract に切り替える
  function recAI(file){var url=app.dataset.ocr,om=$('ocrmsg');if(busy||!file)return;if(!url)return ocr('rec',file);busy=true;
    om.className='st st-ok';om.hidden=false;om.innerHTML='レシートの写真を読み取っています…（数秒かかります）';
    jpeg1024(file).then(function(b){return fetch(url+'receipt',{method:'POST',headers:{'Content-Type':'image/jpeg'},body:b})})
    .then(function(r){if(r.status!==200)throw new Error('st'+r.status);return r.json()})
    .then(function(j){busy=false;var got=[],skip=[],l=j.liters,y=j.yen,p=j.unit,d=j.date;
      if(!(l>=0.5&&l<=200))l=null;
      if(y!=null&&!(l&&y>=100&&y<=60000&&y/l>=100&&y/l<=300)){y=null;skip.push('金額')}
      if(p!=null&&!(p>=100&&p<=300&&(!l||!y||Math.abs(l*p-y)<=y*0.06))){p=null}
      if(d){var t=new Date(d+'T00:00:00'),now=new Date(),age=(now-t)/864e5;if(!(age>=-1&&age<=60))d=null}
      if(l!=null){mark('fl',l);got.push('給油量 '+l+' L')}
      if(y!=null){mark('fy',y);got.push('金額 '+c0(y)+' 円')}
      if(p!=null){mark('fp',p);got.push('単価 '+p+' 円')}
      if(d){mark('fd',d);got.push('日付 '+jd(d))}
      if(!got.length){om.className='st st-soon';om.innerHTML='レシートの数字を読み取れませんでした。手で入れてください。<br><span class="small">レシートを平らにして、明るい場所で、給油量と金額の欄が大きく写るように撮ると読みやすくなります。</span>';return}
      var note=skip.length?'<br>金額はうまく読み取れなかったので入れていません（オイル交換や洗車が一緒のレシートは、燃料の金額だけを手で入れてください）。':'';
      om.className='st st-'+(note?'soon':'ok');om.innerHTML='読み取りました：'+got.join('・')+'。<b>レシートと合っているか確かめてから</b>「記録する」を押してください。'+note})
    .catch(function(){busy=false;ocr('rec',file)})}
  $('ocrrec').addEventListener('change',function(){recAI(this.files[0]);this.value=''});

  render();
  if('serviceWorker' in navigator&&location.protocol==='https:'){navigator.serviceWorker.register('sw.js').catch(function(){})}
})();
