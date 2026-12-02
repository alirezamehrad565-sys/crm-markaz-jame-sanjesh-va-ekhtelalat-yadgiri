const fs = require('fs');
const p = '/home/z/my-project/scripts/design-contest/entry-6.html';
let html = fs.readFileSync(p, 'utf8');
const css = html.match(/<style>([\s\S]*?)<\/style>/)[1];
let out = [];
let buf = [];
for (const line of css.split('\n')) {
  const t = line.trim();
  if (!t) continue;
  buf.push(t);
  if (t.endsWith('{')) continue;
  if (t.endsWith('}')) {
    out.push(buf.join(' '));
    buf = [];
  }
}
html = html.replace(/<style>[\s\S]*?<\/style>/, '<style>\n' + out.join('\n') + '\n</style>');
const js = html.match(/<script>([\s\S]*?)<\/script>/)[1];
html = html.replace(/<script>[\s\S]*?<\/script>/, '<script>\n' + js.split('\n').filter(l => l.trim() !== '').join('\n') + '\n</script>');
fs.writeFileSync(p, html);
console.log('lines:', html.split('\n').length);
