{
const cv = document.getElementById('cv'), g = cv.getContext('2d'), el = (id) => document.getElementById(id);
const TICK = 55, AZ = matchMedia('(prefers-reduced-motion: reduce)').matches;
const KOYU = ['#7d2118', '#b9a37a', '#1b2c57', '#a8701a', '#24502f', '#432b5c'];
const ACIK_YAZI = [false, true, false, true, false, false]; // açık renkli yumakta koyu sayı
const BOS_RENK = ['#7a3f36', '#8f8676', '#4b5b8c', '#8f6c3a', '#4c6a52', '#66507a']; // boş ilmek: rengin soluk hali

// Kayıt: açılan en son bölüm, bitenler ve test istatistikleri
let kayit = { L: 0, acik: 0, bitti: [], ses: true, ist: {}, oturum: 0, ilk: Date.now() };
try { kayit = { ...kayit, ...JSON.parse(localStorage.getItem('kilim-2') || localStorage.getItem('kilim-1')) }; } catch {}
kayit.acik = Math.max(kayit.acik, kayit.L); kayit.oturum++;
if ((kayit.v || 0) < 4) { for (const s of Object.values(kayit.ist)) { s.s = 0; s.y = 0; } kayit.v = 4; } // v3: süre ilk dokunuştan; v4: bölüm sırası değişti
if (kayit.v < 5) { // v5: yıldız sınırları gevşedi, eski sürelerden yeniden hesapla (yıldız hiç düşmez); 120. kilim değişti
  if (kayit.ist[119]) kayit.ist[119].s = kayit.ist[119].y = 0;
  if (kayit.yarim?.i === 119) kayit.yarim = null;
  for (const [i, s] of Object.entries(kayit.ist)) if (s.s) s.y = Math.max(s.y || 0, yildiz(s.s, yildizSure(bolum(+i))));
  kayit.v = 5;
}
const kaydet = () => { try { localStorage.setItem('kilim-2', JSON.stringify(kayit)); } catch {} };
kaydet();
const ist = (i) => (kayit.ist[i] ??= { d: 0, k: 0, s: 0, h: 0, y: 0 }); // deneme, kayıp, en iyi süre (sn), dokunuş, en çok yıldız
// Süre ilk dokunuşta başlar. 14,2 sn / 1:05
const sureYaz = (s) => (s >= 60 ? `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}` : `${s.toFixed(1).replace('.', ',')} sn`);
const yildizYaz = (y) => '★'.repeat(y) + '☆'.repeat(5 - y);
let sinir = [], bitisSn = 0, sonY = 0, rekorMu = false, oncekiRekor = 0;

let L, B, st, efekt, pop, ilkDokunus, sonHamle, kombo = 0, sonDol = 0, sallaT = 0, bitisT = 0, lay = {}, sureMs = 0, dokunus = 0;
const ucus = new Map(); // yumak id -> { x, y, t } (nereden uçarak geldi)

// ---- ses ----
let ac;
function cal(tip, p = 0) {
  if (!kayit.ses) return;
  try {
    ac ??= new AudioContext(); ac.resume();
    const t = ac.currentTime, v = ac.createGain(); v.connect(ac.destination);
    const ton = (f, bas, sure, tur = 'triangle', ses = .14) => {
      const o = ac.createOscillator(), k = ac.createGain();
      o.type = tur; o.frequency.setValueAtTime(f, t + bas); k.gain.setValueAtTime(ses, t + bas); k.gain.exponentialRampToValueAtTime(.001, t + bas + sure);
      o.connect(k).connect(v); o.start(t + bas); o.stop(t + bas + sure);
    };
    if (tip === 'dol') ton(440 * 2 ** (p / 12), 0, .12, 'triangle', .1);
    if (tip === 'gonder') { ton(300, 0, .09, 'sine', .12); ton(450, .04, .08, 'sine', .08); }
    if (tip === 'park') ton(180, 0, .15, 'sine', .16);
    if (tip === 'bitti') { ton(880, 0, .1, 'sine', .07); ton(1320, .05, .12, 'sine', .06); }
    if (tip === 'hayir') ton(150, 0, .12, 'square', .05);
    if (tip === 'kazan') [523, 659, 784, 1047].forEach((f, i) => ton(f, i * .09, .3, 'triangle', .13));
    if (tip === 'kaybet') [330, 262, 196].forEach((f, i) => ton(f, i * .14, .3, 'triangle', .12));
  } catch {}
}
const titret = (ms) => { try { navigator.vibrate?.(ms); } catch {} };

// ---- bölüm ----
// En ilerideki kilim yarım kaldıysa durumu saklanır; geri dönünce ya da sayfa yenilenince oradan sürer
function yarimSakla() {
  if (!st || L !== kayit.acik || !ilkDokunus || st.sonuc) return;
  const { dolu, kolon, yer, ray, giris, dolan, sayac } = st;
  kayit.yarim = { i: L, hedef: st.hedef.join(''), st: JSON.parse(JSON.stringify({ dolu, kolon, yer, ray, giris, dolan, sayac })), sure: sureMs, dokunus };
  kaydet();
}
function yarimYukle() {
  const y = kayit.yarim;
  if (y?.i !== L || y.hedef !== st.hedef.join('')) return;
  Object.assign(st, JSON.parse(JSON.stringify(y.st)));
  sureMs = y.sure; dokunus = y.dokunus; ilkDokunus = true;
}
function bolumAc(i, bastan) {
  yarimSakla();
  if (bastan && kayit.yarim?.i === i) kayit.yarim = null;
  L = i; kaydet();
  B = bolum(i); st = yeni(B); efekt = []; pop = new Float64Array(st.hedef.length); ucus.clear();
  ilkDokunus = false; sonHamle = performance.now(); sureMs = 0; bitisSn = 0; sallaT = 0; bitisT = 0; dokunus = 0;
  yarimYukle();
  sinir = yildizSure(B); el('sure').textContent = sureYaz(sureMs / 1000);
  el('ad').textContent = `${i + 1} · ${B.ad}`;
  el('rozet').textContent = B.usta ? 'Usta' : B.zor ? 'Zor' : '';
  el('rozet').hidden = !B.zor && !B.usta;
  el('son').hidden = true; el('duvar').hidden = true; ilerleme(); olc();
}
const ilerleme = () => { el('ilerleme').style.width = `${(st.dolan / st.hedef.length) * 100}%`; };

// ---- yerleşim ----
const SIRA = 2; // yumak sıraları arası, yarıçap katı
function olc() {
  const dpr = Math.min(devicePixelRatio || 1, 3), w = cv.clientWidth, h = cv.clientHeight;
  cv.width = w * dpr; cv.height = h * dpr; g.setTransform(dpr, 0, 0, dpr, 0, 0);
  const W = st.W, yatay = w > h * 1.15, a = yatay ? w / 2 : w; // yatay ekranda kilim solda, yumaklar sağda
  const R = Math.min(a / 8.5, h / (yatay ? 8 : 17), 36), yr = Math.min(a / 12.5, h / (yatay ? 13 : 24), 25);
  const alt = yr * 2 + 34 + R * (1 + SIRA * 2 + .75) + 8; // bekleme yerleri + üç sıra yumak
  const c = Math.floor(Math.min((a - 6) / (W + 2.5), (h - 12 - (yatay ? 0 : alt)) / (W + 2.5)));
  const gap = c * .85, bw = W * c, bx = (a - bw) / 2, kenar = gap + c * .4; // kenar: ilmeklerden rayın dışına
  const by = yatay ? (h - bw) / 2 : Math.max(4, (h - bw - kenar * 2 - alt) / 2) + kenar; // her şeyi dikeyde ortala
  const mx = yatay ? a * 1.5 : a / 2, yerY = (yatay ? Math.max(0, (h - alt) / 2) : by + bw + kenar) + yr + 14;
  lay = { w, h, c, gap, bw, bx, by, R, yr, mx, yerY, kolY: yerY + yr + 20 + R, kolX: [mx - a * 0.29, mx, mx + a * 0.29] };
}
// Duraktaki mekiğin ekran konumu
function konum(i) {
  const { c, gap, bw, bx, by } = lay, W = st.W, H = st.H, d = st.dur[i % st.dur.length];
  if (d.kose) {
    const k = i % st.dur.length;
    if (k === 0) return [bx - gap, by + bw + gap];
    if (k === W + 1) return [bx + bw + gap, by + bw + gap];
    if (k === W + H + 2) return [bx + bw + gap, by - gap];
    return [bx - gap, by - gap];
  }
  if (d.yon === 'alt') return [bx + (d.x + .5) * c, by + bw + gap];
  if (d.yon === 'sag') return [bx + bw + gap, by + (d.y + .5) * c];
  if (d.yon === 'ust') return [bx + (d.x + .5) * c, by - gap];
  return [bx - gap, by + (d.y + .5) * c];
}
const yerKonum = (k) => [lay.mx + (k - (st.yer.length - 1) / 2) * lay.yr * 2.5, lay.yerY];
const hucre = (i) => [lay.bx + (i % st.W + .5) * lay.c, lay.by + (Math.floor(i / st.W) + .5) * lay.c];

// ---- çizim ----
function yumak(x, y, R, r, n, a = 1) {
  g.save(); g.globalAlpha = a; g.translate(x, y);
  g.fillStyle = '#0005'; g.beginPath(); g.ellipse(0, R * .9, R * .85, R * .25, 0, 0, 7); g.fill();
  g.fillStyle = RENK[r]; g.beginPath(); g.arc(0, 0, R, 0, 7); g.fill();
  g.strokeStyle = KOYU[r]; g.lineWidth = Math.max(1.5, R * .11); g.lineCap = 'round';
  for (const [a0, rr] of [[-.4, .55], [2.2, .7], [3.6, .45]]) { g.beginPath(); g.arc(0, 0, R * rr, a0, a0 + 1.9); g.stroke(); }
  g.beginPath(); g.arc(0, 0, R, 0, 7); g.lineWidth = Math.max(1.5, R * .08); g.stroke();
  if (n !== undefined) {
    g.font = `800 ${Math.round(R * .95)}px 'Baloo 2',sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.lineWidth = R * .22; g.strokeStyle = ACIK_YAZI[r] ? '#fff8' : '#0007'; g.strokeText(n, 0, R * .08);
    g.fillStyle = ACIK_YAZI[r] ? '#24162b' : '#fff'; g.fillText(n, 0, R * .08);
  }
  g.restore();
}
function halka(x, y, R, t) {
  const p = (t / 900) % 1;
  g.strokeStyle = `rgba(255,240,200,${1 - p})`; g.lineWidth = 4;
  g.beginPath(); g.arc(x, y, R + 4 + p * 16, 0, 7); g.stroke();
}
function cer(t) {
  const { w, h, c, gap, bw, bx, by } = lay;
  g.clearRect(0, 0, w, h);
  // tezgâh rayı
  g.save();
  g.strokeStyle = '#5b3b28'; g.lineWidth = c * .8; g.lineJoin = 'round';
  g.strokeRect(bx - gap, by - gap, bw + gap * 2, bw + gap * 2);
  g.strokeStyle = '#8a5e3c'; g.lineWidth = 2; g.setLineDash([c * .35, c * .35]); g.lineDashOffset = AZ ? 0 : -t * .03;
  g.strokeRect(bx - gap, by - gap, bw + gap * 2, bw + gap * 2); g.restore();
  // kilim: saçaklar, zemin, ilmekler
  const s = sallaT ? 1 + Math.sin((t - sallaT) / 90) * .04 * Math.max(0, 1 - (t - sallaT) / 900) : 1;
  g.save(); g.translate(bx + bw / 2, by + bw / 2); g.scale(s, s); g.translate(-(bx + bw / 2), -(by + bw / 2));
  g.strokeStyle = '#e9dcc0'; g.lineWidth = 1.6;
  for (let x = 0; x < st.W * 2; x++) {
    const px = bx + (x + .5) * c / 2;
    g.beginPath(); g.moveTo(px, by); g.lineTo(px, by - c * .45); g.moveTo(px, by + bw); g.lineTo(px, by + bw + c * .45); g.stroke();
  }
  g.fillStyle = '#4a3a30'; g.fillRect(bx - 2, by - 2, bw + 4, bw + 4);
  for (let i = 0; i < st.hedef.length; i++) {
    const r = st.hedef[i], x = bx + (i % st.W) * c, y = by + Math.floor(i / st.W) * c;
    if (!st.dolu[i]) {
      g.fillStyle = BOS_RENK[r]; g.fillRect(x + 1, y + 1, c - 2, c - 2);
      g.fillStyle = RENK[r]; g.beginPath(); g.arc(x + c / 2, y + c / 2, c * .14, 0, 7); g.fill();
      continue;
    }
    const k = pop[i] ? Math.min(1, (t - pop[i]) / 160) : 1, sc = AZ ? 1 : .55 + .45 * (1 - (1 - k) ** 3) + Math.sin(k * Math.PI) * .12;
    g.save(); g.translate(x + c / 2, y + c / 2); g.scale(sc, sc);
    g.fillStyle = RENK[r]; g.fillRect(-c / 2, -c / 2, c, c);
    g.strokeStyle = KOYU[r]; g.lineWidth = Math.max(1, c * .09); g.beginPath();
    g.moveTo(-c * .3, -c * .28); g.lineTo(0, c * .25); g.lineTo(c * .3, -c * .28); g.stroke();
    g.restore();
  }
  g.restore();
  // ip efektleri
  efekt = efekt.filter((e) => t - e.t < e.s);
  for (const e of efekt) {
    const k = (t - e.t) / e.s;
    if (e.tip === 'ip') { g.strokeStyle = RENK[e.r]; g.globalAlpha = 1 - k; g.lineWidth = 3; g.beginPath(); g.moveTo(e.x0, e.y0); g.lineTo(e.x1, e.y1); g.stroke(); g.globalAlpha = 1; }
    if (e.tip === 'toz') for (const p of e.p) { g.fillStyle = RENK[p.r]; g.globalAlpha = 1 - k; g.beginPath(); g.arc(e.x + p.vx * k * 60, e.y + p.vy * k * 60 + k * k * 40, p.s, 0, 7); g.fill(); g.globalAlpha = 1; }
  }
  // bekleme yerleri
  st.yer.forEach((y, k) => {
    const [x, yy] = yerKonum(k);
    g.fillStyle = '#ffffff14'; g.strokeStyle = '#ffffff40'; g.lineWidth = 2; g.setLineDash([5, 5]);
    g.beginPath(); g.arc(x, yy, lay.yr + 3, 0, 7); g.fill(); g.stroke(); g.setLineDash([]);
    if (y) { const [ux, uy] = uc(y, x, yy, t); yumak(ux, uy, lay.yr, y.r, y.n); }
  });
  // sütunlardaki yumaklar
  st.kolon.forEach((col, k) => {
    const x = lay.kolX[k];
    col.slice(0, 3).reverse().forEach((y, j, a) => {
      const sira = a.length - 1 - j, yy = lay.kolY + sira * lay.R * SIRA;
      yumak(x, yy, lay.R * (sira ? .75 : 1), y.r, sira ? undefined : y.n, sira ? .55 : 1);
    });
    if (col.length > 3) { // arkada bekleyenlerin sayısı üçüncü yumağın üstünde
      g.font = `800 ${Math.round(lay.R * .62)}px 'Baloo 2',sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.lineWidth = 4; g.strokeStyle = '#1c2140'; g.fillStyle = '#f6ead2';
      const yy = lay.kolY + lay.R * SIRA * 2; g.strokeText(`+${col.length - 3}`, x, yy); g.fillText(`+${col.length - 3}`, x, yy);
    }
  });
  // raydaki ve girişteki mekikler
  const f = Math.min(1, ac0 / TICK);
  for (const m of st.ray) {
    const [x0, y0] = konum(m.i), [x1, y1] = konum(m.i + 1);
    const [ux, uy] = uc(m, x0 + (x1 - x0) * f, y0 + (y1 - y0) * f, t);
    yumak(ux, uy, c * .62, m.r, m.n);
  }
  st.giris.forEach((m, j) => { const [x, y] = konum(0); const [ux, uy] = uc(m, x - j * c * .5, y + c * .9 + j * 3, t); yumak(ux, uy, c * .5, m.r, m.n, .9); });
  // yardım halkası: ilk bölümde ilk dokunuşa kadar, sonra 7 sn hareketsiz kalınca
  if (!st.sonuc && (t - sonHamle > (ilkDokunus ? 7000 : 2500) || L === 0 && !ilkDokunus)) {
    const o = oneri();
    if (o && (ilkDokunus || L === 0 || !o.p || t - sonHamle > 7000)) halka(...o.xy, o.R, t);
  }
}
// Yeni gelen yumak eski yerinden uçarak gelir
function uc(y, x, yy, t) {
  const u = ucus.get(y.id ?? y); if (!u || AZ) return [x, yy];
  const k = Math.min(1, (t - u.t) / 260); if (k >= 1) { ucus.delete(y.id ?? y); return [x, yy]; }
  const e = 1 - (1 - k) ** 3;
  return [u.x + (x - u.x) * e, u.y + (yy - u.y) * e - Math.sin(k * Math.PI) * 30];
}
// En çok açık ilmeği olan yumak; hiçbiri işe yaramıyorsa altında işe yarayan yumak en yakın olan sütun
function oneri() {
  const a = acik(st), ad = [];
  st.yer.forEach((y, k) => y && a[y.r] && ad.push({ p: a[y.r] + .5, xy: yerKonum(k), R: lay.yr }));
  st.kolon.forEach((col, k) => col[0] && ad.push({ p: a[col[0].r] || 0, xy: [lay.kolX[k], lay.kolY], R: lay.R }));
  ad.sort((x, y) => y.p - x.p);
  if (ad[0]?.p > 0) return ad[0];
  if (st.ray.length || st.giris.length) return null;
  const derin = st.kolon.map((col, k) => ({ k, j: col.findIndex((y) => a[y.r]) })).filter((x) => x.j > 0).sort((x, y) => x.j - y.j)[0];
  return derin ? { p: 0, xy: [lay.kolX[derin.k], lay.kolY], R: lay.R } : null;
}

