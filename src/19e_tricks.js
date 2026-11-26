// ---------------------------------------------------------------- snowboard tricks and combos: a light layer over the existing physics
const Tricks = (() => {
  const T = { score: 0, combo: 1, last: null, shown: { t: 0, kind: '', name: '', score: 0, combo: 1, chain: '' } };
  let air = false, airName = '', airT = 0, carveT = 0, pressT = 0, butterT = 0, lastPress = '', lastComboT = -9, chain = [], seq = [];
  const boardOn = () => typeof Variants !== 'undefined' && Variants.val.ride === 'b';
  const held = (name, dt, on, need) => on ? Math.min(need + 0.2, name + dt) : 0;
  const moveKey = (kind, name) => {
    if (kind === 'AIR') return 'air';
    if (/^Toeside/.test(name)) return 'toecarve';
    if (/^Heelside/.test(name)) return 'heelcarve';
    if (/^Nose Press/.test(name)) return 'nosepress';
    if (/^Tail Press/.test(name)) return 'tailpress';
    if (/Nose Butter|Cab Nose/.test(name)) return 'nosebutter';
    if (/Tail Butter|Backside Tail/.test(name)) return 'tailbutter';
    return String(name).toLowerCase().replace(/[^a-z0-9]+/g, '');
  };
  const comboName = list => {
    const s = list.slice(-3).map(a => a.key).join('>');
    if (/tailpress>toecarve>tailbutter/.test(s)) return 'Tail Press Revert Combo';
    if (/nosepress>heelcarve>nosebutter/.test(s)) return 'Nose Press Cab Combo';
    if (/toecarve>heelcarve>air/.test(s) || /heelcarve>toecarve>air/.test(s)) return 'Carve Pop Combo';
    if (/nosebutter>tailbutter/.test(s) || /tailbutter>nosebutter/.test(s)) return 'Butter Pretzel Combo';
    return '';
  };
  const remember = (key, name, kind) => {
    const now = Game.t || 0;
    seq = seq.filter(a => now - a.t < 4.2);
    if (!seq.length || seq[seq.length - 1].key !== key) seq.push({ key, name, kind, t: now });
    const cn = comboName(seq);
    return cn ? { key: 'combo', name: cn, kind: 'COMBO' } : { key, name, kind };
  };
  const show = (kind, name, points) => {
    if (!boardOn() || !(points > 0)) return;
    const key = moveKey(kind, name);
    const move = remember(key, name, kind), combo = move.kind === 'COMBO';
    const now = Game.t || 0;
    T.combo = combo ? Math.min(6, T.combo + 1) : 1;
    chain = [move.name];
    lastComboT = now;
    const gain = Math.round(points * (combo ? 2.2 : 1) * T.combo);
    T.score += gain;
    T.last = move.name;
    T.shown = { t: combo ? 3.2 : 2.6, kind: move.kind, name: move.name, score: gain, combo: T.combo, chain: combo ? move.name : chain.join(' + ') };
  };
  const trickName = id => ({
    180: 'Switch 180',
    shifty: 'Shifty', twist: 'Board Twist', tuck: 'Seatbelt Tuck', spread: 'Method',
    daffy: 'Tweaked Method', scratch: 'Tail Grab', grab: 'Indy Grab', eagle: 'Wildcat',
    flip: 'Backflip', flipgrab: 'Backflip Indy', '360grab': 'Frontside 360 Indy',
  })[id] || String(id).replace(/\+/g, ' + ').replace(/\b180\b/g, '180').replace(/\b360\b/g, '360').replace(/\b540\b/g, '540').replace(/\b720\b/g, '720');
  const spinName = (fa, lean, speed) => {
    if (Math.abs(fa) < 0.62 || Math.abs(lean) < 0.24 || speed < 4) return '';
    const nose = fa > 0, toe = lean > 0;
    if (nose && toe) return 'Nose Butter 180';
    if (nose && !toe) return 'Cab Nose Butter';
    if (!nose && toe) return 'Tail Butter 180';
    return 'Backside Tail Butter';
  };
  function tick(dt) {
    if (!boardOn() || !Game || !Game.s) return;
    const S = Game.s, speed = S.speed || Math.hypot(S.v?.[0] || 0, S.v?.[1] || 0, S.v?.[2] || 0), lean = S.lean || 0, beta = S.beta || 0, fa = Input && Input.faT || 0;
    T.shown.t = Math.max(0, T.shown.t - dt);
    if (Game.mode !== 'run') { air = false; carveT = pressT = butterT = 0; return; }
    if (S.air && !air) { airName = ''; airT = 0; }
    if (S.air) airT += dt;
    for (const ev of Game.events || []) {
      if (ev.type === 'trick') airName = trickName(ev.id);
      else if (ev.type === 'land' && air && (airName || airT > 0.55)) show('AIR', airName || 'Ollie', 180 + 120 * airT + (ev.v || 0) * 22);
      else if (ev.type === 'crash') { T.combo = 1; chain.length = 0; seq.length = 0; T.shown.t = 0; }
    }
    air = !!S.air;
    if (!S.air && speed > 7 && Math.abs(lean) > 0.50 && Math.abs(beta) < 0.48) {
      carveT += dt;
      if (carveT > 0.85) { show('CARVE', lean > 0 ? 'Toeside Deep Carve' : 'Heelside Deep Carve', 110 + speed * 5); carveT = -0.55; }
    } else if (carveT >= 0) carveT = 0;
    const press = fa > 0.55 ? 'Nose Press' : fa < -0.55 ? 'Tail Press' : '';
    pressT = held(pressT, dt, !S.air && press && speed > 2.2 && Math.abs(lean) < 0.58, 0.52);
    if (pressT > 0.52 && press !== lastPress) { show('FLAT', press, 85 + speed * 4.5); lastPress = press; pressT = -0.25; }
    else if (!press) lastPress = '';
    const butter = spinName(fa, lean, speed);
    butterT = held(butterT, dt, !S.air && butter, 0.62);
    if (butterT > 0.62) { show('FLAT', butter, 135 + speed * 4); butterT = -0.35; lastPress = press; }
  }
  T.tick = tick;
  T.view = () => T.shown;
  T.reset = () => { T.score = 0; T.combo = 1; T.last = null; T.shown.t = 0; chain.length = 0; seq.length = 0; lastComboT = -9; air = false; airName = ''; carveT = pressT = butterT = 0; };
  return T;
})();
