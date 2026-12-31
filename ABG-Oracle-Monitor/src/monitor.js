var shell=null, fs=null, active=null, sample=null,lastOK=0, health='Set endpoint', nextPoll=0;
var chosen='0', themeIndex=0, themeDeadline=0, palette=themes[0], config={url:'',token:'',theme:'0'};
function el(id){return document.getElementById(id);}
function now(){return new Date().getTime();}
function ensureObjects(){if(!shell)shell=new ActiveXObject('WScript.Shell');if(!fs)fs=new ActiveXObject('Scripting.FileSystemObject');}
function prefsPath(){return fs.BuildPath(shell.ExpandEnvironmentStrings('%LOCALAPPDATA%'),'ABGOracleMonitor.https.json');}
function validUrl(s){return /^https:\/\/[a-z0-9][a-z0-9.-]*(?::[0-9]{1,5})?\/[a-z0-9_./-]+$/i.test(s)&&s.indexOf('..')===-1;}
function validToken(s){return /^[a-f0-9]{64}$/.test(s);}
function validTheme(s){return s==='random'||/^(?:[0-9]|1[0-4])$/.test(s);}
function loadPrefs(){
 try{ensureObjects();if(fs.FileExists(prefsPath())){var f=fs.OpenTextFile(prefsPath(),1,false),v;try{v=JSON.parse(f.ReadAll());}finally{f.Close();}if(validUrl(v.url)&&validToken(v.token)&&validTheme(v.theme))return v;}}
 catch(e){}return {url:'',token:'',theme:'0'};
}
function saveConfig(v){ensureObjects();var f=fs.CreateTextFile(prefsPath(),true);try{f.Write(JSON.stringify(v));}finally{f.Close();}}
function applyTheme(){
 palette=themes[themeIndex]||themes[0];document.body.style.backgroundColor=palette[0];document.body.style.color=palette[1];
 el('settingsIcon').src='settings-'+themeIndex+'.png';el('refreshIcon').src='refresh-'+themeIndex+'.png';
 el('status').style.borderColor=palette[3];el('themeInfo').style.color=palette[2];el('prefNote').style.color=palette[2];
 for(var i=0;i<3;i++)el('track'+i).style.backgroundColor=palette[3];
 render();
}
function chooseTheme(s){chosen=s;if(s==='random'){themeIndex=(themeIndex+1+Math.floor(Math.random()*(themes.length-1)))%themes.length;themeDeadline=now()+600000;}else{themeIndex=Number(s);themeDeadline=0;}applyTheme();}
function showPrefs(){document.body.style.height='215px';el('url').value=config.url;el('token').value=config.token;el('theme').value=chosen;el('prefNote').innerText='HTTPS only';el('data').style.display='none';el('prefs').style.display='block';}
function hidePrefs(){el('prefs').style.display='none';el('data').style.display='block';el('token').value='';document.body.style.height='123px';}
function savePrefs(){
 var v={url:el('url').value.replace(/^\s+|\s+$/g,''),token:el('token').value.replace(/^\s+|\s+$/g,''),theme:el('theme').value};
 if(!validUrl(v.url)||!validToken(v.token)||!validTheme(v.theme)){el('prefNote').innerText='Check URL / 64 hex token';return;}
 try{saveConfig(v);}catch(e){el('prefNote').innerText='Save failed';return;}
 var changed=v.url!==config.url||v.token!==config.token;
 if(changed){cancel();sample=null;lastOK=0;health='Connecting...';for(var i=0;i<3;i++)el('bar'+i).style.width='0';el('cpu').innerText=el('ram').innerText=el('disk').innerText='--';nextPoll=0;}
 config=v;chooseTheme(v.theme);hidePrefs();if(changed)refresh();
}
function cancel(){if(active){var r=active.r;active=null;try{r.Abort();}catch(e){}}}
function refresh(){
 if(active||now()<nextPoll)return;
 if(!validUrl(config.url)||!validToken(config.token)){health='Set endpoint';render();return;}
 nextPoll=now()+10000;
 try{var r=openTransport(config.url,config.token);active={r:r,start:now()};if(!sample)health='Connecting...';}
 catch(e){health='HTTPS error';render();}
}
function manualRefresh(){if(active)return; if(health!=='Rate limited')nextPoll=0;refresh();}
function decode(s){
 try {var a=JSON.parse(s),n=[a.cpu,a.ram_used_kib,a.ram_total_kib,a.disk_used_kib,a.disk_total_kib];for(var i=0;i<5;i++)if(typeof n[i]!=='number'||!isFinite(n[i])||n[i]<0)return null;
 if(n[0]>100||n[2]<=0||n[4]<=0||n[1]>n[2]||n[3]>n[4])return null;
 return {cpu:n[0],ramUsed:n[1],ramTotal:n[2],diskUsed:n[3],diskTotal:n[4]};}catch(e){return null;}
}
function watch(){
 if(active){
  var r=active.r;
  try{
   if(r.WaitForResponse(0)){
    active=null;var code=r.Status;
    if(code===200){var v=decode(r.ResponseText);if(v){sample=v;lastOK=now();health='Online';}else{health='Invalid metrics';}}
    else if(code===401||code===403){health='Check token';nextPoll=now()+30000;}
    else if(code===429){health='Rate limited';nextPoll=now()+60000;}
    else if(code>=300&&code<400){health='Redirect blocked';nextPoll=now()+30000;}
    else {health='HTTP '+code;}
   }else if(now()-active.start>=20000){cancel();health='HTTPS timeout';}
  }catch(e){cancel();health='HTTPS error';}
 }
 if(!active&&now()>=nextPoll)refresh();
 if(chosen==='random'&&now()>=themeDeadline){themeIndex=(themeIndex+1+Math.floor(Math.random()*(themes.length-1)))%themes.length;themeDeadline=now()+600000;applyTheme();}
 render();
}
function gi(k){var n=k/1048576;return (n<100?Math.round(n*10)/10:Math.round(n)).toString();}
function bar(i,n){el('bar'+i).style.width=Math.max(0,Math.min(100,n))+'%';el('bar'+i).style.backgroundColor=n>=90?palette[6]:n>=70?palette[5]:palette[4];}
function render(){
 if(sample){el('cpu').innerText=Math.round(sample.cpu)+'%';el('ram').innerText=gi(sample.ramUsed)+'/'+gi(sample.ramTotal)+'G';el('disk').innerText=gi(sample.diskUsed)+'/'+gi(sample.diskTotal)+'G';el('ram').title='RAM: '+Math.round(sample.ramUsed/sample.ramTotal*100)+'% used (GiB)';el('disk').title='Root disk /: '+Math.round(sample.diskUsed/sample.diskTotal*100)+'% used (GiB)';bar(0,sample.cpu);bar(1,sample.ramUsed/sample.ramTotal*100);bar(2,sample.diskUsed/sample.diskTotal*100);}
 var age=lastOK?Math.max(0,Math.floor((now()-lastOK)/1000)):0;
 var online=health==='Online'&&age<30;var state=online?'Online':health==='Online'?'Stale':health;
 el('status').innerText=state+(lastOK?' | '+(age<60?age+'s':Math.floor(age/60)+'m'):'');el('status').title=state;el('status').style.color=online?palette[4]:palette[5];
 var label=themeNames[themeIndex];if(chosen==='random'){var sec=Math.max(0,Math.ceil((themeDeadline-now())/1000));label+=' | '+Math.floor(sec/60)+':'+(sec%60<10?'0':'')+sec%60;}el('themeInfo').innerText=label;el('themeInfo').title=label;
}
function init(){
 document.body.style.width='130px';document.body.style.height='123px';
 var sel=el('theme'),i,opt;for(i=0;i<themeNames.length;i++){opt=document.createElement('option');opt.value=String(i);opt.text=themeNames[i];sel.options.add(opt);}opt=document.createElement('option');opt.value='random';opt.text='Random';sel.options.add(opt);
 config=loadPrefs();chooseTheme(config.theme);refresh();setInterval(watch,1000);
}
