var config={theme:'0',format:'12'},page=0,days=['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'],months=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
function pad(n){return n<10?'0'+n:String(n);}
function timeParts(d,format){var h=d.getHours(),suffix=format==='12'?(h>=12?'PM':'AM'):'';if(format==='12')h=h%12||12;return {time:pad(h)+':'+pad(d.getMinutes())+':'+pad(d.getSeconds()),suffix:suffix,date:days[d.getDay()]+', '+months[d.getMonth()]+' '+d.getDate(),year:String(d.getFullYear())};}
function applyExtra(){el('ampm').style.color=palette[4];el('date').style.color=palette[1];el('year').style.color=palette[2];}
function tick(){var x=timeParts(new Date(),config.format);el('time').innerText=x.time;el('ampm').innerText=x.suffix;el('date').innerText=x.date;el('year').innerText=x.year;themeLine();}
function showPrefs(){page=0;el('theme').value=config.theme;el('format').value=config.format;el('data').style.display='none';el('prefs').style.display='block';el('prefNote').innerText='1/2';el('page0').style.display='block';el('page1').style.display='none';}
function nextPage(){page=1-page;el('page0').style.display=page?'none':'block';el('page1').style.display=page?'block':'none';el('prefNote').innerText=(page+1)+'/2';}
function hidePrefs(){el('data').style.display='block';el('prefs').style.display='none';}
function savePrefs(){var t=el('theme').value,f=el('format').value;if(!validTheme(t)||(f!=='12'&&f!=='24'))return;var v={theme:t,format:f};try{saveConfig('ABGClock.prefs.json',v);}catch(e){el('prefNote').innerText='Save failed';return;}config=v;theme(t);hidePrefs();tick();}
function init(){initThemes();control('gear',showPrefs);var v=loadConfig('ABGClock.prefs.json');if(v&&validTheme(v.theme)&&(v.format==='12'||v.format==='24'))config=v;theme(config.theme);tick();setInterval(tick,250);}