// ---- olaylar ----
function isle(ol, t) {
  for (const o of ol) {
    if (o.t === 'dol') {
      const f = Math.min(1, ac0 / TICK), [x, y] = konum(o.m.i), [x1, y1] = hucre(o.i);
      efekt.push({ tip: 'ip', r: o.m.r, x0: x, y0: y, x1, y1, t, s: 220 });
      pop[o.i] = t;
      kombo = t - sonDol < 400 ? Math.min(kombo + 1, 14) : 0; sonDol = t;
      cal('dol', kombo); titret(6); ilerleme();
    }
    if (o.t === 'bitti') {
      const [x, y] = konum(o.m.i);
      efekt.push({ tip: 'toz', x, y, t, s: 500, p: Array.from({ length: 10 }, () => ({ r: o.m.r, vx: Math.random() * 2 - 1, vy: Math.random() * -1.5, s: 2 + Math.random() * 3 })) });
      cal('bitti');
    }
    if (o.t === 'park') { const [x, y] = konum(0); st.yer[o.yer].id = o.m.id; ucus.set(o.m.id, { x, y, t }); cal('park'); titret(15); }
    if (o.t === 'kazan') {
      sallaT = t; cal('kazan'); titret([20, 40, 20]);
      efekt.push({ tip: 'toz', x: lay.bx + lay.bw / 2, y: lay.by + lay.bw / 2, t, s: 1400, p: Array.from({ length: 70 }, () => ({ r: B.hedef[Math.floor(Math.random() * B.hedef.length)], vx: (Math.random() * 2 - 1) * 3, vy: -Math.random() * 3, s: 2 + Math.random() * 4 })) });
      sonucKaydet(true); const s0 = st; setTimeout(() => st === s0 && bitir(true), 1100);
    }
    if (o.t === 'kaybet') { cal('kaybet'); titret(120); sonucKaydet(false); const s0 = st; setTimeout(() => st === s0 && bitir(false), 500); }
  }
}
function sonucKaydet(kazandi) {
  const s = ist(L), sure = Math.round(sureMs / 100) / 10;
  if (kayit.yarim?.i === L) kayit.yarim = null;
  if (kazandi) {
    el('sure').textContent = sureYaz(sure);
    bitisSn = sure; sonY = yildiz(sure, sinir); oncekiRekor = s.s; rekorMu = !s.s || sure < s.s;
    if (!kayit.bitti.includes(L)) kayit.bitti.push(L);
    kayit.acik = Math.max(kayit.acik, Math.min(L + 1, BOLUM_SAYISI - 1));
    if (rekorMu) s.s = sure;
    s.y = Math.max(s.y || 0, sonY); s.h = dokunus;
  } else s.k++;
  kaydet();
  if (kazandi) skorGonder();
}
function bitir(kazandi) {
  const son = L + 1 >= BOLUM_SAYISI, hepsi = kayit.bitti.length >= BOLUM_SAYISI;
  el('sonbas').textContent = kazandi ? 'Kilim tamam!' : 'Yer kalmadı';
  el('sonyazi').textContent = kazandi ? (hepsi ? 'Bütün kilimleri dokudun. Duvarın tamam!' : son ? `Son kilim de bitti. Duvarda ${BOLUM_SAYISI - kayit.bitti.length} boş yer kaldı.` : `${B.ad} duvara asıldı · ${kayit.bitti.length}/${BOLUM_SAYISI}`) : 'Bekleme yerleri doldu. Önce dışarıdan görünen renkleri gönder.';
  el('sonbtn').textContent = kazandi ? (son ? 'Duvara bak' : 'Sonraki kilim') : 'Tekrar dene';
  el('sonbtn').onclick = () => (kazandi && son ? duvarAc() : bolumAc(kazandi ? L + 1 : L, !kazandi));
  const k = el('sonresim');
  k.hidden = !kazandi; if (kazandi) minyatur(k, B, 6);
  el('sonyildiz').hidden = el('sonsure').hidden = !kazandi;
  if (kazandi) {
    el('sonyildiz').textContent = yildizYaz(sonY);
    el('sonyildiz').setAttribute('aria-label', `5 üzerinden ${sonY} yıldız`);
    const h = sonrakiHedef(bitisSn, sinir), r = enIyi(L);
    el('sonsure').textContent = `${sureYaz(bitisSn)}${oncekiRekor ? (rekorMu ? ' · yeni rekorun!' : ` · rekorun ${sureYaz(oncekiRekor)}`) : ''}` +
      (h ? ` · ${sonY + 1} yıldız için ${sureYaz(h)}` : '') + (r && r.u !== kim ? ` · en iyi: ${sureYaz(r.s)} (${r.ad})` : '');
  }
  el('son').hidden = false; el('sonbtn').focus();
}

