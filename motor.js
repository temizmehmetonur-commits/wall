// Kilim: saf oyun mantığı. Ekran yok; oyun.js ve test.js ortak kullanır.
// Mekik (yumak) tezgâhın çevresindeki rayda döner. Baktığı sıra/sütunda dışarıdan
// ilk boş ilmeğe bakar: renk aynıysa doldurur, değilse o hat kapalıdır.

const RENK = ['#c0392b', '#f1e3c6', '#2f4a8a', '#eaa531', '#3d7d4f', '#7b4b94'];
const RAY_SINIRI = 5, YER = 5;

// Motifler: kenarlıklı basamaklı eşkenar dörtgenler (kilim göbekleri)
const MOTIF = [
  { ad: 'Göz', n: 8, yer: 5, tohum: 1, f: (x, y, n) => kenar(x, y, n) ? 0 : uzak(x, y, n) <= 1 ? 0 : 1 },
  { ad: 'Koçboynuzu', n: 10, yer: 4, tohum: 3, f: (x, y, n) => kenar(x, y, n) ? 2 : uzak(x, y, n) <= 1 ? 3 : uzak(x, y, n) <= 3 ? 0 : 1 },
  { ad: 'Eli belinde', n: 12, yer: 3, tohum: 3, f: (x, y, n) => {
    if (kenar(x, y, n)) return 0;
    if (x === 1 || y === 1 || x === n - 2 || y === n - 2) return 1;
    const d = uzak(x, y, n);
    if (d <= 1) return 3;
    if (d <= 3) return 2;
    if (d <= 5) return 0;
    const kx = x < n / 2 ? 2.5 : n - 3.5, ky = y < n / 2 ? 2.5 : n - 3.5;
    return Math.abs(x - kx) + Math.abs(y - ky) <= 1 ? 4 : 1;
  } },
];
function kenar(x, y, n) { return x === 0 || y === 0 || x === n - 1 || y === n - 1; }
function uzak(x, y, n) { const c = (n - 1) / 2; return Math.abs(x - c) + Math.abs(y - c); }

