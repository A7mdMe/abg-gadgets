using System;
using System.Collections.Generic;
using System.Collections.Specialized;
using System.Diagnostics;
using System.Drawing;
using System.Drawing.Imaging;
using System.IO;
using System.Linq;
using System.Runtime.InteropServices;
using System.Security.Cryptography;
using System.Text;
using System.Web.Script.Serialization;
using System.Windows.Forms;
using Microsoft.Win32;

public class Entry {
 public string Id {get;set;} public string Kind {get;set;} public string Text {get;set;} public string Html {get;set;} public string Rtf {get;set;} public string[] Paths {get;set;} public string Png {get;set;} public bool Pinned {get;set;} public string Fingerprint {get;set;}
}
public class Options {
 public int QuickPasteMods {get;set;} public int QuickPasteKey {get;set;} public bool QuickPaste {get;set;} public bool Monitor {get;set;} public bool Office {get;set;} public bool Restore {get;set;} public bool Sound {get;set;} public bool Hotkeys {get;set;} public bool Numpad {get;set;} public int Limit {get;set;} public int KeysMode {get;set;}
 public Options(){QuickPaste=true;QuickPasteMods=5;QuickPasteKey=(int)Keys.V;Monitor=true;Office=true;Limit=50;KeysMode=0;}
}
public sealed class Engine : Form {
 [DllImport("user32.dll")] static extern bool AddClipboardFormatListener(IntPtr h);
 [DllImport("user32.dll")] static extern bool RemoveClipboardFormatListener(IntPtr h);
 [DllImport("user32.dll")] static extern uint GetClipboardSequenceNumber();
 [DllImport("user32.dll")] static extern IntPtr GetClipboardOwner();
 [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr h,out uint p);
 [DllImport("user32.dll",SetLastError=true)] static extern bool RegisterHotKey(IntPtr h,int id,uint mods,uint key);
 [DllImport("user32.dll")] static extern bool UnregisterHotKey(IntPtr h,int id);
 [DllImport("user32.dll")] static extern IntPtr GetForegroundWindow();
 [DllImport("user32.dll")] static extern bool SetForegroundWindow(IntPtr h);
 [DllImport("user32.dll")] static extern bool IsWindow(IntPtr h);
 [DllImport("user32.dll")] static extern short GetAsyncKeyState(int key);
 const int WM_CLIPBOARDUPDATE=0x031D, WM_HOTKEY=0x0312, CAP=24*1024*1024, MAX_TOTAL=64*1024*1024;
 readonly string root=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"ABGClipboard2");
 readonly JavaScriptSerializer json=new JavaScriptSerializer{MaxJsonLength=120*1024*1024,RecursionLimit=32};
 readonly List<Entry> items=new List<Entry>(); Options opt=new Options(); readonly NotifyIcon tray=new NotifyIcon(); readonly Timer timer=new Timer();
 string selected="",message="Ready",hotkeyStatus="Off",lastCommand=""; uint lastSeq=0; int retries=0; bool pending=false, exiting=false; DateTime due=DateTime.MinValue;
 string FileAt(string n){return Path.Combine(root,n);}
 public Engine(){
  Text="ABG Clipboard";ShowInTaskbar=false;WindowState=FormWindowState.Minimized;Opacity=0;
  Directory.CreateDirectory(root); CleanTransient(); LoadConfig();
  try{tray.Icon=Icon.ExtractAssociatedIcon(Application.ExecutablePath);}catch{tray.Icon=SystemIcons.Application;}if(tray.Icon==null)tray.Icon=SystemIcons.Application;tray.Text="ABG Clipboard";tray.Visible=true;
  var menu=new ContextMenuStrip();
  menu.Items.Add("Search history",null,(s,e)=>OpenHistory(false));
  menu.Items.Add("Settings",null,(s,e)=>OpenSettings());
  var pause=menu.Items.Add("Pause capture",null,(s,e)=>ToggleMonitor());
  menu.Items.Add("Clear history",null,(s,e)=>Clear());
  menu.Items.Add("Exit ABG Clipboard",null,(s,e)=>{exiting=true;Close();});
  menu.Opening+=(s,e)=>pause.Text=opt.Monitor?"Pause capture":"Resume capture";
  tray.ContextMenuStrip=menu;tray.DoubleClick+=(s,e)=>OpenHistory(false);
  var h=Handle; if(!AddClipboardFormatListener(h))message="Clipboard listener unavailable";lastSeq=GetClipboardSequenceNumber();selected="";if(opt.Monitor){pending=true;due=DateTime.UtcNow;}RegisterKeys();Publish();
  timer.Interval=75;timer.Tick+=(s,e)=>Tick();timer.Start();
 }
 protected override void SetVisibleCore(bool value){base.SetVisibleCore(false);}
 protected override void WndProc(ref Message m){
  if(m.Msg==WM_CLIPBOARDUPDATE&&opt!=null){ObserveExternalChange();}
  if(m.Msg==WM_HOTKEY){int id=m.WParam.ToInt32();if(id==30||id==31){if(id==quickId&&(settingsWindow==null||settingsWindow.IsDisposed||!settingsWindow.ContainsFocus))OpenHistory(true);}else if(id==1)Move(1);else if(id==2)Move(-1);else if(id>=11&&id<=19&&id-11<items.Count)Restore(items[id-11],false);}
  base.WndProc(ref m);
 }
 void ObserveExternalChange(){
  uint seq=GetClipboardSequenceNumber();if(seq==lastSeq)return;
  // An external copy invalidates the old active selection, including while paused.
  selected="";lastSeq=seq;retries=0;pending=opt.Monitor;due=DateTime.UtcNow.AddMilliseconds(80);message=opt.Monitor?"Reading clipboard":"Capture paused";try{Publish();}catch{}
 }
 void Tick(){
  try{ObserveExternalChange();Commands();if(pending&&opt.Monitor&&DateTime.UtcNow>=due){try{uint seq=GetClipboardSequenceNumber();Capture();lastSeq=seq;pending=false;ObserveExternalChange();}catch(ExternalException){if(++retries>=5){pending=false;message="Clipboard busy";Publish();}else due=DateTime.UtcNow.AddMilliseconds(200);}catch(Exception){pending=false;message="Unsupported clipboard data";Publish();}}if(DateTime.UtcNow.Subtract(lastPublish).TotalSeconds>=1)Publish();}catch(Exception){message="Local storage error";}
 }
 bool IsOffice(){try{uint p;GetWindowThreadProcessId(GetClipboardOwner(),out p);using(var proc=Process.GetProcessById((int)p)){return new[]{"WINWORD","EXCEL","POWERPNT","OUTLOOK","ONENOTE","MSACCESS","MSPUB"}.Contains(proc.ProcessName.ToUpperInvariant());}}catch{return false;}}
 string Bounded(string s){return s!=null&&s.Length<=1024*1024?s:null;}
 void Capture(){
  selected="";message="Not captured";
  if(!opt.Office&&IsOffice()){message="Office skipped";Publish();return;}
  IDataObject data=Clipboard.GetDataObject();if(data==null)return;
  // Respect common explicit opt-out clipboard markers, without opening password fields or other apps.
  if(data.GetDataPresent("ExcludeClipboardContentFromMonitorProcessing",false)||data.GetDataPresent("CanIncludeInClipboardHistory",false)){message="Private item skipped";Publish();return;}
  var e=new Entry{Id=Guid.NewGuid().ToString("N")};
  if(data.GetDataPresent(DataFormats.FileDrop,false)){
   var paths=data.GetData(DataFormats.FileDrop,false) as string[];if(paths==null||paths.Length==0||paths.Length>256)return;
   e.Kind="Files";e.Paths=paths;
  }else if(data.GetDataPresent(DataFormats.Bitmap)&&!data.GetDataPresent(DataFormats.UnicodeText)&&!data.GetDataPresent(DataFormats.Html,false)&&!data.GetDataPresent(DataFormats.Rtf,false)){
   using(var im=Clipboard.GetImage()){if(im==null)return;if((long)im.Width*im.Height>20000000L){message="Image too large";Publish();return;}using(var ms=new MemoryStream()){im.Save(ms,ImageFormat.Png);if(ms.Length>CAP){message="Image too large";Publish();return;}e.Kind="Image";e.Png=Convert.ToBase64String(ms.ToArray());}}
  }else{
   e.Text=Bounded(data.GetData(DataFormats.UnicodeText) as string);e.Html=Bounded(data.GetData(DataFormats.Html,false) as string);e.Rtf=Bounded(data.GetData(DataFormats.Rtf,false) as string);
   if(string.IsNullOrEmpty(e.Text)&&string.IsNullOrEmpty(e.Html)&&string.IsNullOrEmpty(e.Rtf))return;e.Kind="Text";
  }
  using(var sha=SHA256.Create()){e.Fingerprint=Convert.ToBase64String(sha.ComputeHash(Encoding.UTF8.GetBytes(json.Serialize(e.Kind=="Files"?(object)e.Paths:e.Kind=="Image"?(object)e.Png:new[]{e.Text,e.Html,e.Rtf}))));}
  int index=items.FindIndex(x=>x.Fingerprint==e.Fingerprint);if(index>=0){e=items[index];items.RemoveAt(index);}
  items.Insert(0,e);selected=e.Id;Trim();message="Captured";if(opt.Sound)System.Media.SystemSounds.Asterisk.Play();SaveHistory();Publish();
 }

 long Weight(Entry e){return (long)(e.Png??"").Length*2+(long)((e.Text??"").Length+(e.Html??"").Length+(e.Rtf??"").Length)*2+(e.Paths==null?0:e.Paths.Sum(x=>x.Length)*2L);}
 void Trim(){while(items.Count>opt.Limit||items.Sum(x=>Weight(x))>MAX_TOTAL){int i=items.FindLastIndex(x=>x.Id!=selected&&!x.Pinned);if(i<0)i=items.FindLastIndex(x=>x.Id!=selected);if(i<0)i=items.Count-1;items.RemoveAt(i);}if(!items.Any(x=>x.Id==selected))selected="";}
 // All selection paths commit the Windows clipboard first, then publish the selected ID.
 bool TryActivate(Entry e,bool plain){
  try{
   if(plain&&e.Kind!="Text"){message="Not a text item";return false;}
   if(e.Kind=="Files"){var files=new StringCollection();files.AddRange(e.Paths);Clipboard.SetFileDropList(files);}
   else if(e.Kind=="Image"){using(var ms=new MemoryStream(Convert.FromBase64String(e.Png)))using(var im=Image.FromStream(ms))using(var copy=new Bitmap(im)){Clipboard.SetImage(copy);}}
   else{var d=new DataObject();if(e.Text!=null)d.SetData(DataFormats.UnicodeText,e.Text);if(!plain){if(e.Html!=null)d.SetData(DataFormats.Html,e.Html);if(e.Rtf!=null)d.SetData(DataFormats.Rtf,e.Rtf);}if(plain&&e.Text==null){message="No plain text";return false;}Clipboard.SetDataObject(d,true,5,100);}
   lastSeq=GetClipboardSequenceNumber();pending=false;selected=e.Id;message="Paste ready";return true;
  }catch(Exception){ObserveExternalChange();message="Copy failed";return false;}
 }
 void Restore(Entry e,bool plain){TryActivate(e,plain);Publish();}
 bool TryClearClipboard(){
  for(int i=0;i<4;i++){try{Clipboard.Clear();lastSeq=GetClipboardSequenceNumber();pending=false;selected="";message="Clipboard empty";return true;}catch(ExternalException){if(i<3)System.Threading.Thread.Sleep(50);}catch(Exception){break;}}
  ObserveExternalChange();message="Clear failed";return false;
 }
 void Move(int delta){if(items.Count==0)return;int i=items.FindIndex(x=>x.Id==selected);i=i<0?0:(i+delta+items.Count)%items.Count;Restore(items[i],false);}
 void Delete(Entry e){
  int i=items.IndexOf(e);if(i<0)return;
  ObserveExternalChange();
  // Do not delete the active history entry until its clipboard replacement succeeds.
  if(selected==e.Id){
   Entry replacement=items.Count==1?null:items[i+1<items.Count?i+1:i-1];
   if(replacement==null){if(!TryClearClipboard()){Publish();return;}}
   else if(!TryActivate(replacement,false)){Publish();return;}
  }
  items.RemoveAt(i);Trim();message=selected==""?"Deleted":"Paste ready";SaveHistory();Publish();
 }
 void Clear(){
  ObserveExternalChange();
  if(selected!=""&&!TryClearClipboard()){Publish();return;}
  items.Clear();selected="";pending=false;lastSeq=GetClipboardSequenceNumber();message="Cleared";SaveHistory();Publish();
 }
 void SetMonitoring(bool enabled){ObserveExternalChange();if(opt.Monitor!=enabled){opt.Monitor=enabled;pending=false;lastSeq=GetClipboardSequenceNumber();message=enabled?"Capture resumed":"Capture paused";}}
 void ToggleMonitor(){SetMonitoring(!opt.Monitor);SaveConfig();Publish();}
 // Keep the active registration while testing a candidate on a different ID.
 int quickId=0, activeQuickMods=0, activeQuickKey=0;
 static readonly int[] shortcutKeys=Enumerable.Range((int)Keys.A,26).Concat(Enumerable.Range((int)Keys.D0,10)).Concat(Enumerable.Range((int)Keys.F1,11)).Concat(new[]{(int)Keys.Space,(int)Keys.Insert,(int)Keys.Home,(int)Keys.End,(int)Keys.PageUp,(int)Keys.PageDown}).ToArray();
 static bool ValidShortcut(int mods,int key){return (mods&~7)==0&&(mods&3)!=0&&shortcutKeys.Contains(key)&&!(mods==1&&key==(int)Keys.F4);}
 static string KeyLabel(int key){return key>=(int)Keys.D0&&key<=(int)Keys.D9?((char)key).ToString():key==(int)Keys.PageUp?"Page Up":key==(int)Keys.PageDown?"Page Down":((Keys)key).ToString();}
 static string ShortcutLabel(int mods,int key){return ((mods&2)!=0?"Ctrl + ":"")+((mods&1)!=0?"Alt + ":"")+((mods&4)!=0?"Shift + ":"")+KeyLabel(key);}
 bool ApplyQuick(bool enabled,int mods,int key,out string error){
  error="";
  if(!ValidShortcut(mods,key)){error="Choose Ctrl or Alt and a supported key.";return false;}
  if(!enabled){if(quickId!=0)UnregisterHotKey(Handle,quickId);quickId=0;activeQuickMods=activeQuickKey=0;return true;}
  if(quickId!=0&&activeQuickMods==mods&&activeQuickKey==key)return true;
  int candidate=quickId==30?31:30;
  if(!RegisterHotKey(Handle,candidate,(uint)(mods|0x4000),(uint)key)){int code=Marshal.GetLastWin32Error();error=ShortcutLabel(mods,key)+(code==1409?" is already in use.":" could not be registered (Windows error "+code+").");return false;}
  if(quickId!=0)UnregisterHotKey(Handle,quickId);
  quickId=candidate;activeQuickMods=mods;activeQuickKey=key;return true;
 }
 void RegisterKeys(){
  for(int i=1;i<=19;i++)UnregisterHotKey(Handle,i);
  var errors=new List<string>();string quickError;
  if(!ApplyQuick(opt.QuickPaste,opt.QuickPasteMods,opt.QuickPasteKey,out quickError))errors.Add(ShortcutLabel(opt.QuickPasteMods,opt.QuickPasteKey));
  if(opt.Hotkeys){uint mods=opt.KeysMode==1?8u:3u;mods|=0x4000;if(!RegisterHotKey(Handle,1,mods,(uint)Keys.V))errors.Add("V");if(!RegisterHotKey(Handle,2,mods,(uint)Keys.C))errors.Add("C");}
  if(opt.Numpad)for(int i=1;i<=9;i++)if(!RegisterHotKey(Handle,10+i,8|0x4000,(uint)Keys.NumPad0+(uint)i))errors.Add("Num"+i);
  hotkeyStatus=errors.Count>0?"Unavailable: "+string.Join(", ",errors):opt.Hotkeys||opt.Numpad||opt.QuickPaste?"Active":"Off";
 }
 // Read-only shortcut recorder. Manual modifier/key controls also work when
 // another program intercepts a global shortcut before it reaches this window.
 sealed class ShortcutBox : TextBox {
  public Action<int,int> Recorded;
  bool Record(Keys data){
   Keys k=data&Keys.KeyCode;int mods=((data&Keys.Alt)!=0?1:0)|((data&Keys.Control)!=0?2:0)|((data&Keys.Shift)!=0?4:0);
   if((mods&3)==0)return false;
   if(ValidShortcut(mods,(int)k)&&Recorded!=null)Recorded(mods,(int)k);
   return true;
  }
  protected override bool ProcessCmdKey(ref Message msg,Keys keyData){return Record(keyData)||base.ProcessCmdKey(ref msg,keyData);}
  protected override void OnKeyDown(KeyEventArgs e){if(Record(e.KeyData)){e.Handled=true;e.SuppressKeyPress=true;}else base.OnKeyDown(e);}
 }
 void Commands(){
  foreach(string f in Directory.GetFiles(root,"*.cmd").OrderBy(x=>File.GetCreationTimeUtc(x)).ThenBy(x=>Path.GetFileName(x),StringComparer.Ordinal).Take(25)){try{if(new FileInfo(f).Length>4096)continue;string[] a=File.ReadAllText(f,Encoding.Unicode).Trim().Split('|');if(a.Length==0)continue;
   var e=a.Length>1?items.FirstOrDefault(x=>x.Id==a[1]):null;
   if(a[0]=="copy"&&e!=null)Restore(e,false);else if(a[0]=="plain"&&e!=null)Restore(e,true);
   else if(a[0]=="select"&&e!=null)Restore(e,false);
   else if(a[0]=="move"&&a.Length==2&&(a[1]=="1"||a[1]=="-1"))Move(a[1]=="1"?1:-1);
   else if(a[0]=="pin"&&e!=null){e.Pinned=!e.Pinned;SaveHistory();Publish();}
   else if(a[0]=="delete"&&e!=null)Delete(e);
   else if(a[0]=="clear")Clear();
   else if(a[0]=="toggle")ToggleMonitor();
   else if(a[0]=="config"&&a.Length==9){int n,k;if(int.TryParse(a[1],out n)&&int.TryParse(a[8],out k)){opt.Limit=Math.Max(5,Math.Min(100,n));SetMonitoring(a[2]=="1");opt.Office=a[3]=="1";opt.Restore=a[4]=="1";opt.Sound=a[5]=="1";opt.Hotkeys=a[6]=="1";opt.Numpad=a[7]=="1";opt.KeysMode=k==1?1:0;Trim();RegisterKeys();SaveConfig();SaveHistory();message="Settings saved";Publish();}}
  }catch{message="Command failed";}finally{lastCommand=Path.GetFileNameWithoutExtension(f);try{File.Delete(f);}catch{}try{Publish();}catch{}}}
 }
 const string RunKey=@"Software\Microsoft\Windows\CurrentVersion\Run", RunName="ABG Clipboard";
 string StartupCommand(){return "\""+Application.ExecutablePath+"\"";}
 bool StartupEnabled(){using(var k=Registry.CurrentUser.OpenSubKey(RunKey)){return k!=null&&string.Equals(k.GetValue(RunName) as string,StartupCommand(),StringComparison.OrdinalIgnoreCase);}}
 void SetStartup(bool enable){using(var k=Registry.CurrentUser.CreateSubKey(RunKey)){if(enable)k.SetValue(RunName,StartupCommand(),RegistryValueKind.String);else k.DeleteValue(RunName,false);}}
 Form settingsWindow, historyWindow;
 void OpenSettings(){
  if(settingsWindow!=null&&!settingsWindow.IsDisposed){settingsWindow.Activate();return;}
  var f=new Form{Text="ABG Clipboard — Settings",Icon=tray.Icon,ClientSize=new Size(360,306),FormBorderStyle=FormBorderStyle.FixedDialog,MaximizeBox=false,MinimizeBox=false,StartPosition=FormStartPosition.CenterScreen,Font=new Font("Segoe UI",9)};
  settingsWindow=f;
  var title=new Label{Text="ABG Clipboard",Font=new Font("Segoe UI",13,FontStyle.Bold),AutoSize=true,Location=new Point(16,13)};
  var startup=new CheckBox{Text="Start with Windows",AutoSize=true,Location=new Point(18,51)};
  try{startup.Checked=StartupEnabled();}catch{startup.Enabled=false;}
  var pause=new CheckBox{Text="Pause clipboard capture",Checked=!opt.Monitor,AutoSize=true,Location=new Point(18,79)};
  var quick=new CheckBox{Text="Enable Quick Paste",Checked=opt.QuickPaste,AutoSize=true,Location=new Point(18,107)};
  var shortcut=new ShortcutBox{ReadOnly=true,Location=new Point(18,137),Width=241};
  var reset=new Button{Text="Default",Location=new Point(265,136),Size=new Size(76,25)};
  var ctrl=new CheckBox{Text="Ctrl",AutoSize=true,Location=new Point(18,170)};
  var alt=new CheckBox{Text="Alt",AutoSize=true,Location=new Point(76,170)};
  var shift=new CheckBox{Text="Shift",AutoSize=true,Location=new Point(132,170)};
  var key=new ComboBox{DropDownStyle=ComboBoxStyle.DropDownList,Location=new Point(201,168),Width=140};
  foreach(int k in shortcutKeys)key.Items.Add(KeyLabel(k));
  var hint=new Label{Text="Press a shortcut above, or select its keys below it.",Location=new Point(18,200),Size=new Size(324,22)};
  var note=new Label{Text="Hotkeys: "+hotkeyStatus,Location=new Point(18,224),Size=new Size(324,40),AutoEllipsis=true};
  var ok=new Button{Text="Save",Location=new Point(184,267),Size=new Size(75,27)};
  var cancel=new Button{Text="Cancel",Location=new Point(265,267),Size=new Size(75,27),DialogResult=DialogResult.Cancel};
  Func<int> getMods=()=> (ctrl.Checked?2:0)|(alt.Checked?1:0)|(shift.Checked?4:0);
  Func<int> getKey=()=>key.SelectedIndex<0?(int)Keys.V:shortcutKeys[key.SelectedIndex];
  Action display=()=>{shortcut.Text=ShortcutLabel(getMods(),getKey());note.ForeColor=SystemColors.ControlText;note.Text=ValidShortcut(getMods(),getKey())?"Checked when you save.":"Choose Ctrl or Alt and a supported key.";};
  Action<int,int> setFields=(m,k)=>{ctrl.Checked=(m&2)!=0;alt.Checked=(m&1)!=0;shift.Checked=(m&4)!=0;key.SelectedIndex=Array.IndexOf(shortcutKeys,k);display();};
  ctrl.CheckedChanged+=(s,e)=>display();alt.CheckedChanged+=(s,e)=>display();shift.CheckedChanged+=(s,e)=>display();key.SelectedIndexChanged+=(s,e)=>display();
  shortcut.Recorded=setFields;reset.Click+=(s,e)=>setFields(5,(int)Keys.V);
  setFields(opt.QuickPasteMods,opt.QuickPasteKey);note.Text=opt.QuickPaste&&quickId==0?"Current shortcut unavailable. Choose another.":"Current shortcut: "+(opt.QuickPaste?ShortcutLabel(opt.QuickPasteMods,opt.QuickPasteKey):"Off");
  ok.Click+=(s,e)=>{
   int mods=getMods(),vk=getKey();string error;
   if(!ApplyQuick(quick.Checked,mods,vk,out error)){note.ForeColor=Color.Firebrick;note.Text=error+" Previous shortcut unchanged.";return;}
   try{opt.QuickPaste=quick.Checked;opt.QuickPasteMods=mods;opt.QuickPasteKey=vk;if(startup.Enabled)SetStartup(startup.Checked);SetMonitoring(!pause.Checked);RegisterKeys();SaveConfig();Publish();if(hotkeyStatus.StartsWith("Unavailable"))MessageBox.Show(f,hotkeyStatus,"ABG Clipboard");f.Close();}catch(Exception ex){MessageBox.Show(f,"Could not save settings: "+ex.Message,"ABG Clipboard");}
  };
  cancel.Click+=(s,e)=>f.Close();
  f.FormClosed+=(s,e)=>{if(settingsWindow==f)settingsWindow=null;};
  f.Controls.AddRange(new Control[]{title,startup,pause,quick,shortcut,reset,ctrl,alt,shift,key,hint,note,ok,cancel});f.AcceptButton=ok;f.CancelButton=cancel;f.Show();f.Activate();
 }
 string SearchText(Entry e){return (e.Text??"")+" "+(e.Paths==null?"":string.Join(" ",e.Paths))+" "+e.Kind+" "+Preview(e);}
 void OpenHistory(bool quick){
  IntPtr target=quick?GetForegroundWindow():IntPtr.Zero;uint pid;GetWindowThreadProcessId(target,out pid);if(pid==(uint)Process.GetCurrentProcess().Id)target=IntPtr.Zero;
  if(historyWindow!=null&&!historyWindow.IsDisposed){historyWindow.Close();}
  var f=new Form{Text=quick?"ABG Clipboard — Quick Paste":"ABG Clipboard — History",Icon=tray.Icon,ClientSize=new Size(420,385),MinimumSize=new Size(435,420),StartPosition=quick?FormStartPosition.Manual:FormStartPosition.CenterScreen,Font=new Font("Segoe UI",9),TopMost=quick,KeyPreview=true};
  historyWindow=f;
  if(quick){var p=Cursor.Position;var area=Screen.FromPoint(p).WorkingArea;f.Location=new Point(Math.Max(area.Left,Math.Min(p.X,area.Right-f.Width)),Math.Max(area.Top,Math.Min(p.Y,area.Bottom-f.Height)));}
  var search=new TextBox{Location=new Point(12,12),Width=396,Anchor=AnchorStyles.Top|AnchorStyles.Left|AnchorStyles.Right};
  var list=new ListBox{Location=new Point(12,43),Size=new Size(396,205),Anchor=AnchorStyles.Top|AnchorStyles.Bottom|AnchorStyles.Left|AnchorStyles.Right,IntegralHeight=false};
  var preview=new PictureBox{Location=new Point(12,255),Size=new Size(110,72),SizeMode=PictureBoxSizeMode.Zoom,Anchor=AnchorStyles.Bottom|AnchorStyles.Left};
  var detail=new Label{Location=new Point(132,255),Size=new Size(276,72),Anchor=AnchorStyles.Bottom|AnchorStyles.Left|AnchorStyles.Right,AutoEllipsis=true};
  var action=new Button{Text=quick?"Paste":"Copy",Location=new Point(252,349),Size=new Size(75,28),Anchor=AnchorStyles.Bottom|AnchorStyles.Right};
  var deleteButton=new Button{Text="Delete",Location=new Point(171,349),Size=new Size(75,28),Anchor=AnchorStyles.Bottom|AnchorStyles.Right};
  var close=new Button{Text="Close",Location=new Point(333,349),Size=new Size(75,28),Anchor=AnchorStyles.Bottom|AnchorStyles.Right,DialogResult=DialogResult.Cancel};
  var status=new Label{Text=quick?"Enter to paste • Esc to close":"Enter to copy • Esc to close",Location=new Point(12,329),Size=new Size(396,18),Anchor=AnchorStyles.Bottom|AnchorStyles.Left|AnchorStyles.Right,AutoEllipsis=true};
  var shown=new List<Entry>();
  Action updatePreview=()=>{if(preview.Image!=null){var old=preview.Image;preview.Image=null;old.Dispose();}var entry=list.SelectedIndex>=0&&list.SelectedIndex<shown.Count?shown[list.SelectedIndex]:null;action.Enabled=deleteButton.Enabled=entry!=null;if(entry==null){detail.Text="No matching items";return;}detail.Text=entry.Kind=="Files"?string.Join(Environment.NewLine,entry.Paths):entry.Kind=="Text"?(entry.Text??Preview(entry)):"Image";if(entry.Kind=="Image"){try{using(var ms=new MemoryStream(Convert.FromBase64String(entry.Png)))using(var im=Image.FromStream(ms)){double scale=Math.Min(1.0,Math.Min(180.0/im.Width,120.0/im.Height));preview.Image=new Bitmap(im,Math.Max(1,(int)(im.Width*scale)),Math.Max(1,(int)(im.Height*scale)));}}catch{}}};
  Action refresh=()=>{string keep=list.SelectedIndex>=0&&list.SelectedIndex<shown.Count?shown[list.SelectedIndex].Id:selected;var next=items.Where(x=>SearchText(x).IndexOf(search.Text,StringComparison.OrdinalIgnoreCase)>=0).ToList();if(shown.Select(x=>x.Id).SequenceEqual(next.Select(x=>x.Id))&&list.Items.Count==next.Count)return;list.BeginUpdate();try{list.Items.Clear();shown=next;foreach(var entry in shown)list.Items.Add((entry.Pinned?"★ ":"")+"["+entry.Kind+"] "+Preview(entry));int idx=shown.FindIndex(x=>x.Id==keep);if(shown.Count>0)list.SelectedIndex=idx>=0?idx:0;}finally{list.EndUpdate();}updatePreview();};
  Action activate=()=>{if(list.SelectedIndex<0||list.SelectedIndex>=shown.Count)return;var entry=items.FirstOrDefault(x=>x.Id==shown[list.SelectedIndex].Id);if(entry==null){refresh();return;}if(!TryActivate(entry,false)){Publish();status.Text=message;return;}Publish();uint seq=lastSeq;f.Close();if(quick)PasteBack(target,seq);};
  Action remove=()=>{
   int index=list.SelectedIndex;if(index<0||index>=shown.Count)return;
   string id=shown[index].Id;var entry=items.FirstOrDefault(x=>x.Id==id);
   if(entry==null){refresh();return;}
   // Use exactly the same clipboard-safe deletion path as the gadget.
   try{Delete(entry);}catch(Exception){message="History update failed";}
   bool removed=!items.Any(x=>x.Id==id);
   refresh();
   if(removed&&list.Items.Count>0)list.SelectedIndex=Math.Min(index,list.Items.Count-1);
   status.Text=removed?(message=="History save failed"||message=="History update failed"?message:"Item deleted"):message;
   updatePreview();
  };
  deleteButton.Click+=(s,e)=>remove();
  close.Click+=(s,e)=>f.Close();
  search.TextChanged+=(s,e)=>refresh();list.SelectedIndexChanged+=(s,e)=>updatePreview();list.DoubleClick+=(s,e)=>activate();action.Click+=(s,e)=>activate();
  f.KeyDown+=(s,e)=>{if(e.KeyCode==Keys.Enter&&(search.Focused||list.Focused)){e.SuppressKeyPress=true;activate();}else if(e.KeyCode==Keys.Delete&&list.Focused){e.SuppressKeyPress=true;remove();}else if(search.Focused&&(e.KeyCode==Keys.Down||e.KeyCode==Keys.Up)&&list.Items.Count>0){list.SelectedIndex=Math.Max(0,Math.Min(list.Items.Count-1,list.SelectedIndex+(e.KeyCode==Keys.Down?1:-1)));e.SuppressKeyPress=true;}};
  var poll=new Timer{Interval=400};poll.Tick+=(s,e)=>refresh();f.FormClosed+=(s,e)=>{poll.Stop();poll.Dispose();if(preview.Image!=null)preview.Image.Dispose();if(historyWindow==f)historyWindow=null;};f.Controls.AddRange(new Control[]{search,list,preview,detail,deleteButton,action,close,status});f.AcceptButton=action;f.CancelButton=close;refresh();updatePreview();f.Show();f.Activate();search.Focus();poll.Start();
 }
 void PasteBack(IntPtr target,uint seq){
  if(target==IntPtr.Zero||!IsWindow(target)){tray.ShowBalloonTip(2000,"ABG Clipboard","Copied. Press Ctrl+V in the destination.",ToolTipIcon.Info);return;}
  SetForegroundWindow(target);int tries=0;var t=new Timer{Interval=50};
  t.Tick+=(s,e)=>{bool focused=GetForegroundWindow()==target;bool released=(GetAsyncKeyState((int)Keys.ControlKey)&0x8000)==0&&(GetAsyncKeyState((int)Keys.Menu)&0x8000)==0&&(GetAsyncKeyState((int)Keys.ShiftKey)&0x8000)==0&&(GetAsyncKeyState((int)Keys.Return)&0x8000)==0;
   if(focused&&released&&GetClipboardSequenceNumber()==seq){t.Stop();t.Dispose();try{SendKeys.SendWait("^v");}catch{tray.ShowBalloonTip(2000,"ABG Clipboard","Copied. Press Ctrl+V manually.",ToolTipIcon.Info);}return;}
   if(++tries>=12||GetClipboardSequenceNumber()!=seq){t.Stop();t.Dispose();tray.ShowBalloonTip(2000,"ABG Clipboard","Automatic paste canceled. Check the clipboard.",ToolTipIcon.Info);}
  };t.Start();
 }
 DateTime lastPublish=DateTime.MinValue;
 string Preview(Entry e){if(e.Kind=="Image")return "Image";if(e.Kind=="Files"){var first=e.Paths[0];string n=Path.GetFileName(first.TrimEnd('\\','/'));return (string.IsNullOrEmpty(n)?first:n)+(e.Paths.Length>1?" +"+(e.Paths.Length-1):"");}var s=(e.Text??"(Formatted text)").Replace("\r"," ").Replace("\n"," ").Replace("\t"," ");return s.Length>300?s.Substring(0,300):s;}
 void Thumbnail(Entry e){if(e.Kind!="Image")return;string dest=FileAt("thumb-"+e.Id+".png");if(File.Exists(dest))return;try{using(var ms=new MemoryStream(Convert.FromBase64String(e.Png)))using(var im=Image.FromStream(ms)){double scale=Math.Min(1.0,Math.Min(180.0/im.Width,100.0/im.Height));using(var b=new Bitmap(im,Math.Max(1,(int)(im.Width*scale)),Math.Max(1,(int)(im.Height*scale))))b.Save(dest,ImageFormat.Png);}}catch{}}
 void Publish(){lastPublish=DateTime.UtcNow;var current=items.FirstOrDefault(x=>x.Id==selected);if(current!=null)Thumbnail(current);
  var active=new HashSet<string>(items.Select(x=>"thumb-"+x.Id+".png"));foreach(var f in Directory.GetFiles(root,"thumb-*.png"))if(!active.Contains(Path.GetFileName(f)))try{File.Delete(f);}catch{}
  var state=new{online=true,stamp=(long)(DateTime.UtcNow-new DateTime(1970,1,1)).TotalMilliseconds,protocol=4,ack=lastCommand,selected=selected,items=items.Select(x=>new{id=x.Id,kind=x.Kind,preview=Preview(x),pin=x.Pinned}).ToArray(),config=opt,message=message,hotkeys=hotkeyStatus};
  Atomic("state.json",Encoding.Unicode.GetBytes("\uFEFF"+json.Serialize(state)));
 }
 void Atomic(string name,byte[] bytes){string p=FileAt(name),tmp=p+".tmp";File.WriteAllBytes(tmp,bytes);if(File.Exists(p))File.Replace(tmp,p,null);else File.Move(tmp,p);}
 void SaveConfig(){Atomic("options.json",Encoding.UTF8.GetBytes(json.Serialize(opt)));}
 void SaveHistory(){try{if(!opt.Restore){if(File.Exists(FileAt("history.bin")))File.Delete(FileAt("history.bin"));return;}Atomic("history.bin",ProtectedData.Protect(Encoding.UTF8.GetBytes(json.Serialize(items)),null,DataProtectionScope.CurrentUser));}catch{message="History save failed";}}
 void LoadConfig(){try{if(File.Exists(FileAt("options.json")))opt=json.Deserialize<Options>(File.ReadAllText(FileAt("options.json")));if(!ValidShortcut(opt.QuickPasteMods,opt.QuickPasteKey)){opt.QuickPasteMods=5;opt.QuickPasteKey=(int)Keys.V;}opt.Limit=Math.Max(5,Math.Min(100,opt.Limit));if(opt.Restore&&File.Exists(FileAt("history.bin"))){var list=json.Deserialize<List<Entry>>(Encoding.UTF8.GetString(ProtectedData.Unprotect(File.ReadAllBytes(FileAt("history.bin")),null,DataProtectionScope.CurrentUser)));if(list!=null)items.AddRange(list.Where(x=>x!=null&&System.Text.RegularExpressions.Regex.IsMatch(x.Id??"","^[0-9a-f]{32}$")));Trim();selected="";}}catch{message="History could not load";}}
 void CleanTransient(){foreach(var pattern in new[]{"*.cmd","*.tmp","thumb-*.png","state.json"})foreach(var f in Directory.GetFiles(root,pattern))try{File.Delete(f);}catch{}}
 protected override void OnFormClosing(FormClosingEventArgs e){if(!exiting&&e.CloseReason==CloseReason.UserClosing){e.Cancel=true;return;}timer.Stop();UnregisterHotKey(Handle,30);UnregisterHotKey(Handle,31);RemoveClipboardFormatListener(Handle);for(int i=1;i<=19;i++)UnregisterHotKey(Handle,i);tray.Visible=false;tray.Dispose();CleanTransient();base.OnFormClosing(e);}
 [STAThread] public static void Main(){bool first;using(var mutex=new System.Threading.Mutex(true,"Local\\ABGClipboard2",out first)){if(!first){MessageBox.Show("ABG Clipboard is already running.");return;}Application.EnableVisualStyles();Application.SetCompatibleTextRenderingDefault(false);try{Application.Run(new Engine());}catch(Exception e){MessageBox.Show("ABG Clipboard could not start: "+e.Message);}}}
}
