// Windows Sidebar JScript COM property assignment; same transport as ABG Oracle.
function openTransport(url){
 var r=new ActiveXObject('WinHttp.WinHttpRequest.5.1');
 r.Open('GET',url,true);
 r.Option(6)=false;
 r.Option(4)=0;
 r.SetAutoLogonPolicy(2);
 r.SetTimeouts(3000,3000,6000,10000);
 r.SetRequestHeader('Accept','application/json');
 r.Send();
 return r;
}