// ---- liderlik tablosu: Claude sayfasında paylaşılan veri, başka yerde yalnızca kişisel rekorlar ----
// ortak = { yaz(o), tazele?() }: Claude sayfasında Claude verisi, GitHub sürümünde Firebase
let ortak = null, kisi = null, kim = null, skorlar = [], adlar = {}, yaziyor = Promise.resolve(), ilkListe = true;
const ozet = () => {
  const t = {};
  for (const i of kayit.bitti) { const s = kayit.ist[i]; if (s?.s) t[i] = [s.s, s.y || 1]; }
  const d = Object.values(t);
  return { u: kim, ad: kayit.ad || '', y: d.reduce((a, v) => a + v[1], 0), k: d.length, s: Math.round(d.reduce((a, v) => a + v[0], 0) * 10) / 10, t, z: Date.now() };
};
function skorGonder() {
  if (!ortak || !kim) return;
  const o = ozet();
  yaziyor = yaziyor.then(() => ortak.yaz(o)).catch(() => {});
}
// Bir kilim için tüm oyuncular arasındaki en iyi süre
function enIyi(i) {
  let r = null;
  for (const s of skorlar) { const v = s.t?.[i]; if (v && (!r || v[0] < r.s)) r = { s: v[0], u: s.u, ad: adBul(s) }; }
  return r;
}
// Oyuncunun kendi yazdığı ad; yoksa Claude profil adı
const adBul = (s) => (typeof s.ad === 'string' && s.ad.trim()) || adlar[s.u] || 'Oyuncu';
const adTemizle = (t) => String(t || '').replace(/\s+/g, ' ').trim().slice(0, 16);
function adSor(zorunlu) {
  const e = el('adekran'), g = el('adgir'), b = el('adtamam');
  el('adbas').textContent = zorunlu ? 'Hoş geldin!' : 'Adını değiştir'; b.textContent = zorunlu ? 'Başla' : 'Kaydet';
  el('advazgec').hidden = zorunlu; el('advazgec').onclick = () => { e.hidden = true; };
  g.value = kayit.ad || ''; b.disabled = !adTemizle(g.value);
  g.oninput = () => { b.disabled = !adTemizle(g.value); };
  el('adform').onsubmit = (ev) => {
    ev.preventDefault();
    const a = adTemizle(g.value); if (!a) return;
    kayit.ad = a; kaydet(); e.hidden = true; skorGonder();
    if (!el('duvar').hidden && sekme === 'lider') liderCiz();
  };
  e.onclick = (ev) => { if (!zorunlu && ev.target === e) e.hidden = true; };
  e.hidden = false; setTimeout(() => g.focus(), 50);
}
async function adCoz() {
  if (!kisi) return;
  try { const p = await kisi.profiles(skorlar.map((s) => s.u)); for (const s of skorlar) adlar[s.u] = p?.[s.u]?.name || 'Oyuncu'; } catch {}
  if (!el('duvar').hidden && sekme === 'lider') liderCiz();
}
// Sunucudan gelen liste; ilk gelişte bu cihazdaki rekorlar sunucudakinden farklıysa yüklenir
function skorlarGeldi(liste, kesin = true) {
  skorlar = liste.filter((s) => s && typeof s.u === 'string' && Number.isFinite(s.y) && Number.isFinite(s.k) && Number.isFinite(s.s));
  if (ilkListe && kesin) {
    ilkListe = false;
    const ben = skorlar.find((s) => s.u === kim), o = ozet();
    if ((o.k || o.ad) && (!ben || ben.y !== o.y || ben.k !== o.k || ben.s !== o.s || (ben.ad || '') !== o.ad)) skorGonder();
  }
  if (kisi) adCoz();
  else if (!el('duvar').hidden && sekme === 'lider') liderCiz();
}
(async () => {
  try {
    if (!window.claude?.use) return;
    const [d, u] = await Promise.all([claude.use('db'), claude.use('user')]);
    if (!d || !u) return;
    kisi = u; kim = await u.id(); if (!kim) return;
    ortak = { yaz: (o) => d.doc('skor/' + kim).set(o) };
    d.collection('skor').onSnapshot((q) => skorlarGeldi(q.docs.map((s) => s.data()), !q.metadata?.fromCache), () => {});
  } catch {}
})();

