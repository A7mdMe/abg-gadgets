const fs=require('fs'),vm=require('vm'),assert=require('assert');
let nodes={};function node(){return {style:{},children:[],innerText:'',options:{add(){}},appendChild(n){this.children.push(n);this.firstChild=this.children[0];},removeChild(n){this.children.splice(this.children.indexOf(n),1);this.firstChild=this.children[0]||null;}}}
let ctx={document:{body:node(),getElementById(id){return nodes[id]||(nodes[id]=node());},getElementsByTagName(){return [];},createElement:node},window:{event:{}},setInterval(){},setTimeout(fn){fn();}};
vm.createContext(ctx);vm.runInContext(fs.readFileSync(require('path').join(__dirname,'src/palette.js'),'utf8')+fs.readFileSync(require('path').join(__dirname,'src/ui.js'),'utf8'),ctx);
const ids=['a','b','c'].map(x=>x.repeat(32));const cfg={Monitor:true,Limit:50,Office:true,Restore:false,Sound:false,Hotkeys:false,Numpad:false,KeysMode:0};
let snap={protocol:4,ack:'',stamp:Date.now(),selected:ids[0],items:ids.map((id,i)=>({id,kind:'Text',preview:'item '+i,pin:false})),config:cfg,message:'Captured',hotkeys:'Off'};
ctx.read=(name)=>name==='state.json'?JSON.stringify(snap):'';let writes=[];ctx.write=(n,d)=>writes.push([n.replace('.tmp',''),d]);ctx.fs={BuildPath:(p,n)=>p+'/'+n,MoveFile(){},FileExists(){return false;}};
ctx.init();assert.equal(nodes.summary.innerText,'item 0');assert.equal(nodes.footer.innerText,'Ready | 3/50');
ctx.move(1);assert.equal(writes.at(-1)[1],'move|1');assert.equal(ctx.selected,ids[0]);assert.equal(nodes.footer.innerText,'Applying...');ctx.tick();assert.equal(ctx.selected,ids[0]);
snap.selected=ids[1];snap.ack=writes.at(-1)[0];snap.message='Paste ready';ctx.tick();assert.equal(ctx.selected,ids[1]);assert.equal(nodes.summary.innerText,'item 1');assert.equal(nodes.footer.innerText,'Ready | 3/50');
ctx.act('delete');assert.equal(writes.at(-1)[1],'delete|'+ids[1]);assert.equal(ctx.selected,ids[1]);snap.selected=ids[2];snap.items.splice(1,1);snap.ack=writes.at(-1)[0];ctx.tick();assert.equal(nodes.summary.innerText,'item 2');assert.equal(nodes.footer.innerText,'Ready | 2/50');
ctx.selectItem(ids[0]);assert.equal(writes.at(-1)[1],'select|'+ids[0]);snap.ack=writes.at(-1)[0];snap.message='Copy failed';ctx.tick();assert.equal(ctx.selected,ids[2]);assert.equal(nodes.footer.innerText,'Copy failed');
snap.selected='';snap.message='Reading clipboard';ctx.tick();assert.equal(nodes.summary.innerText,'Select an item');assert.equal(nodes.footer.innerText,'Select | 2/50');
snap.items=[];snap.message='Cleared';ctx.tick();assert.equal(nodes.footer.innerText,'Empty | 0/50');
snap.protocol=3;ctx.tick();assert.equal(nodes.footer.innerText,'Update helper');assert.equal(nodes.summary.innerText,'Update ABG engine');assert.equal(ctx.send('clear'),false);
console.log('PASS: engine-authoritative selection, pending ack, delete successor, failed activation, empty state, old engine guard');
