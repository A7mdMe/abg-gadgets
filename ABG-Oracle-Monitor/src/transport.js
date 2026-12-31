// JScript COM indexed-property assignment (Windows Sidebar / IE8).
function openTransport(url, token) {
    var r = new ActiveXObject('WinHttp.WinHttpRequest.5.1');
    r.Open('GET', url, true);
    r.Option(6) = false; // Never forward the bearer token to a redirect.
    r.Option(4) = 0; // Do not ignore any certificate errors.
    r.SetAutoLogonPolicy(2); // No Windows integrated credentials.
    r.SetTimeouts(3000,3000,5000,8000);
    r.SetRequestHeader('Authorization','Bearer '+token);
    r.SetRequestHeader('Accept','application/json');
    r.SetRequestHeader('Cache-Control','no-cache');
    r.Send();
    return r;
}