// ---- GitHub sürümü: Firebase (anonim giriş + Firestore, SDK'sız REST) ----
let fbBaglan = () => {};
const FB = typeof FIREBASE_AYAR !== 'undefined' && FIREBASE_AYAR.apiKey && FIREBASE_AYAR.projectId ? FIREBASE_AYAR : null;
async function fbJson(url, secenek) {
  const r = await fetch(url, secenek), j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error?.message || r.status);
  return j;
}
// Her cihaz bir kez anonim hesap alır; kimlik anahtarı süresi dolunca yenilenir
async function fbKimlik() {
  let g = null; try { g = JSON.parse(localStorage.getItem('kilim-fb')); } catch {}
  if (g?.anahtar && g.bitis > Date.now() + 60000) return g;
  const k = encodeURIComponent(FB.apiKey);
  if (g?.yenile) {
    try {
      const j = await fbJson(`https://securetoken.googleapis.com/v1/token?key=${k}`, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: 'grant_type=refresh_token&refresh_token=' + encodeURIComponent(g.yenile) });
      g = { uid: j.user_id, anahtar: j.id_token, yenile: j.refresh_token, bitis: Date.now() + j.expires_in * 1000 };
    } catch { g = null; }
  } else g = null;
  if (!g) {
    const j = await fbJson(`https://identitytoolkit.googleapis.com/v1/accounts:signUp?key=${k}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{"returnSecureToken":true}' });
    g = { uid: j.localId, anahtar: j.idToken, yenile: j.refreshToken, bitis: Date.now() + j.expiresIn * 1000 };
  }
  try { localStorage.setItem('kilim-fb', JSON.stringify(g)); } catch {}
  return g;
}
if (FB && !window.claude?.use) {
  const kok = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(FB.projectId)}/databases/(default)/documents/skor`;
  let son = 0;
  const tazele = async (zorla) => {
    if (!zorla && Date.now() - son < 5000) return;
    son = Date.now();
    try {
      const j = await fbJson(`${kok}?pageSize=300&key=${encodeURIComponent(FB.apiKey)}`);
      skorlarGeldi((j.documents || []).map((d) => {
        // u belge adından (başkası adına yazılamaz); y ve k sunucu kurallarının denetlediği alanlardan
        try { return { ...JSON.parse(d.fields.v.stringValue), u: d.name.split('/').pop(), y: +d.fields.y.integerValue, k: +d.fields.k.integerValue }; } catch { return null; }
      }));
    } catch {}
  };
  let baglaniyor = false;
  fbBaglan = async () => {
    if (ortak || baglaniyor) return;
    baglaniyor = true;
    try {
      kim = (await fbKimlik()).uid;
      ortak = {
        yaz: async (o) => {
          const g = await fbKimlik();
          await fbJson(`${kok}/${encodeURIComponent(g.uid)}?key=${encodeURIComponent(FB.apiKey)}`, {
            method: 'PATCH', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + g.anahtar },
            body: JSON.stringify({ fields: { v: { stringValue: JSON.stringify({ ...o, u: g.uid }) }, y: { integerValue: String(o.y) }, k: { integerValue: String(o.k) } } }),
          });
          const i = skorlar.findIndex((s) => s.u === g.uid);
          if (i >= 0) skorlar[i] = { ...o, u: g.uid }; else skorlar.push({ ...o, u: g.uid });
          if (!el('duvar').hidden && sekme === 'lider') liderCiz();
        },
        tazele,
      };
      await tazele(true);
    } catch {}
    baglaniyor = false;
  };
  fbBaglan();
}
let sekme = 'duvar';
function sekmeAc(s) {
  sekme = s;
  el('izgara').hidden = s !== 'duvar'; el('lider').hidden = s !== 'lider'; el('raporbtn').hidden = s !== 'duvar';
  el('sekduvar').setAttribute('aria-selected', s === 'duvar'); el('seklider').setAttribute('aria-selected', s === 'lider');
  if (s === 'lider') { liderCiz(); if (ortak) ortak.tazele?.(); else fbBaglan(); }
}
function liderCiz() {
  const kutu = el('lider'); kutu.textContent = '';
  const satir = (sira, ad, o, ben) => {
    const d = document.createElement('div'); d.className = 'sira' + (ben ? ' ben' : '');
    for (const [c, t] of [['no', sira], ['isim', ad], ['yil', `★ ${o.y}`], ['kil', `${o.k} kilim`], ['top', sureYaz(o.s)]]) {
      const s = document.createElement('span'); s.className = c; s.textContent = t; d.append(s);
    }
    kutu.append(d);
  };
  const not = (t) => { const p = document.createElement('p'); p.className = 'not'; p.textContent = t; kutu.append(p); };
  const benAd = kayit.ad ? `${kayit.ad} (sen)` : 'Sen';
  const adDegis = () => { const b = document.createElement('button'); b.className = 'adbtn'; b.textContent = 'Adını değiştir'; b.onclick = () => adSor(false); kutu.append(b); };
  if (!ortak) {
    not(FB ? 'Liderlik tablosuna bağlanılamadı (internet yok mu?). Burada senin rekorların var.' : 'Ortak liderlik tablosu henüz bağlı değil. Burada senin rekorların var.');
    satir(1, benAd, ozet(), true);
    adDegis();
    return;
  }
  const liste = [...skorlar];
  const ben = ozet(); if (!liste.some((s) => s.u === kim) && ben.k) liste.push(ben);
  liste.sort((a, b) => b.y - a.y || b.k - a.k || a.s - b.s);
  if (!liste.length) not('Henüz kimse kilim bitirmedi. İlk sen ol!');
  liste.slice(0, 50).forEach((s, j) => satir(j + 1, s.u === kim ? benAd : adBul(s), s, s.u === kim));
  not('Sıralama: toplam yıldız, sonra kilim sayısı, sonra toplam süre.');
  adDegis();
}