function rastgele(tohum) {
  return () => { tohum |= 0; tohum = (tohum + 0x6d2b79f5) | 0; let t = Math.imul(tohum ^ (tohum >>> 15), 1 | tohum); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

// Bölüm: desen + yumaklar 3 sütuna dağıtılır
function bolumUret(m, tohum) {
  const n = m.n, hedef = [];
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) hedef.push(m.f(x, y, n));
  const say = {};
  hedef.forEach((r) => (say[r] = (say[r] || 0) + 1));
  const yumak = [];
  for (const r in say) {
    const parca = Math.ceil(say[r] / 12);
    for (let i = 0; i < parca; i++) yumak.push({ r: +r, n: Math.floor(say[r] / parca) + (i < say[r] % parca ? 1 : 0) });
  }
  const R = rastgele(tohum);
  for (let i = yumak.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [yumak[i], yumak[j]] = [yumak[j], yumak[i]]; }
  const kolon = [[], [], []];
  yumak.forEach((y, i) => kolon[i % 3].push(y));
  return { ad: m.ad, W: n, H: n, hedef, kolon, tohum, yer: m.yer };
}

// Raydaki duraklar: 4 köşe + her sütun/sıra için bir atış noktası
function duraklar(W, H) {
  const d = [{ kose: 1 }];
  for (let x = 0; x < W; x++) d.push({ x, y: H - 1, dx: 0, dy: -1, yon: 'alt' });
  d.push({ kose: 1 });
  for (let i = 0; i < H; i++) d.push({ x: W - 1, y: H - 1 - i, dx: -1, dy: 0, yon: 'sag' });
  d.push({ kose: 1 });
  for (let i = 0; i < W; i++) d.push({ x: W - 1 - i, y: 0, dx: 0, dy: 1, yon: 'ust' });
  d.push({ kose: 1 });
  for (let y = 0; y < H; y++) d.push({ x: 0, y, dx: 1, dy: 0, yon: 'sol' });
  return d;
}

function yeni(b) {
  return { W: b.W, H: b.H, hedef: b.hedef, dolu: b.hedef.map(() => 0), kolon: b.kolon.map((k) => k.map((y) => ({ ...y }))),
    yer: Array(b.yer || YER).fill(null), ray: [], giris: [], dur: duraklar(b.W, b.H), dolan: 0, sonuc: null, sayac: 0 };
}

// Bir duraktan bakınca ilk boş ilmek: { i, r } ya da null
function bak(st, d) {
  if (d.kose) return null;
  for (let x = d.x, y = d.y; x >= 0 && y >= 0 && x < st.W && y < st.H; x += d.dx, y += d.dy) {
    const i = y * st.W + x;
    if (!st.dolu[i]) return { i, r: st.hedef[i] };
  }
  return null;
}

// Yumağı raya gönder. kaynak: { kolon: k } ya da { yer: k }
function gonder(st, kaynak) {
  if (st.sonuc || st.ray.length + st.giris.length >= RAY_SINIRI) return null;
  let y;
  if ('kolon' in kaynak) y = st.kolon[kaynak.kolon].shift();
  else { y = st.yer[kaynak.yer]; st.yer[kaynak.yer] = null; }
  if (!y) return null;
  const m = { ...y, i: -1, id: ++st.sayac };
  st.giris.push(m);
  return m;
}

// Bir zaman adımı. Olaylar: dol, bitti, park, kaybet, kazan
function adim(st) {
  const olay = [];
  if (st.sonuc) return olay;
  if (st.giris.length && !st.ray.some((m) => m.i <= 1)) { const m = st.giris.shift(); m.i = 0; st.ray.push(m); }
  for (const m of [...st.ray]) {
    m.i++;
    if (m.i >= st.dur.length) {
      st.ray.splice(st.ray.indexOf(m), 1);
      const bos = st.yer.indexOf(null);
      if (bos < 0) { st.sonuc = 'kaybet'; olay.push({ t: 'kaybet', m }); return olay; }
      st.yer[bos] = { r: m.r, n: m.n }; olay.push({ t: 'park', m, yer: bos });
      continue;
    }
    const h = bak(st, st.dur[m.i]);
    if (h && h.r === m.r) {
      st.dolu[h.i] = 1; st.dolan++; m.n--;
      olay.push({ t: 'dol', m, i: h.i });
      if (!m.n) { st.ray.splice(st.ray.indexOf(m), 1); olay.push({ t: 'bitti', m }); }
    }
  }
  if (st.dolan === st.hedef.length) { st.sonuc = 'kazan'; olay.push({ t: 'kazan' }); }
  return olay;
}

// Her renk için şu an dışarıdan görünen ilmek sayısı
function acik(st) {
  const s = {};
  for (const d of st.dur) { const h = bak(st, d); if (h) s[h.r] = (s[h.r] || 0) + 1; }
  return s;
}

// Basit bir oyuncu: görünür ilmeği en çok olan yumağı gönderir
function bot(b) {
  const st = yeni(b);
  let enCok = 0, bekle = 0, t = 0;
  for (; t < 50000 && !st.sonuc; t++) {
    if (bekle-- <= 0 && st.ray.length + st.giris.length < 3) {
      const a = acik(st), aday = [];
      st.yer.forEach((y, k) => y && aday.push({ k: { yer: k }, p: (a[y.r] || 0) + 0.5 }));
      st.kolon.forEach((c, k) => c[0] && aday.push({ k: { kolon: k }, p: a[c[0].r] || 0 }));
      aday.sort((x, y) => y.p - x.p);
      const bosRay = !st.ray.length && !st.giris.length;
      if (aday.length && (aday[0].p >= 1 || bosRay)) { gonder(st, aday[0].k); bekle = 4; }
    }
    adim(st);
    enCok = Math.max(enCok, st.yer.filter(Boolean).length);
  }
  return { sonuc: st.sonuc, enCok, t };
}

// Yıldız sınırları (sn): botun süresi + yumak başına düşünme payı. Ölçülen pay: hızlı oyuncu ~0,1, normal ~0,4, düşünen ~1,3, çok yavaş ~2,5 sn.
const YILDIZ_PAY = [0.45, 0.9, 1.6, 2.8]; // 5, 4, 3, 2 yıldız
function yildizSure(b) {
  const par = bot(b).t * 0.055, n = b.kolon.flat().length;
  return YILDIZ_PAY.map((p) => Math.round((par + n * p) * 10) / 10);
}
function yildiz(sure, sinir) {
  const k = sinir.findIndex((o) => sure <= o);
  return k < 0 ? 1 : 5 - k;
}
// Bir sonraki yıldız için gereken süre (saniye) ya da null
function sonrakiHedef(sure, sinir) {
  const y = yildiz(sure, sinir);
  return y >= 5 ? null : sinir[4 - y];
}

// ---- Yordamsal motifler (4. bölümden sonrası) ----
// Her desen merkeze göre simetrik bir "bant" numarası verir; bant rengi paletten seçilir.
const DESEN = {
  gobek: { ad: ['Göz', 'Bereket', 'Yanış'], f: (a, P) => Math.floor((a.x + a.y) / P.w) },
  kare: { ad: ['Sandık', 'Çerçeve'], f: (a, P) => Math.floor(Math.max(a.x, a.y) / P.w) },
  yildiz: { ad: ['Yıldız', 'Pıtrak'], f: (a, P) => Math.floor((a.x + a.y + Math.max(a.x, a.y)) / (1.5 * P.w)) },
  hac: { ad: ['Haç', 'Dört yön'], f: (a, P) => (Math.min(a.x, a.y) < P.k ? 0 : 1 + Math.floor((a.x + a.y) / P.w)) },
  suyolu: { ad: ['Su yolu', 'Yılan'], f: (a, P) => Math.floor((a.y + Math.abs((a.x % P.p) - P.p / 2)) / P.w) },
  kurtizi: { ad: ['Kurt izi', 'Kuş izi'], f: (a, P) => Math.floor((Math.abs((a.x % P.p) - P.p / 2) + Math.abs((a.y % P.p) - P.p / 2)) / P.w) },
  kupe: { ad: ['Küpe', 'Muska'], f: (a, P) => Math.floor((Math.abs(a.x - P.q) + Math.abs(a.y - P.q)) / P.w) },
  capraz: { ad: ['Saç bağı', 'Bukağı'], f: (a, P) => Math.floor(Math.abs(a.x - a.y) / P.w) + (a.x + a.y < P.q ? 1 : 0) },
};
const DESEN_AD = Object.keys(DESEN);
const BOLUM_SAYISI = 120;

// Zorluk ritmi: kolay, kolay, zor; her 10. bölüm "usta" bölümü
function zorluk(i) {
  const p = i / (BOLUM_SAYISI - 1), rit = i % 3, usta = i % 10 === 9;
  const zor = rit === 2 || usta;
  return {
    zor, usta,
    n: Math.min(13, 8 + Math.round(p * 4) + (zor ? 1 : 0)),
    k: Math.min(6, Math.max(i >= 10 ? 3 : 2, 2 + Math.floor(p * 4) + (zor ? 1 : 0))),
    yer: zor ? 3 : p < 0.25 ? 5 : p < 0.6 ? 4 : 3,
    // Rastgele dokunanın kazanma oranı: her türde bölüm ilerledikçe kademeli düşer
    bant: usta ? [0.05, 0.75 - 0.45 * p] : zor ? [Math.max(0.1, 0.45 - 0.35 * p), 0.85 - 0.45 * p] : [0.85 - 0.35 * p, Math.min(1, 1.15 - 0.45 * p)],
  };
}

function motifUret(i, v) {
  const Z = zorluk(i), R = rastgele(i * 7919 + v * 104729), n = Z.n, c = (n - 1) / 2;
  const tur = DESEN_AD[Math.floor(R() * DESEN_AD.length)];
  const P = { w: 1 + Math.floor(R() * 2), k: 0.5 + Math.floor(R() * 2), p: 3 + Math.floor(R() * 3), q: Math.floor(n / 4) + 0.5 * (n % 2 === 0), cer: R() < 0.7 };
  const renk = [0, 1, 2, 3, 4, 5];
  for (let j = 5; j > 0; j--) { const s = Math.floor(R() * (j + 1)); [renk[j], renk[s]] = [renk[s], renk[j]]; }
  const pal = renk.slice(0, Z.k), o = Math.floor(R() * Z.k);
  const isim = DESEN[tur].ad[Math.floor(R() * DESEN[tur].ad.length)];
  return {
    ad: isim, n, yer: Z.yer, tur,
    f: (x, y) => {
      const a = { x: Math.abs(x - c), y: Math.abs(y - c) };
      if (P.cer && Math.max(a.x, a.y) > c - 1) return pal[0];
      return pal[(DESEN[tur].f(a, P) + o) % Z.k];
    },
  };
}

// Her rengin en az 4 ilmeği olmalı (yumak boyu 4–12)
function motifUygun(m) {
  const say = {};
  for (let y = 0; y < m.n; y++) for (let x = 0; x < m.n; x++) { const r = m.f(x, y, m.n); say[r] = (say[r] || 0) + 1; }
  const d = Object.values(say);
  return d.length >= 2 && d.every((s) => s >= 4);
}

// Hazır seçilmiş [desen, tohum] çiftleri bolumler.js'te (uret.js ile üretildi)
const TABLO = typeof BOLUMLER !== 'undefined' ? BOLUMLER : typeof require !== 'undefined' ? (() => { try { return require('./bolumler.js'); } catch { return []; } })() : [];

// Elle tasarlanan motiflerin sırası: bölüm no (0'dan) -> MOTIF sırası. Koçboynuzu 6., Eli belinde 30. bölümde (ikisi de zor sırasında).
const ELLE = { 0: 0, 5: 1, 29: 2 };
function bolum(i) {
  if (i in ELLE) { const m = MOTIF[ELLE[i]]; return { ...bolumUret(m, m.tohum), zor: zorluk(i).zor, usta: zorluk(i).usta }; }
  const [v, t] = TABLO[i] || [1, 1], m = motifUret(i, v);
  return { ...bolumUret(m, t), zor: zorluk(i).zor, usta: zorluk(i).usta };
}

if (typeof module !== 'undefined') module.exports = { RENK, MOTIF, RAY_SINIRI, YER, BOLUM_SAYISI, bolumUret, duraklar, yeni, bak, gonder, adim, acik, bot, bolum, zorluk, ELLE, yildizSure, yildiz, sonrakiHedef, YILDIZ_PAY, motifUret, motifUygun };
