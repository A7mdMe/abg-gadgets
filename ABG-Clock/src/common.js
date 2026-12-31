var fs=null,shell=null,themeIndex=0,chosen='0',deadline=0,palette=themes[0];
function el(id){return document.getElementById(id);}
function now(){return new Date().getTime();}
function validTheme(s){return s==='random'||/^(?:[0-9]|1[0-4])$/.test(s);}
function prefPath(name){if(!fs)fs=new ActiveXObject('Scripting.FileSystemObject');if(!shell)shell=new ActiveXObject('WScript.Shell');return fs.BuildPath(shell.ExpandEnvironmentStrings('%LOCALAPPDATA%'),name);}
function loadConfig(name){try{var path=prefPath(name);if(fs.FileExists(path)){var f=fs.OpenTextFile(path,1,false,-1);try{return JSON.parse(f.ReadAll());}finally{f.Close();}}}catch(e){}return null;}
function saveConfig(name,v){var f=fs.CreateTextFile(prefPath(name),true,true);try{f.Write(JSON.stringify(v));}finally{f.Close();}}
function option(sel,v,t){var o=document.createElement('option');o.value=v;o.text=t;sel.options.add(o);}
function initThemes(){for(var i=0;i<themeNames.length;i++)option(el('theme'),String(i),themeNames[i]);option(el('theme'),'random','Random');}
function theme(t){chosen=t;if(t==='random'){themeIndex=(themeIndex+1+Math.floor(Math.random()*(themes.length-1)))%themes.length;deadline=now()+600000;}else{themeIndex=Number(t);deadline=0;}palette=themes[themeIndex];document.body.style.backgroundColor=palette[0];document.body.style.color=palette[1];el('gear').style.backgroundImage='url(settings-'+themeIndex+'.png)';el('themeName').style.color=palette[2];el('themeTimer').style.color=palette[2];applyExtra();themeLine();}
function themeLine(){if(chosen==='random'&&now()>=deadline){theme('random');return;}var s='';if(chosen==='random'){var n=Math.max(0,Math.ceil((deadline-now())/1000));s=Math.floor(n/60)+':'+(n%60<10?'0':'')+n%60;}el('themeName').innerText=themeNames[themeIndex];el('themeTimer').innerText=s;el('themeInfo').title=themeNames[themeIndex]+(s?' | '+s:'');}
function stopDrag(e){e=e||window.event;if(e){e.cancelBubble=true;e.returnValue=false;if(e.stopPropagation)e.stopPropagation();if(e.preventDefault)e.preventDefault();}return false;}
function control(id,fn){var a=el(id);a.onmousedown=stopDrag;a.onmouseup=stopDrag;a.ondragstart=stopDrag;a.onselectstart=stopDrag;a.onclick=function(){stopDrag();setTimeout(fn,50);return false;};}