// ---- koleksiyon duvarı ve test istatistikleri ----
function minyatur(cnv, b, olcek) {
  const p = Math.max(2, Math.round(olcek)), sac = p * 2;
  cnv.width = b.W * p; cnv.height = b.H * p + sac * 2;
  const k = cnv.getContext('2d');
  k.fillStyle = '#e9dcc0';
  for (let x = 0; x < b.W * 2; x++) { k.fillRect(x * p / 2 + p / 4, 0, 1, sac); k.fillRect(x * p / 2 + p / 4, sac + b.H * p, 1, sac); }
  b.hedef.forEach((r, i) => { k.fillStyle = RENK[r]; k.fillRect((i % b.W) * p, sac + Math.floor(i / b.W) * p, p, p); });
}
const resimler = new Map();
function duvarAc() {
  const izgara = el('izgara'); izgara.textContent = '';
  for (let i = 0; i < BOLUM_SAYISI; i++) {
    const btn = document.createElement('button'), bitti = kayit.bitti.includes(i), acik = i <= kayit.acik;
    btn.className = 'karo' + (bitti ? ' bitti' : acik ? ' acik' : '');
    btn.disabled = !acik;
    btn.setAttribute('aria-label', `${i + 1}. bölüm${bitti ? ', tamamlandı' : acik ? ', açık' : ', kilitli'}`);
    if (bitti) {
      if (!resimler.has(i)) { const c = document.createElement('canvas'); minyatur(c, bolum(i), 4); resimler.set(i, c.toDataURL()); }
      const im = new Image(); im.src = resimler.get(i); im.alt = ''; btn.append(im);
      const s = kayit.ist[i], e = document.createElement('span'); e.className = 'etiket';
      if (s?.s) { const y = document.createElement('b'); y.textContent = '★'.repeat(s.y || 1); e.append(y, '\n' + sureYaz(s.s)); }
      btn.append(e);
      btn.setAttribute('aria-label', `${i + 1}. bölüm, tamamlandı${s?.s ? `, ${s.y || 1} yıldız, ${sureYaz(s.s)}` : ''}`);
    } else btn.textContent = acik ? i + 1 : '';
    btn.onclick = () => bolumAc(i);
    izgara.append(btn);
  }
  el('duvarsay').textContent = `${kayit.bitti.length}/${BOLUM_SAYISI} kilim`;
  el('duvar').hidden = false; sekmeAc(sekme);
  izgara.children[Math.max(0, kayit.acik - 6)]?.scrollIntoView({ block: 'start' });
}
// Test oyuncularından toplanacak kısa rapor
function rapor() {
  const ids = Object.keys(kayit.ist).map(Number).sort((a, b) => a - b);
  const sat = ids.map((i) => { const s = kayit.ist[i]; return `${i + 1}\t${s.d}\t${s.k}\t${s.s || '-'}\t${s.y || '-'}\t${s.h || '-'}`; });
  const gun = Math.max(1, Math.ceil((Date.now() - kayit.ilk) / 864e5));
  return `Kilim test raporu\nBiten kilim: ${kayit.bitti.length}/${BOLUM_SAYISI}\nAçılış sayısı: ${kayit.oturum} (${gun} gün)\n` +
    `Toplam deneme: ${ids.reduce((a, i) => a + kayit.ist[i].d, 0)}, kayıp: ${ids.reduce((a, i) => a + kayit.ist[i].k, 0)}\n\n` +
    `Bölüm\tDeneme\tKayıp\tEn iyi sn\tYıldız\tDokunuş\n${sat.join('\n')}`;
}

