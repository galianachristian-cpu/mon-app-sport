#!/usr/bin/env node
/* Carte du code de index.html : sections, sous-sections et fonctions, pour s'orienter sans relire tout le fichier.
   node tools/carte.cjs          → régénère docs/CARTE.md
   node tools/carte.cjs --check  → échoue si docs/CARTE.md n'est plus à jour (utilisé par tests/smoke.cjs) */
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'), SRC = path.join(ROOT, 'index.html'), OUT = path.join(ROOT, 'docs', 'CARTE.md');

function build(){
  const L = fs.readFileSync(SRC, 'utf8').split('\n'), secs = [];
  let cur = { titre: 'Début du fichier (HTML et CSS)', ligne: 1, subs: [], fns: [] }; secs.push(cur);
  const FN = /^(?:async\s+)?function\s+([\w$]+)\s*\(|^(?:const|let)\s+([\w$]+)\s*=\s*(?:async\s+)?(?:\([^)]*\)|[\w$]+)\s*=>/;
  for (let i = 0; i < L.length; i++){
    const l = L[i];
    if (/^\s*\/\*\s*={10,}\s*$/.test(l) && L[i + 1] !== undefined){ /* grande section : /* ===== \n   TITRE \n   ===== *\/ */
      const t = L[i + 1].trim().replace(/\s*\*\/\s*$/, ''); if (t && !/^=+$/.test(t)){ cur = { titre: t, ligne: i + 2, subs: [], fns: [] }; secs.push(cur); } continue; }
    const sub = /^\s*\/\*\s*-{6,}\s*(.+?)\s*-{6,}/.exec(l);
    if (sub){ cur.subs.push(sub[1].replace(/\s*\*\/\s*$/, '').slice(0, 110)); continue; }
    const m = FN.exec(l); if (m) cur.fns.push(m[1] || m[2]);
  }
  const nf = secs.reduce((a, s) => a + s.fns.length, 0);
  let md = `# Carte du code de index.html\n\n_Générée par \`node tools/carte.cjs\`, ne pas modifier à la main. ${secs.length} sections, ${nf} fonctions. Les numéros de ligne sont ceux du début de chaque section._\n\n`;
  md += secs.map(s => `## ${s.titre} · ligne ${s.ligne}\n` + (s.subs.length ? s.subs.map(x => `- ${x}\n`).join('') : '') + (s.fns.length ? `\nFonctions : ${s.fns.map(f => '`' + f + '`').join(', ')}\n` : '')).join('\n');
  return md;
}
if (require.main === module){
  const md = build();
  if (process.argv.includes('--check')){
    const cur = fs.existsSync(OUT) ? fs.readFileSync(OUT, 'utf8') : '';
    if (cur !== md){ console.error('docs/CARTE.md n’est plus à jour : lance « node tools/carte.cjs »'); process.exit(1); }
    console.log('Carte du code à jour');
  } else { fs.mkdirSync(path.dirname(OUT), { recursive: true }); fs.writeFileSync(OUT, md); console.log('docs/CARTE.md écrit'); }
}
module.exports = { build, OUT };
