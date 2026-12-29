// Small seeded generator so every sheet is reproducible from ?seed=<n>.
// One seed fixes the ice speed, the pebble sparkle, the aurora hue over the
// rink and the order the rival skip calls shots in.

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function seedFromQuery(search) {
  const params = new URLSearchParams(search || '');
  const raw = Number.parseInt(params.get('seed') || '', 10);
  if (Number.isFinite(raw) && raw >= 1 && raw <= 9999) return raw;
  return 7;
}

export function makeSheetProfile(seed) {
  const rnd = mulberry32(seed * 7919 + 13);
  return {
    seed,
    // Ice runs a touch fast or slow from sheet to sheet: 0.94x to 1.06x.
    iceSpeed: 0.94 + rnd() * 0.12,
    auroraHue: 128 + Math.floor(rnd() * 130), // green through violet
    pebbleSeed: Math.floor(rnd() * 1e9),
    callOrder: Math.floor(rnd() * 5),
    crowdSeed: Math.floor(rnd() * 1e9),
  };
}

export function shuffleWith(rnd, list) {
  const out = list.slice();
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}
