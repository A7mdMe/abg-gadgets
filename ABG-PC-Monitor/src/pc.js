// No external commands, network access or processes. Local read-only APIs.
var wmi=null, fs=null, shell=null, chosen='0', drive='C:', themeIndex=0, themeDeadline=0,palette=themes[0];
var readings=[null,null,null,null], labels=['cpu','gpu','ram','disk'], last=[0,0,0,0], due=[0,0,0,0];
function el(id){return document.getElementById(id);}
function now(){return new Date().getTime();}
function validTheme(s){return s==='random'||/^(?:[0-9]|1[0-4])$/.test(s);}
function validDrive(s){return /^[A-Z]:$/.test(s);}
function objects(){if(!fs)fs=new ActiveXObject('Scripting.FileSystemObject');}
function prefPath(){objects();if(!shell)shell=new ActiveXObject('WScript.Shell');return fs.BuildPath(shell.ExpandEnvironmentStrings('%LOCALAPPDATA%'),'ABGPCMonitor.prefs.txt');}
function parsePrefs(s){var a=String(s||'').split('|');return validTheme(a[0])&&validDrive(a[1])?{theme:a[0],drive:a[1]}:null;}
function loadPrefs(){try{var v=parsePrefs(System.Gadget.Settings.readString('abgPC'));if(v)return v;}catch(e){}
 try{var p=prefPath();if(fs.FileExists(p)){var f=fs.OpenTextFile(p,1,false),s;try{s=f.ReadAll();}finally{f.Close();}var v=parsePrefs(s);if(v)return v;}}catch(e){}return {theme:'0',drive:'C:'};}
function saveConfig(t,d){var s=t+'|'+d;try{System.Gadget.Settings.writeString('abgPC',s);return;}catch(e){}
 var f;var p=prefPath();try{f=fs.CreateTextFile(p,true);f.Write(s);}finally{if(f)f.Close();}}
