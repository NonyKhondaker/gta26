const M = require('./model.js');
const pick = a => a[Math.floor(Math.random() * a.length)];
const N = +process.argv[2] || 20000;
const counts = {}; const byTeam = {}; const bad = {};
const flag = (k, s) => { bad[k] = bad[k] || { n: 0, ex: null }; bad[k].n++; bad[k].ex = bad[k].ex || { team: s.team0, f: s.funding, spec: s.spec, ch: s.choices, cond: M.condition(s), buzz: s.buzz, rev: s.review, ratio: +s.ratio.toFixed(2), e: s.ending }; };
const OPTS = { great: ['sequel', 'newip', 'expansion'], mixed: ['fix', 'expansion', 'sequel'], bad: ['fix', 'blame', 'dlc'] };
let gta = 0, gtaHit = 0;
for (let i = 0; i < N; i++) {
  const s = M.newState();
  const zone = pick(['small', 'mid', 'big']);
  const team = zone === 'small' ? 5 + Math.floor(Math.random() * 56) : zone === 'mid' ? 61 + Math.floor(Math.random() * 90) : 151 + Math.floor(Math.random() * 150);
  M.found(s, 'X', team, pick(['pub', 'self']));
  M.pitch(s, { gfx: pick(['2d', '3d', 'open']), len: pick(['short', 'std', 'long']), voice: pick(['text', 'voice']), online: pick(['solo', 'coop', 'live']) }, pick(['one', 'cos', 'box']));
  M.showcase(s, pick(['honest', 'polish', 'fake']));
  if (!s.ended) M.squeeze(s, pick(['layoff', 'shrink', 'paycut']));
  if (!s.ended) M.holiday(s, M.condition(s) >= 95 ? pick(['ship', 'delay']) : pick(['ship', 'push', 'delay']));
  if (!s.ended) { M.launchResults(s); M.respond(s, pick(OPTS[M.reception(s)])); }
  if (M.cashLeft(s) < -1) flag('money below zero before the ending', Object.assign(s, { ratio: 0 }));
  const e = M.finalize(s);
  counts[e] = (counts[e] || 0) + 1;
  const k = zone + '/' + s.size;
  byTeam[k] = byTeam[k] || {}; byTeam[k][e] = (byTeam[k][e] || 0) + 1;
  const cond = M.condition(s);
  // consistency checks
  if (['sequel', 'hit', 'next'].includes(e) && (cond < 75 || s.review < 75)) flag('success with a poor game', s);
  if (['sequel', 'hit', 'next'].includes(e) && s.ratio < 1) flag('success without profit', s);
  if (['broken'].includes(e) && cond >= 60) flag('broken but finished', s);
  if (!s.ended && cond >= 90 && s.review < 75 && !s.fake && s.money !== 'box' && s.morale >= 40) flag('finished game, poor reviews', s);
  if (!s.ended && cond < 60 && s.review >= 70) flag('unfinished game, good reviews', s);
  if (e === 'loved' && s.review < 80) flag('loved without good reviews', s);
  if (s.ratio >= 1 && !s.ended && ['broken', 'shutdown', 'loved'].includes(e)) flag('closed despite profit', s);
  if (!s.ended && cond >= 90 && ['loved', 'downsized', 'shutdown'].includes(e) && !s.salesWhy && !s.thin) flag('good game flopped, no reason given', s);
  // GTA-style bet: big team, biggest game, delayed, honest marketing
  if (s.team0 > 150 && s.spec.gfx === 'open' && s.spec.voice === 'voice' && s.choices.holiday === 'delay' && s.choices.showcase !== 'fake') { gta++; if (e === 'hit') gtaHit++; }
}
console.log('Overall:'); for (const [k, v] of Object.entries(counts).sort((a, b) => b[1] - a[1])) console.log(k.padEnd(10), (100 * v / N).toFixed(1) + '%');
console.log('\nBy team zone / game size:');
for (const [k, v] of Object.entries(byTeam).sort()) { const t = Object.values(v).reduce((a, b) => a + b, 0); console.log(k.padEnd(16), Object.entries(v).sort((a, b) => b[1] - a[1]).map(([e, c]) => e + ' ' + Math.round(100 * c / t) + '%').join(', ')); }
console.log('\nBig delayed open-world bets:', gta, 'record breakers:', gtaHit, gta ? (100 * gtaHit / gta).toFixed(0) + '%' : '');
console.log('\nConsistency problems:'); if (!Object.keys(bad).length) console.log('none');
for (const [k, v] of Object.entries(bad)) console.log(k, v.n, JSON.stringify(v.ex));
