// Game model for Gamedevs Trynnabe Alive XXVI. Pure functions, no DOM.
// All tuning values are design estimates; see the concept doc.
const M = (() => {
  const COST = 10000;                 // $ per person per month
  const PER_COPY = 25;                // $ earned per copy (average, for display)
  const PRICE = { indie: 20, aa: 30, aaa: 45 }; // $ the studio keeps per copy, by game size
  // Game spec -> work (person-months) and sales ceiling (copies). Multipliers follow HushCrasher
  // where it has them (3D +32%, double length +24%, voice +70%, multiplayer +20%); the rest are design estimates.
  const SPEC = {
    gfx: { '2d': [1, 1], '3d': [1.32, 1.6], open: [3, 3.2] },
    len: { short: [0.7, 0.8], std: [1, 1], long: [1.24, 1.15] },
    voice: { text: [1, 1], voice: [1.7, 1.15] },
    online: { solo: [1, 1], coop: [1.2, 1.2], live: [1.2, 1.6] }
  };
  const specWork = sp => 330 * SPEC.gfx[sp.gfx][0] * SPEC.len[sp.len][0] * SPEC.voice[sp.voice][0] * SPEC.online[sp.online][0];
  const specCeil = sp => 720000 * SPEC.gfx[sp.gfx][1] * SPEC.len[sp.len][1] * SPEC.voice[sp.voice][1] * SPEC.online[sp.online][1];
  const scopeOf = w => w < 520 ? 'indie' : w < 1250 ? 'aa' : 'aaa';
  const WORK = { indie: 330, aa: 1000, aaa: 2500 };
  const MARKET = 0.85;                // 2025 market climate
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  // How much reviews move sales: a broken game sells almost nothing, a great one sells past its plan.
  const REVIEW_CURVE = [[0, 0.02], [40, 0.05], [60, 0.25], [70, 0.55], [80, 0.9], [90, 1.2], [100, 1.5]];
  const reviewMult = r => {
    for (let i = 1; i < REVIEW_CURVE.length; i++) {
      const [x1, y1] = REVIEW_CURVE[i], [x0, y0] = REVIEW_CURVE[i - 1];
      if (r <= x1) return y0 + (y1 - y0) * (r - x0) / (x1 - x0);
    }
    return 1.5;
  };

  function newState(seed) {
    return {
      name: 'Untitled Studio', team0: 30, team: 30, funding: 'pub',
      size: null, money: null, choices: {},
      morale: 75, buzz: 10, profile: 0, anti: 0, locked: false, patience: 60,
      done: 0, work: 0, month: 0, cash: 0, budget: 0, spent: 0, fake: false,
      laidOff: 0, quit: 0, ended: null, log: [], seed: seed || 1
    };
  }
  const rate = s => {
    let r = s.team / (1 + s.team / 150);
    if (s.morale < 40) r *= 0.8;
    return r * (s.skill || 1);
  };
  // How much each role carries the actual building of the game. Hidden from the player.
  const ROLE_W = { Programmer: 1.6, 'Tech artist': 1.4, 'Level designer': 1.3, 'Game designer': 1.2, 'QA tester': 1.1, Animator: 1.1, Artist: 1, 'UI artist': 1, 'Sound designer': 0.9, Writer: 0.9, Producer: 0.5, 'Community manager': 0.4 };
  const monthly = s => s.team * COST * (s.funding === 'self' ? 0.78 : 1);
  const condition = s => s.work ? clamp(Math.round(100 * s.done / s.work), 0, 100) : 0;
  const monthsToFinish = s => {
    const left = Math.max(0, s.work * 0.95 - s.done);
    return left / Math.max(rate(s), 0.1);
  };
  // Money the studio can still spend: its own savings, or what is left of the publisher's budget.
  const cashLeft = s => s.funding === 'self' ? s.cash : s.budget - s.spent;
  const moneyLeft = s => Math.max(0, Math.floor(cashLeft(s) / Math.max(monthly(s), 1)));
  const tier = s => {
    const p = s.profile;
    if (s.locked) return 'Irredeemable';
    if (p >= 60) return "Players' Favorite";
    if (p >= 20) return 'Respected';
    if (p > -20) return 'Neutral';
    return 'Questionable';
  };
  const profileMult = s => ({ "Players' Favorite": 1.3, Respected: 1.1, Neutral: 1, Questionable: 0.85, Irredeemable: 0.6 })[tier(s)];
  const buzzTick = s => ({ "Players' Favorite": 5, Respected: 3, Neutral: 0, Questionable: -3, Irredeemable: -8 })[tier(s)];

  // reactions: list of [audience, positive?]
  function gamers(s, delta, out, anti) {
    if (delta > 0) {
      if (s.locked) delta = 0;
      else if (s.profile < 0) delta *= 1.5;
    }
    if (anti) s.anti++;
    s.profile = clamp(s.profile + delta, -100, 100);
    if (s.profile <= -60 && s.anti >= 3) s.locked = true;
    if (delta > 0) out.push(['gamers', true]);
    if (delta < 0 || anti) out.push(['gamers', false]);
  }
  function corp(s, d, out) { s.patience = clamp(s.patience + d, 0, 100); if (d) out.push(['corp', d > 0]); }
  function team(s, d, out) { s.morale = clamp(s.morale + d, 0, 100); if (d) out.push(['team', d > 0]); }
  function buzz(s, d) { s.buzz = clamp(s.buzz + d, 0, 100); }

  function work(s, months, boost) {
    s.done += rate(s) * months * (boost || 1);
    const c = monthly(s) * months;
    s.spent += c;
    if (s.funding === 'self') s.cash -= c;
    s.month += months;
  }
  function quitIfBroken(s) {
    if (s.morale < 30) {
      const q = Math.max(1, Math.round(s.team * 0.1));
      s.team -= q; s.quit += q;
      return q;
    }
    return 0;
  }
  // Only a publisher can cancel your game: that is the price of their money.
  const canCancel = s => s.funding === 'pub';

  // --- decisions -----------------------------------------------------------
  function found(s, name, teamSize, funding) {
    const out = [];
    s.name = (name || '').trim() || 'Untitled Studio';
    s.team0 = s.team = teamSize;
    s.funding = funding;
    s.choices.team = teamSize <= 60 ? 'small' : teamSize <= 150 ? 'midteam' : 'bigteam';
    s.choices.funding = funding;
    if (funding === 'pub') { s.patience = 55; corp(s, 5, out); s.budget = teamSize * COST * 36; }
    else { s.patience = 70; team(s, 5, out); s.cash = savings(teamSize); }
    if (teamSize > 150) { corp(s, 5, out); team(s, -5, []); }
    return out;
  }
  const publisherBudget = n => n * COST * 36;
  const savings = n => n * COST * 0.78 * 39;
  function pitch(s, spec, money) {
    const a = pitchSpec(s, spec), b = pitchMoney(s, money);
    return dedupe(a.concat(b));
  }
  // months this team needs for a spec (for live feedback while choosing)
  function specMonths(s, spec) { const w = specWork(spec); return w / Math.max(rate(s), 0.1); }
  function specOutlook(s, spec) {
    const months = specMonths(s, spec), size = scopeOf(specWork(spec));
    const cost = monthly(s) * Math.min(Math.max(months, 30), 48);
    const earn = specCeil(spec) * 0.72 * MARKET * PRICE[size];  // a well-reviewed game with average buzz
    return { months, size, cost, earn, late: months > moneyLeft(s), costly: earn < cost };
  }
  function pitchSpec(s, spec) {
    const out = [];
    s.spec = Object.assign({}, spec); s.work = specWork(spec); s.ceil = specCeil(spec);
    s.size = scopeOf(s.work); s.online = spec.online;
    s.choices.size = s.size; s.choices.spec = s.spec;
    if (s.size === 'indie') { team(s, 5, out); corp(s, -10, out); buzz(s, 5); }
    if (s.size === 'aa') { buzz(s, 15); }
    if (s.size === 'aaa') { corp(s, 15, out); buzz(s, 30); }
    if (spec.online === 'live') { corp(s, 5, out); buzz(s, 5); }
    const m = specMonths(s, spec); s.strain = m;
    if (m > 48) team(s, -10, out); else if (m <= 36) team(s, 5, out);
    return dedupe(out);
  }
  function pitchMoney(s, money) {
    const out = [];
    s.money = money; s.choices.money = money;
    if (money === 'one') { gamers(s, 10, out); corp(s, -10, out); }
    if (money === 'cos') { corp(s, 5, out); }
    if (money === 'box') { corp(s, 15, out); gamers(s, -25, out, true); buzz(s, -5); }
    buzz(s, buzzTick(s));
    work(s, 12);
    return dedupe(out);
  }
  function showcase(s, opt) {
    const out = [];
    s.choices.showcase = opt;
    if (opt === 'honest') { gamers(s, 10, out); corp(s, -10, out); buzz(s, 10); }
    if (opt === 'polish') { corp(s, 10, out); team(s, -25, out); buzz(s, 25); s.done = Math.max(0, s.done - 0.05 * s.work); quitIfBroken(s); }
    if (opt === 'fake') { corp(s, 15, out); out.push(['gamers', true]); team(s, -10, out); buzz(s, 35); s.fake = true; }
    buzz(s, buzzTick(s));
    work(s, 12);
    buzz(s, -5);
    return dedupe(out);
  }
  function squeeze(s, opt, roles) {
    const out = [];
    s.choices.squeeze = opt;
    const pct = s.team > 150 ? 0.3 : 0.2;
    if (opt === 'layoff') {
      const n = Math.max(1, Math.round(s.team * pct));
      s.team -= n; s.laidOff += n;
      corp(s, 15, out); team(s, -25, out); buzz(s, -3);
      // losing the people who build the game slows everything after; losing overhead barely does
      const mix = roles && roles.length ? roles.reduce((a, r) => a + (ROLE_W[r] || 1), 0) / roles.length : 1.05;
      s.layoffMix = mix;
      s.skill = clamp((s.skill || 1) * (1 - 0.45 * (mix - 1)), 0.7, 1.12);
      s.done = Math.max(0, s.done - s.work * 0.08 * Math.max(0, mix - 1)); // their unfinished work and know-how leave with them
    }
    if (opt === 'shrink') { s.work *= 0.75; s.ceilMult = 0.8; team(s, 5, out); corp(s, -10, out); }
    if (opt === 'paycut') {
      gamers(s, 10, out); team(s, 10, out); corp(s, -25, out);
      if (s.funding === 'self') s.cash += 3 * monthly(s); else s.budget += 3 * monthly(s);
    }
    buzz(s, buzzTick(s));
    if (canCancel(s) && ((s.patience < 35 && condition(s) < 60) || s.patience < 10)) { s.ended = 'cancelled'; return dedupe(out); }
    work(s, 10);
    buzz(s, -5);
    return dedupe(out);
  }
  function delayMonths(s) {
    return clamp(Math.ceil(monthsToFinish(s)), 3, 12);
  }
  const delayCost = s => monthly(s) * (delayMonths(s) + 2);
  function holiday(s, opt) {
    const out = [];
    s.choices.holiday = opt;
    if (opt === 'ship') { corp(s, 10, out); team(s, -5, []); work(s, 2); buzz(s, 10); s.holidaySale = true; }
    if (opt === 'push') { corp(s, 10, out); team(s, -30, out); work(s, 2, 1.8); quitIfBroken(s); buzz(s, 10); s.holidaySale = true; }
    if (opt === 'delay') {
      const d = delayMonths(s), need = delayCost(s);
      s.delay = d; if (condition(s) >= 95) s.polish = true;
      gamers(s, 15, out); corp(s, s.funding === 'pub' ? -25 : -15, out); team(s, 10, out); buzz(s, -5);
      if (s.funding === 'self' && s.cash < need) {
        const afford = Math.max(0, s.cash / monthly(s));
        work(s, afford); s.cash = 0;
        s.ended = 'money';
        return dedupe(out);
      }
      if (s.funding === 'pub' && cashLeft(s) < need) {
        if (s.patience >= 30) { s.budget += need - cashLeft(s); s.extended = true; corp(s, -10, []); }
        else { work(s, Math.max(0, cashLeft(s) / monthly(s))); s.spent = s.budget; s.refused = true; s.ended = 'money'; return dedupe(out); }
      }
      if (canCancel(s) && s.patience < 15 && condition(s) < 70) { s.ended = 'cancelled'; return dedupe(out); }
      work(s, d + 2);
    }
    buzz(s, buzzTick(s));
    return dedupe(out);
  }
  // Results at launch (before the launch response). Reviews follow quality; the rest are the
  // player-facing reasons critics dock points, and each one is recorded so the game can say why.
  function launchResults(s) {
    const cond = condition(s);
    if (cond < 60 && s.choices.holiday !== 'delay') gamers(s, -20, [], true);
    if (s.fake) gamers(s, -30, [], true);
    const craft = s.morale >= 70 ? 4 : s.morale >= 50 ? 1 : s.morale < 40 ? -6 : 0;
    const why = [];
    if (cond < 60) why.push('unfinished'); else if (cond < 80) why.push('rough'); else if (cond >= 95) why.push('polished');
    if (s.fake) why.push('fake');
    if (s.money === 'box') why.push('box');
    if (s.morale < 40) why.push('tired');
    const review = clamp(Math.round(cond * 0.9 + 6 + craft - (s.fake ? 10 : 0) - (s.money === 'box' ? 6 : 0) - (s.profile <= -20 ? 5 : 0) + (s.polish ? 3 : 0)), 12, 97);
    s.review = review; s.reviewWhy = why;
    return { cond, review, why };
  }
  // Which launch-day options make sense for how the game was received.
  const reception = s => (s.review >= 80 && condition(s) >= 80) ? 'great' : (s.review >= 65 && condition(s) >= 60) ? 'mixed' : 'bad';
  function respond(s, opt) {
    const out = [];
    s.choices.launch = opt;
    if (opt === 'fix') { gamers(s, 20, out); corp(s, -10, out); team(s, 5, []); s.post = (s.post || 0) + s.spent * 0.05; s.tail = 1.1; }
    if (opt === 'blame') { gamers(s, -20, out, true); s.tail = 0.9; }
    if (opt === 'dlc') { corp(s, 10, out); if (s.review < 70) gamers(s, -15, out, true); s.dlc = 1.15; }
    if (opt === 'expansion') { corp(s, 5, out); team(s, -5, out); if (s.review >= 75) gamers(s, 10, out); s.post = (s.post || 0) + s.spent * 0.04; s.dlc = 1.2; }
    if (opt === 'sequel') { corp(s, 15, out); team(s, -10, out); gamers(s, 5, out); }
    if (opt === 'newip') { team(s, 15, out); gamers(s, 5, out); corp(s, -10, out); }
    return dedupe(out);
  }
  function finalize(s) {
    const monMult = s.money === 'box' ? 1.25 : s.money === 'cos' ? 1.1 : 1;
    const cond = condition(s), review = s.review || 0;
    const ceil = s.ceil * (s.ceilMult || 1) * Math.min(1, cond / 90); // an unfinished game ships less than it promised
    const price = PRICE[s.size] || PER_COPY;
    let reach = 0.25 + 0.75 * s.buzz / 100;                  // how many people know the game exists
    if (review >= 85) reach = Math.max(reach, 0.55);           // great games spread by word of mouth
    let sales = ceil * reach * reviewMult(review) * profileMult(s) * MARKET * (s.holidaySale ? 1.15 : 1) * (s.fake ? 0.85 : 1) * (s.tail || 1);
    if (cond < 60) sales *= 0.6;                                // refunds and store removals
    if (s.online === 'live') sales *= review >= 85 ? 1.3 : review >= 75 ? 0.9 : 0.3; // online games live or die by players
    const breakeven = Math.round((s.spent + (s.post || 0)) / (price * monMult * (s.dlc || 1)));
    if (cond < 60) sales = Math.min(sales, 0.9 * breakeven);   // refunds wipe out any profit
    sales = Math.round(sales);
    const revenue = sales * price * monMult * (s.dlc || 1);
    s.sales = sales; s.breakeven = breakeven; s.revenue = revenue;
    const ratio = sales / breakeven;
    s.ratio = ratio;
    // why sales went the way they did, for the launch narration
    s.salesWhy = ratio >= 1 ? null : cond < 60 ? 'refunds' : s.online === 'live' && review < 75 ? 'empty' : review < 75 ? 'reviews' : s.buzz < 35 ? 'unknown' : 'cost';
    if (!s.ended && cashLeft(s) < -1) s.ended = 'money';
    let e;
    if (s.ended) e = s.ended;
    else if (s.online === 'live' && (ratio < 0.6 || (review < 65 && ratio < 1))) e = 'shutdown';
    else if (cond < 60) e = 'broken';
    else if (ratio >= 1 && review >= 75 && cond >= 75) e = s.team0 > 150 && s.size === 'aaa' && review >= 88 && ratio >= 2 ? 'hit' : s.choices.launch === 'newip' ? 'next' : 'sequel';
    else if (ratio >= 1) { e = 'downsized'; s.thin = true; }
    else if (review >= 80 && ratio < 0.7) e = 'loved';
    else e = 'downsized';
    s.ending = e;
    // the result itself moves the relationships: money buys Corporate's love back, a closure breaks everyone's heart
    const won = ['sequel', 'hit', 'next'].includes(e);
    if (won) { s.patience = clamp(s.patience + 25 + Math.round(15 * Math.min(ratio - 1, 1)), 0, 100); s.morale = clamp(s.morale + 10, 0, 100); }
    else if (e === 'downsized') { s.patience = Math.min(s.patience - 10, 50); s.morale = Math.min(s.morale - 15, 45); }
    else { s.patience = Math.max(0, Math.min(s.patience - 25, 20)); s.morale = Math.max(0, Math.min(s.morale - 30, 25)); } // a closure: nobody is fond of you
    if (e === 'downsized') { const n = Math.round(s.team * (s.thin ? 0.3 : ratio >= 0.5 ? 0.5 : 0.9)); s.team -= n; s.laidOff += n; }
    if (['cancelled', 'shutdown', 'broken', 'loved', 'money'].includes(e)) {
      if (e === 'broken') { const n = Math.round(s.team * 0.6); s.team -= n; s.laidOff += n; }
      else { s.laidOff += s.team; s.team = 0; }
    }
    return e;
  }
  function dedupe(out) {
    const seen = new Set(); const r = [];
    for (const [a, p] of out) { const k = a + p; if (!seen.has(k)) { seen.add(k); r.push([a, p]); } }
    return r;
  }
  return { newState, found, pitch, pitchMoney, showcase, squeeze, holiday, launchResults, respond, finalize, reception,
    condition, moneyLeft, cashLeft, monthly, tier, delayMonths, delayCost, monthsToFinish, publisherBudget, savings,
    COST, PER_COPY, PRICE, WORK, SPEC, specWork, specCeil, scopeOf, specMonths, pitchSpec, specOutlook, ROLE_W };
})();
if (typeof module !== 'undefined') module.exports = M;