function chooseTheme(t){chosen=t;if(t==='random'){themeIndex=(themeIndex+1+Math.floor(Math.random()*(themes.length-1)))%themes.length;themeDeadline=now()+600000;}else{themeIndex=Number(t);themeDeadline=0;}applyTheme();}
function applyTheme(){palette=themes[themeIndex]||themes[0];document.body.style.backgroundColor=palette[0];document.body.style.color=palette[1];el('settingsIcon').src='settings-'+themeIndex+'.png';el('refreshIcon').src='refresh-'+themeIndex+'.png';el('themeInfo').style.color=palette[2];el('prefNote').style.color=palette[2];el('footer').style.borderColor=palette[3];for(var i=0;i<4;i++)el('track'+i).style.backgroundColor=palette[3];render();}
function addOption(sel,v,text){var o=document.createElement('option');o.value=v;o.text=text;sel.options.add(o);}
function listDrives(){var sel=el('drive');sel.options.length=0;var found=false;try{objects();var e=new Enumerator(fs.Drives);for(;!e.atEnd();e.moveNext()){var d=e.item();try{if(Number(d.DriveType)!==2||!d.IsReady)continue;var v=String(d.DriveLetter).toUpperCase()+':';if(validDrive(v)){addOption(sel,v,v);if(v===drive)found=true;}}catch(ignore){}}}catch(e){}if(!found)addOption(sel,drive,drive);sel.value=drive;}
function showPrefs(){el('theme').value=chosen;listDrives();el('prefNote').innerText='Random: every 10 min';document.body.style.height='175px';el('data').style.display='none';el('prefs').style.display='block';}
function hidePrefs(){el('prefs').style.display='none';el('data').style.display='block';document.body.style.height='145px';}
function savePrefs(){var t=el('theme').value,d=el('drive').value;if(!validTheme(t)||!validDrive(d))return;try{saveConfig(t,d);}catch(e){el('prefNote').innerText='Save failed';return;}drive=d;chooseTheme(t);hidePrefs();refreshAll();}
function query(q){try{if(!wmi){var locator=new ActiveXObject('WbemScripting.SWbemLocator');wmi=locator.ConnectServer('.','root\\cimv2');}return new Enumerator(wmi.ExecQuery(q,'WQL',48));}catch(e){wmi=null;throw e;}}
function pct(n){if(n===null||n===undefined||n==='')return null;n=Number(n);return isFinite(n)&&n>=0&&n<=100?n:null;}
function getCPU(){
 try{var cpus=System.Machine.CPUs,c=Number(cpus.count),sum=0;if(!c)throw Error('No CPU');for(var i=0;i<c;i++){var n=pct(cpus.item(i).usagePercentage);if(n===null)throw Error('CPU counter');sum+=n;}return {p:sum/c,text:Math.round(sum/c)+'%',title:'Average CPU usage'};}catch(e){}
 var rows=query("SELECT PercentProcessorTime FROM Win32_PerfFormattedData_PerfOS_Processor WHERE Name='_Total'");if(rows.atEnd())return null;var x=pct(rows.item().PercentProcessorTime);return x===null?null:{p:x,text:Math.round(x)+'%',title:'Total CPU usage'};
}
function gpuAggregate(rows){var sums={},count=0,best=0;for(var i=0;i<rows.length;i++){var v=pct(rows[i].value);var name=String(rows[i].name||'');var m=/^pid_\d+_(luid_.+?_phys_\d+_eng_\d+)(?:_engtype_.*)?$/i.exec(name);if(v===null||!m)continue;var key=m[1].toLowerCase();sums[key]=(sums[key]||0)+v;count++;}if(!count)return null;for(var k in sums){if(sums.hasOwnProperty(k))best=Math.max(best,sums[k]);}return Math.min(100,best);}
function getGPU(){var e=query('SELECT Name,UtilizationPercentage FROM Win32_PerfFormattedData_GPUPerformanceCounters_GPUEngine'),a=[];for(;!e.atEnd();e.moveNext()){var row=e.item();a.push({name:row.Name,value:row.UtilizationPercentage});}var n=gpuAggregate(a);return n===null?null:{p:n,text:Math.round(n)+'%',title:'Busiest GPU engine across available adapters'};}
function gi(k){return String(k/1048576>=100?Math.round(k/1048576):Math.round(k/1048576*10)/10);}
function capacity(used,total,label){if(!isFinite(used)||!isFinite(total)||total<=0||used<0||used>total)return null;var p=used/total*100;return {p:p,text:gi(used)+'/'+gi(total)+'G',title:label+' '+Math.round(p)+'% used (GiB)'};}
function getRAM(){var e=query('SELECT TotalVisibleMemorySize,FreePhysicalMemory FROM Win32_OperatingSystem');if(e.atEnd())return null;var r=e.item(),total=Number(r.TotalVisibleMemorySize),free=Number(r.FreePhysicalMemory);return capacity(total-free,total,'Physical RAM');}
function getDisk(){objects();var d=fs.GetDrive(drive);if(!d.IsReady||Number(d.DriveType)!==2)return null;var total=Number(d.TotalSize)/1024,free=Number(d.FreeSpace)/1024;return capacity(total-free,total,'Disk '+drive);}
var sources=[getCPU,getGPU,getRAM,getDisk], intervals=[2000,5000,5000,10000];
function poll(force){var n=now();for(var i=0;i<4;i++){if(!force&&n<due[i])continue;due[i]=n+intervals[i];try{readings[i]=sources[i]();if(readings[i])last[i]=now();}catch(e){readings[i]=null;}}
 if(chosen==='random'&&now()>=themeDeadline){themeIndex=(themeIndex+1+Math.floor(Math.random()*(themes.length-1)))%themes.length;themeDeadline=now()+600000;applyTheme();}render();}
function refreshAll(){poll(true);}
function render(){var count=0;el('diskLabel').innerText='DISK '+drive;for(var i=0;i<4;i++){var r=readings[i],v=el(labels[i]),b=el('bar'+i);if(!r||now()-last[i]>Math.max(intervals[i]*3,15000)){v.innerText='N/A';v.title='Counter unavailable';b.style.width='0%';continue;}count++;v.innerText=r.text;v.title=r.title;b.style.width=r.p+'%';b.style.backgroundColor=r.p>=90?palette[6]:r.p>=70?palette[5]:palette[4];}
 el('footer').innerText=count===4?'Local | Live':count?'Local | '+count+'/4':'No counters';el('footer').style.color=count===4?palette[4]:palette[5];
 var label=themeNames[themeIndex];if(chosen==='random'){var s=Math.max(0,Math.ceil((themeDeadline-now())/1000));label+=' | '+Math.floor(s/60)+':'+(s%60<10?'0':'')+s%60;}el('themeInfo').innerText=label;el('themeInfo').title=label;}
function init(){document.body.style.width='130px';document.body.style.height='145px';var sel=el('theme');for(var i=0;i<themes.length;i++)addOption(sel,String(i),themeNames[i]);addOption(sel,'random','Random');var v=loadPrefs();drive=v.drive;chooseTheme(v.theme);refreshAll();setInterval(function(){poll(false);},1000);}
