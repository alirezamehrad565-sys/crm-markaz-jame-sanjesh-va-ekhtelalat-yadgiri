const fs=require('fs');
const p='/home/z/my-project/scripts/design-contest/entry-2.html';
const html=fs.readFileSync(p,'utf8');
const m=html.match(/<script>([\s\S]*?)<\/script>/);
if(!m){console.log('NO SCRIPT');process.exit(1)}
const js=m[1];
const lines=html.split('\n').length;
const bad=html.match(/<!--[\s\S]*?-->|\/\/[^\n]*/);
try{new Function(js);console.log('JS SYNTAX OK')}catch(e){console.log('JS ERROR:',e.message);process.exit(1)}
console.log('total lines:',lines,'| script lines:',js.split('\n').length);
console.log('comments:',bad?bad[0].slice(0,60):'none');
console.log('external refs:',/https?:\/\//.test(html)?'FOUND':'none');
for(const t of ['lorem','متن نمونه','TODO','XXX','undefined']) if(html.includes(t)) console.log('placeholder hit:',t);
console.log('buttons with data-act:',(html.match(/data-act=/g)||[]).length);