// ---- dokunma ----
cv.addEventListener('pointerdown', (e) => {
  if (st.sonuc) return;
  const r = cv.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top, t = performance.now();
  const yakin = ([px, py], R) => (x - px) ** 2 + (y - py) ** 2 <= (R + 10) ** 2;
  let kaynak = null, from;
  st.yer.forEach((yy, k) => { if (yy && yakin(yerKonum(k), lay.yr)) { kaynak = { yer: k }; from = yerKonum(k); } });
  st.kolon.forEach((col, k) => { if (col[0] && yakin([lay.kolX[k], lay.kolY], lay.R)) { kaynak = { kolon: k }; from = [lay.kolX[k], lay.kolY]; } });
  if (!kaynak) return;
  const m = gonder(st, kaynak);
  if (!m) { cal('hayir'); titret(30); return; }
  if (!ilkDokunus) { ist(L).d++; kaydet(); } // deneme ilk hamlede sayılır: yenileme deneme sayılmaz
  ilkDokunus = true; sonHamle = t; dokunus++;
  ucus.set(m.id, { x: from[0], y: from[1], t });
  cal('gonder'); titret(10);
});

// ---- döngü ----
let ac0 = 0, onceki = performance.now(), sonGosterilen = -1;
function dongu(t) {
  const dt = Math.min(100, t - onceki); onceki = t; // uygulamadan çıkılınca kareler durur: oyun da süre de ilerlemez
  if (!el('duvar').hidden || !el('adekran').hidden) { sonHamle += dt; requestAnimationFrame(dongu); return; } // duvar ya da ad ekranı açıkken duraklat
  ac0 += dt;
  if (ilkDokunus && !st.sonuc) { sureMs += dt; const s = Math.floor(sureMs / 100) / 10; if (s !== sonGosterilen) { sonGosterilen = s; el('sure').textContent = sureYaz(s); } }
  while (ac0 >= TICK) { isle(adim(st), t); ac0 -= TICK; }
  cer(t);
  requestAnimationFrame(dongu);
}
new ResizeObserver(() => olc()).observe(cv);
el('tekrar').onclick = () => bolumAc(L, true);
addEventListener('pagehide', yarimSakla);
document.addEventListener('visibilitychange', () => document.hidden && yarimSakla());
function sesCiz() {
  el('sesbtn').innerHTML = `<svg viewBox="0 0 24 24"><path d="M4 9v6h4l5 4V5L8 9z"/>${kayit.ses ? '<path d="M16.500 9q2 3 0 6M19 6.500q4 5.500 0 11"/>' : '<path d="M17 9.500l5 5M22 9.500l-5 5"/>'}</svg>`;
  el('sesbtn').setAttribute('aria-label', kayit.ses ? 'Sesi kapat' : 'Sesi aç');
}
el('sesbtn').onclick = () => { kayit.ses = !kayit.ses; kaydet(); sesCiz(); };
sesCiz();
el('duvarbtn').onclick = duvarAc;
el('kapat').onclick = () => { el('duvar').hidden = true; };
el('sekduvar').onclick = () => sekmeAc('duvar');
el('seklider').onclick = () => sekmeAc('lider');
el('sonlider').onclick = () => { duvarAc(); sekmeAc('lider'); };
el('raporbtn').onclick = async () => {
  const m = rapor();
  try { await navigator.clipboard.writeText(m); el('raporbtn').textContent = 'Kopyalandı'; }
  catch { el('raportxt').hidden = false; el('raportxt').value = m; el('raportxt').select(); el('raporbtn').textContent = 'Metni elle kopyala'; }
  setTimeout(() => (el('raporbtn').textContent = 'Test raporunu kopyala'), 2500);
};
if ('serviceWorker' in navigator && location.protocol === 'https:' && !location.hostname.endsWith('claude.ai')) navigator.serviceWorker.register('sw.js').catch(() => {});
window.kilimTest = { durum: () => st, oneri, rapor, git: bolumAc, kayit: () => kayit, duvarAc, lay: () => lay,
  ileri: (n) => { for (let k = 0; k < n; k++, sureMs += ilkDokunus && !st.sonuc ? TICK : 0) isle(adim(st), performance.now()); cer(performance.now()); } }; // tarayıcı testleri için
bolumAc(Math.min(kayit.acik, BOLUM_SAYISI - 1)); // her zaman en ilerideki kilimden sürer
if (!kayit.ad) adSor(true);
requestAnimationFrame(dongu);
}
