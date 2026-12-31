var busy=false, next=0, last=0, windows=[null,null], req=null, requestStarted=0, pollDue=0; 
function el(x){return document.getElementById(x);}
var localPrefs={size:'small',theme:'0',name:'CODEX'};
function cleanName(s){s=String(s||'').replace(/[\x00-\x1f\x7f]/g,' ').replace(/^\s+|\s+$/g,'');s=s.substring(0,32).replace(/[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(^|[^\uD800-\uDBFF])[\uDC00-\uDFFF]/g,function(x){return x.length>1?x.charAt(0):'';});return s||'CODEX';}
function decodeName(s){try{return cleanName(decodeURIComponent(s||''));}catch(e){return 'CODEX';}}
function readPref(k){try{var v=System.Gadget.Settings.readString(k);if(v!==null&&v!==undefined&&String(v)!=='')return String(v);}catch(e){}try{var a=diskPrefs();if(a[k])return a[k];}catch(e){}return localPrefs[k];}
function prefPath(){var sh=new ActiveXObject('WScript.Shell');return sh.ExpandEnvironmentStrings('%LOCALAPPDATA%')+'\\CodexMeter.preferences.txt';}
function diskPrefs(){var fs=new ActiveXObject('Scripting.FileSystemObject'),p=prefPath();if(!fs.FileExists(p))return {};var f=fs.OpenTextFile(p,1,false),a;try{a=f.ReadAll().split('|');}finally{f.Close();}return {size:a[0],theme:a[1],name:decodeName(a[2])};}
function writePref(k,v){v=k==='name'?cleanName(v):String(v);try{System.Gadget.Settings.writeString(k,v);}catch(e){var a=diskPrefs();a[k]=v;var fs=new ActiveXObject('Scripting.FileSystemObject'),f=fs.CreateTextFile(prefPath(),true);try{f.Write((a.size||localPrefs.size)+'|'+(a.theme||localPrefs.theme)+'|'+encodeURIComponent(cleanName(a.name||localPrefs.name)));}finally{f.Close();}}localPrefs[k]=v;}
var statusMessage='Starting...';
function status(x){statusMessage=x;renderStatus();}
function renderStatus(){
 var n=new Date().getTime(), deadline=Math.max(pollDue,next);
 var remaining=Math.max(0,Math.ceil((deadline-n)/1000));
 var live=statusMessage.indexOf('Live')===0;
 var label=live?'Live':statusMessage;
 if(statusMessage.indexOf('HTTP ')===0)label=statusMessage.substr(0,8);
 else if(statusMessage==='Connection error - retrying')label='Offline';
 else if(statusMessage==='Response error - retrying')label='Error';
 else if(statusMessage==='Timeout - retrying')label='Timeout';
 else if(statusMessage==='Stale - waiting for server')label='Stale';
 else if(statusMessage==='No Windows Codex login'||statusMessage==='ChatGPT login required')label='Login needed';
 else if(statusMessage==='Usage format unsupported'||statusMessage==='No quota windows')label='No data';
 el('statusLabel').innerText=label;
 el('statusLabel').title=statusMessage;
 el('statusLabel').style.color=live?palette[4]:palette[2];
 el('refreshCountdown').innerText=busy?'Updating...':(next>n?'Retry ':'Next ')+remaining+'s';
 el('refreshCountdown').title=busy?'Request in progress':(next>n?'Retry in ':'Next refresh in ')+remaining+' seconds';
}
function parse(s){if(window.JSON && JSON.parse)return JSON.parse(s);throw new Error('JSON unavailable');}
var themes=[["#141414", "#eeeeee", "#a0a0a0", "#383838", "#77cf9b", "#e9b75b", "#ee6666"], ["#101b2d", "#e0efff", "#93b5d8", "#263d57", "#59c9ff", "#f4c66a", "#ff7788"], ["#f4f2ed", "#252525", "#666666", "#d9d5cd", "#27804b", "#a26700", "#b92e40"], ["#20142e", "#f3e5ff", "#c2a6dc", "#48335d", "#c19aff", "#f7b56b", "#ff729f"], ["#101e19", "#d8f9e5", "#89b8a2", "#29473a", "#5de2a2", "#e8cf76", "#ff8585"], ["#10265e", "#f1f5ff", "#b6caff", "#304d91", "#78b7ff", "#ffd16a", "#ff8395"], ["#101010", "#ffe4a0", "#d2b36c", "#45371e", "#eac45d", "#ff9e45", "#ff7474"], ["#291617", "#ffe9d8", "#d7a797", "#56302a", "#ff9b55", "#f6d071", "#ff6868"], ["#10151e", "#e8f3ff", "#9baec6", "#293647", "#35d6e9", "#f4bc62", "#ff657d"], ["#10231c", "#e6fff1", "#a2cbb7", "#284638", "#49d6a0", "#e9c76b", "#ff8181"], ["#20212b", "#f0edff", "#b9b5d1", "#3b3b50", "#a99aff", "#f0c779", "#ff819b"], ["#102b2d", "#e5fffc", "#a2d2cf", "#285053", "#48d8c5", "#ffca77", "#ff818b"], ["#e5f4fa", "#173746", "#466677", "#bddce9", "#147a9e", "#926000", "#b42d47"], ["#142638", "#e6f6ff", "#9fc4df", "#2c4960", "#49b9f3", "#f5c46a", "#ff7d8b"], ["#39251d", "#fff0d6", "#e2bca0", "#634535", "#ffc07a", "#f6db83", "#ff8181"]];
var palette=themes[0], randomChoice=0, currentTheme='';
function applySettings(){var name=cleanName(readPref('name'));el('displayName').innerText=name;el('displayName').title=name;var size=readPref('size')||'small';var theme=readPref('theme')||'0';if(theme==='random'&&currentTheme!=='random')randomChoice=Math.floor(Math.random()*themes.length);currentTheme=theme;palette=themes[theme==='random'?randomChoice:Number(theme)]||themes[0];var iconTheme=theme==='random'?randomChoice:Number(theme);if(!(iconTheme>=0&&iconTheme<themes.length))iconTheme=0;el('refreshIcon').src='refresh-'+iconTheme+'.png';el('settingsIcon').src='settings-'+iconTheme+'.png';var n=size==='large'?2:size==='medium'?1:0;document.body.style.width='130px';document.body.style.height=[160,174,188][n]+'px';document.body.style.backgroundColor=palette[0];document.body.style.color=palette[1];el('wrap').style.padding='5px 8px';el('head').style.marginBottom=[4,6,8][n]+'px';var sections=document.getElementsByTagName('div');for(var j=0;j<sections.length;j++){var d=sections[j];if(d.className==='section')d.style.marginBottom=[6,9,12][n]+'px';if(d.className==='quotaLine'){d.style.height=[16,19,22][n]+'px';d.style.lineHeight=[16,19,22][n]+'px';}}for(var i=0;i<2;i++){el('p'+i).style.fontSize=[14,17,19][n]+'px';el('p'+i).style.lineHeight=[16,19,22][n]+'px';el('t'+i).style.fontSize=[9,10,10][n]+'px';el('t'+i).style.color=palette[2];el('track'+i).style.backgroundColor=palette[3];}el('status').style.color=palette[2];el('status').style.borderColor=palette[3];render();}
function rotateTheme(){if(currentTheme!=='random')return;randomChoice=(randomChoice+1+Math.floor(Math.random()*(themes.length-1)))%themes.length;applySettings();}
var themeTimer=null, themeDeadline=0;
var themeNames=['Obsidian','Midnight Blue','Paper','Nebula','Matrix','Royal Blue','D3VERSE Legendary','DragoVerse','ABG Prime','ABG TASI','ABG Brain','Jarid','Half Ice','ABG Downloader','Golden Hour'];
function renderThemeInfo(){var n=currentTheme==='random'?randomChoice:Number(currentTheme);el('themeName').innerText=(themeNames[n]||themeNames[0]);el('themeInfo').style.color=palette[2];var c=el('themeCountdown');c.style.display=currentTheme==='random'?'block':'none';if(currentTheme==='random'){var s=Math.max(0,Math.ceil((themeDeadline-new Date().getTime())/1000));c.innerText='Theme in '+Math.floor(s/60)+'m '+(s%60<10?'0':'')+s%60+'s';}}
function restartThemeTimer(){if(themeTimer!==null)clearInterval(themeTimer);themeDeadline=new Date().getTime()+600000;themeTimer=setInterval(function(){themeDeadline=new Date().getTime()+600000;rotateTheme();},600000);renderThemeInfo();}
function registerSettings(){try{System.Gadget.settingsUI='settings.html';System.Gadget.onSettingsClosed=function(e){currentTheme='';applySettings();restartThemeTimer();};}catch(e){}}
function init(){registerSettings();try{System.Gadget.onDock=applySettings;System.Gadget.onUndock=applySettings;}catch(e){}applySettings();restartThemeTimer();status('Connecting...');setInterval(pollTick,1000);refresh();}
// Request state is independent from the countdown and theme timers.
var REQUEST_TIMEOUT=20000;
function pollTick(){
    watchRequest();
    if(!busy&&new Date().getTime()>=Math.max(pollDue,next))refresh();
    render();
}
function releaseRequest(r,abort){
    if(req!==r)return;
    req=null;busy=false;requestStarted=0;
    try{r.onreadystatechange=function(){};}catch(ignore){}
    if(abort){try{r.abort();}catch(ignore){}}
    renderStatus();
}
function finishRequest(r){
    if(!busy||req!==r)return;
    try{
        var code=r.status;
        if(code!==200){
            next=new Date().getTime()+(code===429?60000:30000);
            if(code===429){
                try{var retry=Number(r.getResponseHeader('Retry-After'));if(isFinite(retry)&&retry>60)next=new Date().getTime()+retry*1000;}catch(ignore){}
            }
            status(code===401||code===403?'HTTP '+code+' - check Codex login':'HTTP '+code+' - retrying');
            return;
        }
        var o=parse(r.responseText), limits=o.rate_limit;
        if(!limits&&o.rate_limits)limits=o.rate_limits.codex||o.rate_limits;
        if(!limits){status('Usage format unsupported');return;}
        var a=[limits.primary_window||limits.primary,limits.secondary_window||limits.secondary];
        if(!a[0]&&!a[1]){status('No quota windows');return;}
        windows=a;last=new Date().getTime();next=0;status('Live - updated just now');render();
    }catch(e){status('Response error - retrying');}
    finally{
        // Only finish after readyState 4 or an error obtaining it.
        releaseRequest(r,false);
    }
}
function checkComplete(r){
    if(!busy||req!==r)return;
    try{if(r.readyState===4)finishRequest(r);}
    catch(e){releaseRequest(r,true);status('Connection error - retrying');}
}
function watchRequest(){
    if(!busy||!req)return;
    var r=req;
    checkComplete(r);
    if(req===r&&new Date().getTime()-requestStarted>=REQUEST_TIMEOUT){
        releaseRequest(r,true);status('Timeout - retrying');
        refresh();
    }
}
function refresh(){
    if(busy){watchRequest();return;}
    if(new Date().getTime()<next)return;
    pollDue=new Date().getTime()+10000;
    var r=null;
    try{
        var sh=new ActiveXObject('WScript.Shell'),fs=new ActiveXObject('Scripting.FileSystemObject');
        var home=sh.ExpandEnvironmentStrings('%CODEX_HOME%');
        if(home==='%CODEX_HOME%'||!home)home=sh.ExpandEnvironmentStrings('%USERPROFILE%')+'\\.codex';
        var path=home+'\\auth.json';
        if(!fs.FileExists(path)){status('No Windows Codex login');return;}
        var f=fs.OpenTextFile(path,1,false),raw;
        try{raw=f.ReadAll();}finally{f.Close();}
        var auth=parse(raw),t=auth.tokens;
        if(!t||!t.access_token){status('ChatGPT login required');return;}
        r=new ActiveXObject('MSXML2.ServerXMLHTTP.6.0');
        r.setTimeouts(3000,3000,5000,8000);
        r.open('GET','https://chatgpt.com/backend-api/wham/usage',true);
        r.setRequestHeader('Authorization','Bearer '+t.access_token);
        if(t.account_id)r.setRequestHeader('ChatGPT-Account-Id',t.account_id);
        r.setRequestHeader('Accept','application/json');
        r.setRequestHeader('Cache-Control','no-cache');
        req=r;busy=true;requestStarted=new Date().getTime();
        r.onreadystatechange=function(){checkComplete(r);};
        r.send();
        renderStatus();
    }catch(e){
        if(r&&req===r)releaseRequest(r,true);
        status('Connection error - retrying');
    }
}
function render(){renderThemeInfo();for(var i=0;i<2;i++){var w=windows[i];if(!w)continue;var u=Number(w.used_percent);if(!isFinite(u))continue;var l=Math.max(0,Math.min(100,100-u));el('p'+i).innerText=Math.round(l)+'%';el('b'+i).style.width=l+'%';el('b'+i).style.backgroundColor=l<=15?palette[6]:l<=40?palette[5]:palette[4];var reset=w.reset_at||w.resets_at;var s=reset?Math.ceil(Number(reset)-new Date().getTime()/1000):Math.ceil((last-new Date().getTime())/1000+Number(w.reset_after_seconds));el('t'+i).innerText=!isFinite(s)?'Reset unknown':s<=0?'Reset due': 'Reset '+(s>=86400?Math.floor(s/86400)+'d ':'')+Math.floor(s%86400/3600)+'h '+Math.floor(s%3600/60)+'m '+s%60+'s';}if(last&&new Date().getTime()-last>25000&&statusMessage.indexOf('Live')===0)status('Stale - waiting for server');renderStatus();}

function showPrefs(){el('name').value=cleanName(readPref('name'));el('prefError').innerText='';el('size').value=readPref('size')||'small';el('theme').value=readPref('theme')||'0';el('data').style.display='none';el('prefs').style.display='block';}
function hidePrefs(){el('prefs').style.display='none';el('data').style.display='block';applySettings();}
function savePrefs(){try{writePref('size',el('size').value);writePref('theme',el('theme').value);writePref('name',el('name').value);}catch(e){el('prefError').innerText='Save: '+(e.description||e.message||String(e));return;}currentTheme='';applySettings();restartThemeTimer();hidePrefs();}
