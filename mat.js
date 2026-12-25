// mat.js: czytanie wzorów wpisanych z klawiatury i sprawdzanie odpowiedzi.
// Działa w przeglądarce (window.Mat) i w Node (module.exports).
(function (g) {
'use strict';

class Skladnia extends Error {}
const SUP = {'⁰':'0','¹':'1','²':'2','³':'3','⁴':'4','⁵':'5','⁶':'6','⁷':'7','⁸':'8','⁹':'9','⁻':'-','⁺':'+','ˣ':'x'};
const FUN = {sin:'sin',cos:'cos',tg:'tg',tan:'tg',ctg:'ctg',cot:'ctg',ln:'ln',arcsin:'arcsin',arccos:'arccos',arctg:'arctg',arctan:'arctg',arcctg:'arcctg',exp:'exp',abs:'abs'};
const NAZWY = [...Object.keys(FUN),'sqrt','pierw','root','log','pi','inf'].sort((a, b) => b.length - a.length);

/* ---------- parser ---------- */
function norm(s) {
  return String(s)
    .replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹⁻⁺ˣ]+/g, m => '^(' + [...m].map(c => SUP[c]).join('') + ')')
    .replace(/[−–—]/g, '-').replace(/[·×∙⋅]/g, '*').replace(/[÷:]/g, '/')
    .replace(/½/g, '(1/2)').replace(/∛/g, '√[3]').replace(/∜/g, '√[4]')
    .replace(/(\d),(\d)/g, '$1.$2').replace(/π/g, ' pi ').replace(/∞/g, ' inf ')
    .replace(/\bconst\b\.?/gi, 'C');
}
function tokeny(s) {
  s = norm(s);
  if (/∫/.test(s)) throw new Skladnia('Znak całki zostawiamy w treści. Tu wpisz samą funkcję.');
  if (/d\s*x\s*$/.test(s)) throw new Skladnia('Bez $dx$ na końcu: w wyniku już go nie ma.');
  const out = []; let i = 0;
  while (i < s.length) {
    const c = s[i];
    if (/\s/.test(c)) { i++; continue; }
    const m = /^\d+(\.\d+)?/.exec(s.slice(i));
    if (m) { out.push({k:'n', v:parseFloat(m[0]), s:m[0]}); i += m[0].length; continue; }
    if ('+-*/^()[]|√,;_'.includes(c)) { out.push({k:c}); i++; continue; }
    const r = s.slice(i).toLowerCase(), nm = NAZWY.find(n => r.startsWith(n));
    if (nm) {
      out.push(nm === 'pi' || nm === 'inf' ? {k:'c', v:nm} : nm === 'sqrt' ? {k:'√'} : nm === 'pierw' || nm === 'root' ? {k:'root'} : nm === 'log' ? {k:'log'} : {k:'f', v:FUN[nm]});
      i += nm.length; continue;
    }
    if (c === 'C' || c === 'c') { out.push({k:'v', v:'C'}); i++; continue; }
    if (c === 'e' || c === 'E') { out.push({k:'c', v:'e'}); i++; continue; }
    if (c === 'X') { out.push({k:'v', v:'x'}); i++; continue; }
    if (/[a-z]/.test(c)) { out.push({k:'v', v:c}); i++; continue; }
    throw new Skladnia('Nie znam znaku „' + c + '”.');
  }
  return out;
}
function parse(s) {
  const t = tokeny(s); let p = 0, wAbs = 0;
  const is = k => t[p] && t[p].k === k;
  const eat = (k, msg) => { if (!is(k)) throw new Skladnia(msg); p++; };
  if (!t.length) throw new Skladnia('Pusto. Wpisz coś, choćby odważną hipotezę.');
  function expr() {
    let a = term();
    while (is('+') || is('-')) { const k = t[p++].k; a = {t:k, a, b:term()}; }
    return a;
  }
  const start = () => { const k = t[p] && t[p].k; return k === 'n' || k === 'v' || k === 'c' || k === 'f' || k === '(' || k === '√' || k === 'root' || k === 'log' || (k === '|' && !wAbs); };
  function term() {
    let a = unary();
    for (;;) {
      if (is('*') || is('/')) { const k = t[p++].k; a = {t:k, a, b:unary()}; }
      else if (start()) a = {t:'*', a, b:power(), imp:1};
      else return a;
    }
  }
  function unary() {
    if (is('-')) { p++; return {t:'neg', a:unary()}; }
    if (is('+')) { p++; return unary(); }
    return power();
  }
  function wykl() {
    if (is('-')) { p++; return {t:'neg', a:wykl()}; }
    if (is('+')) { p++; return wykl(); }
    return power();
  }
  function power() {
    const a = atom();
    if (is('^')) { p++; if (p >= t.length) throw new Skladnia('Po znaku ^ brakuje wykładnika.'); return {t:'^', a, b:wykl()}; }
    return a;
  }
  function nawias() { eat('(', 'Brakuje nawiasu „(”.'); const w = wAbs; wAbs = 0; const a = expr(); wAbs = w; eat(')', 'Nawias się otworzył i nie zamknął.'); return a; }
  function modul() { p++; wAbs++; const a = expr(); wAbs--; eat('|', 'Brakuje drugiej kreski modułu.'); return {t:'abs', a}; }
  function arg() {
    if (is('(')) return nawias();
    if (is('|')) return modul();
    if (is('f') || is('√') || is('root') || is('log')) return power();
    if (!is('n') && !is('v') && !is('c')) throw new Skladnia('Funkcja została bez argumentu, np. „sin” bez $x$.');
    let a = power();
    while (is('n') || is('v') || is('c')) { if (is('v') && t[p].v === 'C') break; a = {t:'*', a, b:power(), imp:1}; }
    return a;
  }
  function atom() {
    const z = t[p];
    if (!z) throw new Skladnia('Wyrażenie urywa się w połowie.');
    if (z.k === 'n') { p++; return {t:'n', v:z.v, s:z.s}; }
    if (z.k === 'v') { p++; return {t:'v', n:z.v}; }
    if (z.k === 'c') { p++; return {t:'c', n:z.v}; }
    if (z.k === '(') return nawias();
    if (z.k === '|') return modul();
    if (z.k === '√') {
      p++; let n = null;
      if (is('[')) { p++; n = expr(); eat(']', 'Brakuje „]” po stopniu pierwiastka.'); }
      return {t:'root', n, a: is('(') ? nawias() : atom()};
    }
    if (z.k === 'root') {
      p++; eat('(', 'Pierwiastek zapisz np. tak: √[7](x^4).'); const n = expr();
      if (!is(',') && !is(';')) throw new Skladnia('Pierwiastek zapisz np. tak: √[7](x^4).');
      p++; const a = expr(); eat(')', 'Nawias się otworzył i nie zamknął.'); return {t:'root', n, a};
    }
    if (z.k === 'log') { p++; let b = {t:'n', v:10, s:'10'}; if (is('_')) { p++; b = atom(); } return {t:'log', b, a:arg()}; }
    if (z.k === 'f') {
      p++; let w = null;
      if (is('^')) { p++; w = is('(') ? nawias() : wykl0(); }
      const a = arg();
      const f = z.v === 'abs' ? {t:'abs', a: a.t === 'abs' ? a.a : a} : z.v === 'exp' ? {t:'^', a:{t:'c', n:'e'}, b:a} : {t:'f', n:z.v, a};
      return w ? {t:'^', a:f, b:w} : f;
    }
    throw new Skladnia(z.k === ')' ? 'Zamknięty nawias, którego nikt nie otworzył.' : 'Coś nie gra przy znaku „' + z.k + '”.');
  }
  function wykl0() { if (is('-')) { p++; return {t:'neg', a:wykl0()}; } const z = t[p++]; if (!z || (z.k !== 'n' && z.k !== 'v')) throw new Skladnia('Po znaku ^ brakuje wykładnika.'); return z.k === 'n' ? {t:'n', v:z.v, s:z.s} : {t:'v', n:z.v}; }
  const a = expr();
  if (p < t.length) throw new Skladnia(t[p].k === ')' ? 'Zamknięty nawias, którego nikt nie otworzył.' : 'Nie rozumiem końcówki zapisu.');
  return a;
}

/* ---------- liczenie ---------- */
function pot(b, w) {
  if (b < 0 && !Number.isInteger(w)) {
    for (let q = 3; q < 40; q += 2) { const pp = Math.round(w * q); if (Math.abs(w * q - pp) < 1e-9) { const r = Math.pow(-b, w); return pp % 2 ? -r : r; } }
    return NaN;
  }
  return Math.pow(b, w);
}
// lz = true: ln u liczony jak ln|u| (łagodnie; brak modułu wychwytujemy osobno)
function ev(n, o, lz) {
  const E = m => ev(m, o, lz);
  switch (n.t) {
    case 'n': return n.v;
    case 'v': return o[n.n] === undefined ? NaN : o[n.n];
    case 'c': return n.n === 'e' ? Math.E : n.n === 'pi' ? Math.PI : Infinity;
    case '+': return E(n.a) + E(n.b);
    case '-': return E(n.a) - E(n.b);
    case '*': return E(n.a) * E(n.b);
    case '/': { const d = E(n.b); return d === 0 ? NaN : E(n.a) / d; }
    case '^': return pot(E(n.a), E(n.b));
    case 'neg': return -E(n.a);
    case 'abs': return Math.abs(E(n.a));
    case 'root': { const s = n.n ? E(n.n) : 2, a = E(n.a); return a < 0 ? (s % 2 ? -Math.pow(-a, 1 / s) : NaN) : Math.pow(a, 1 / s); }
    case 'log': { const a = E(n.a); return a > 0 ? Math.log(a) / Math.log(E(n.b)) : NaN; }
    case 'f': {
      const a = E(n.a);
      switch (n.n) {
        case 'sin': return Math.sin(a); case 'cos': return Math.cos(a);
        case 'tg': return Math.tan(a); case 'ctg': return 1 / Math.tan(a);
        case 'ln': return a > 0 ? Math.log(a) : lz && a < 0 ? Math.log(-a) : NaN;
        case 'arcsin': return Math.asin(a); case 'arccos': return Math.acos(a);
        case 'arctg': return Math.atan(a); case 'arcctg': return Math.PI / 2 - Math.atan(a);
      }
    }
  }
  return NaN;
}
const ma = (n, f) => !!n && typeof n === 'object' && (f(n) || ['a', 'b', 'n'].some(k => n[k] && typeof n[k] === 'object' && ma(n[k], f)));
const maZm = (n, z) => ma(n, m => m.t === 'v' && m.n === z);
const fn = (n, C = 0) => x => ev(n, {x, t:x, C}, true);
const poch = g => x => { const h = 2e-4; return (g(x - 2 * h) - 8 * g(x - h) + 8 * g(x + h) - g(x + 2 * h)) / (12 * h); };
const PKT = [0.37, 0.83, 1.21, 2.05, 2.6, 3.4, 4.1, -0.6, -1.2, -2.2];
const blisko = (a, b, tol = 1e-6) => Math.abs(a - b) <= tol * Math.max(1, Math.abs(b));
function rowne(a, b, pk) {
  let n = 0;
  for (const x of pk || PKT) {
    const u = a(x), w = b(x);
    if (!isFinite(w)) continue;
    if (!isFinite(u)) { if (x > 0) return false; continue; }
    if (!blisko(u, w)) return false;
    n++;
  }
  return n >= 3;
}
function stosunek(a, b, pk) {
  let k = null, n = 0;
  for (const x of pk || PKT) {
    const u = a(x), w = b(x);
    if (!isFinite(u) || !isFinite(w) || Math.abs(w) < 1e-6) continue;
    const r = u / w;
    if (k === null) k = r; else if (!blisko(r, k, 1e-5)) return null;
    n++;
  }
  return n >= 3 && Math.abs(k) > 1e-7 ? k : null;
}
function potegowa(g) {
  const [x1, x2, x3] = [1.21, 2.05, 3.4], a = g(x1), b = g(x2), c = g(x3);
  if (![a, b, c].every(isFinite) || !a || a * b <= 0 || a * c <= 0) return null;
  const n = Math.log(b / a) / Math.log(x2 / x1), m = Math.log(c / a) / Math.log(x3 / x1);
  return Math.abs(n - m) < 1e-6 ? {n, c: a / Math.pow(x1, n)} : null;
}
function skladniki(n, z = 1, out = []) {
  if (n.t === '+' || n.t === '-') { skladniki(n.a, z, out); skladniki(n.b, n.t === '+' ? z : -z, out); }
  else if (n.t === 'neg') skladniki(n.a, -z, out);
  else out.push(z > 0 ? n : {t:'neg', a:n});
  return out;
}

/* ---------- zapis TeX ---------- */
function ulamek(k) { for (let q = 1; q <= 120; q++) { const p = Math.round(k * q); if (Math.abs(k * q - p) < 1e-6 * q) return [p, q]; } return null; }
function liczbaTex(k) {
  const u = ulamek(k);
  if (!u) return String(Math.round(k * 1000) / 1000).replace('.', '{,}');
  return u[1] === 1 ? String(u[0]) : (u[0] < 0 ? '-' : '') + '\\frac{' + Math.abs(u[0]) + '}{' + u[1] + '}';
}
const FT = {sin:'\\sin', cos:'\\cos', ln:'\\ln', tg:'\\operatorname{tg}', ctg:'\\operatorname{ctg}', arcsin:'\\arcsin', arccos:'\\arccos', arctg:'\\operatorname{arctg}', arcctg:'\\operatorname{arcctg}'};
const P = {'+':1, '-':1, neg:2, '*':3, '/':3, '^':5};
const pr = n => P[n.t] || 9;
const naw1 = s => '\\left(' + s + '\\right)';
function argT(a) {
  if (a.t === 'abs') return '\\left|' + tex(a.a, 1) + '\\right|';
  if (a.t === 'v' || a.t === 'n' || a.t === 'c') return ' ' + tex(a);
  if (a.t === '*' && a.a.t === 'n' && a.b.t === 'v') return ' ' + tex(a);
  return naw1(tex(a, 1));
}
function tex(n, p) { // p: wyrażenie stoi na początku, więc minus z licznika może wyjść przed ułamek
  switch (n.t) {
    case 'n': return n.s ? n.s.replace('.', '{,}') : liczbaTex(n.v);
    case 'v': return n.n;
    case 'c': return n.n === 'pi' ? '\\pi' : n.n === 'inf' ? '\\infty' : 'e';
    case '+': return tex(n.a, p) + '+' + (n.b.t === 'neg' ? naw1(tex(n.b, 1)) : tex(n.b));
    case '-': return tex(n.a, p) + '-' + (pr(n.b) <= 2 ? naw1(tex(n.b, 1)) : tex(n.b));
    case 'neg': return '-' + (pr(n.a) <= 2 ? naw1(tex(n.a, 1)) : tex(n.a));
    case '*': {
      const a = pr(n.a) < 3 && !(n.a.t === 'neg') ? naw1(tex(n.a, 1)) : tex(n.a, p);
      const b = pr(n.b) < 3 ? naw1(tex(n.b, 1)) : tex(n.b);
      return a + (/^[\d{]/.test(b) || (/^\\frac/.test(b) && /[\d}]$/.test(a)) ? '\\cdot ' : ' ') + b;
    }
    case '/': return p && n.a.t === 'neg' ? '-\\frac{' + tex(n.a.a, 1) + '}{' + tex(n.b, 1) + '}' : '\\frac{' + tex(n.a) + '}{' + tex(n.b) + '}';
    case '^':
      if (n.b.t === '/' && n.b.a.t === 'neg') return tex({t:'^', a:n.a, b:{t:'neg', a:{t:'/', a:n.b.a.a, b:n.b.b}}});
      if (n.a.t === 'f') return FT[n.a.n] + '^{' + tex(n.b) + '}' + argT(n.a.a);
      return (['v', 'n', 'c', 'abs'].includes(n.a.t) ? tex(n.a) : naw1(tex(n.a, 1))) + '^{' + tex(n.b) + '}';
    case 'abs': return '\\left|' + tex(n.a, 1) + '\\right|';
    case 'root': return '\\sqrt' + (n.n ? '[' + tex(n.n) + ']' : '') + '{' + tex(n.a) + '}';
    case 'log': return '\\log_{' + tex(n.b) + '}' + argT(n.a);
    case 'f': return FT[n.n] + argT(n.a);
  }
  return '?';
}
const $ = n => '$' + tex(n, 1) + '$';

/* ---------- diagnoza błędów ---------- */
function diag(A, f) { // A, f: funkcje liczbowe; porównuje jeden składnik wyniku z jednym składnikiem spod całki
  const dA = poch(A), pf = potegowa(f), pA = potegowa(A);
  if (rowne(dA, f)) return null;
  if (pf && pA) {
    const n = pf.n, n1 = n + 1, m = pA.n, L = liczbaTex;
    if (Math.abs(n1) < 1e-6) return {kod:'logarytm', m:'Tu wykładnik to $-1$, więc reguła potęg kazałaby dzielić przez zero. Z $\\frac{1}{x}$ robi się logarytm.'};
    if (Math.abs(m - n1) < 1e-6) {
      const r = pA.c / (pf.c / n1);
      if (blisko(r, -1)) return {kod:'znak', m: n1 < 0 ? 'Dzielisz przez liczbę ujemną ($' + L(n1) + '$), więc znak się zmienia.' : 'Zły znak. Reszta w porządku.'};
      if (blisko(r, n1)) return {kod:'dzielenie', m:'Wykładnik urósł jak trzeba, ale zabrakło dzielenia przez nowy wykładnik, czyli przez $' + L(n1) + '$.'};
      if (blisko(r, n1 * n1)) return {kod:'dzielenie', m:'Pomnożone przez nowy wykładnik, a trzeba podzielić. Mnożenie to ruch z pochodnej.'};
      if (n && blisko(r, n1 / n)) return {kod:'dzielenie', m:'Podzielone przez stary wykładnik. Najpierw dodaj jeden, potem dziel przez nowy, czyli przez $' + L(n1) + '$.'};
      return {kod:'wspolczynnik', m:'Potęga dobra, współczynnik nie. Pochodna twojego wyniku jest $' + L(r) + '$ razy taka jak trzeba.'};
    }
    if (Math.abs(m - n + 1) < 1e-6) return {kod:'pochodna', m:'Wykładnik zmalał, czyli policzyłaś pochodną. Całka idzie w drugą stronę: dodaj jeden, podziel.'};
    if (Math.abs(n) < 1e-6 && Math.abs(m) < 1e-6) return {kod:'wykladnik', m:'Stała po scałkowaniu dostaje $x$: z $' + L(pf.c) + '$ robi się $' + L(pf.c) + 'x$.'};
    if (Math.abs(m - n) < 1e-6) return {kod:'wykladnik', m:'Wykładnik stoi w miejscu. Przy całkowaniu rośnie o jeden: tu do $' + L(n1) + '$.'};
    return {kod:'wykladnik', m:'Wykładnik się nie zgadza: $' + L(n) + '+1=' + L(n1) + '$, a u ciebie jest $' + L(m) + '$.'};
  }
  const k = stosunek(dA, f);
  if (k !== null) return blisko(k, -1, 1e-5)
    ? {kod:'znak', m:'Zgadza się wszystko oprócz znaku: pochodna wychodzi z przeciwnym.'}
    : {kod:'wspolczynnik', m:'Kształt dobry, współczynnik nie. Pochodna twojego wyniku jest $' + liczbaTex(k) + '$ razy taka jak trzeba.'};
  if (rowne(A, poch(f))) return {kod:'pochodna', m:'To jest pochodna, a miała być całka. Właściwa ulica, tylko pod prąd.'};
  return {kod:'inne', m:''};
}
function poSkladnikach(A, f) {
  const fs = skladniki(f), as = skladniki(A).filter(a => !maZm(a, 'C'));
  if (fs.length < 2 || as.length < 1) return null;
  const wolneF = fs.slice(), dobre = [], zle = [];
  for (const a of as) {
    const d = poch(fn(a)), i = wolneF.findIndex(q => rowne(d, fn(q)));
    if (i >= 0) { dobre.push(a); wolneF.splice(i, 1); } else zle.push(a);
  }
  if (!dobre.length) return null;
  const linie = [], kody = [];
  for (const a of zle) {
    const ga = fn(a);
    let i = wolneF.findIndex(q => stosunek(poch(ga), fn(q)) !== null);
    if (i < 0) i = wolneF.findIndex(q => rowne(ga, poch(fn(q))));
    if (i < 0) i = wolneF.findIndex(q => potegowa(ga) && potegowa(fn(q)));
    if (i < 0 && wolneF.length) i = 0;
    if (i < 0) { linie.push('Skąd wziął się składnik ' + $(a) + '? Pod całką nic mu nie odpowiada.'); kody.push('skladnik'); continue; }
    const q = wolneF.splice(i, 1)[0], d = diag(ga, fn(q));
    linie.push('Do poprawy: ' + $(a) + '. ' + (d && d.m ? d.m : 'Pochodna tego kawałka nie daje ' + $(q) + '.')); kody.push(d ? d.kod : 'skladnik');
  }
  for (const q of wolneF) { linie.push('Zgubił się składnik z ' + $(q) + '.'); kody.push('skladnik'); }
  return {kod: kody.find(k => k !== 'inne') || 'skladnik', m: 'Dobrze: ' + dobre.map($).join(', ') + '. ' + linie.join(' ')};
}

/* ---------- sprawdzanie ---------- */
const NAW = /\^(-?\d+)\/(\d+)/g;
function zNawiasem(txt, spr) { // x^2/3 zamiast x^(2/3)
  const t = norm(txt); if (!NAW.test(t)) return null; NAW.lastIndex = 0;
  const r = spr(t.replace(NAW, '^($1/$2)'));
  if (r !== 'ok' && r !== 'prawie') return null;
  return {wynik:'skladnia', m:'Mam przeczucie, że chodziło ci o ułamek w wykładniku. Weź go w nawias, np. x^(2/3), bo teraz czytam to jako ' + $(parse(txt)) + '. Tego nie liczę jako błędu.'};
}
function calka(z, txt, bezN) {
  const A = parse(txt), f = parse(z.f), fe = z.rozpisane ? parse(z.rozpisane) : f, pk = z.punkty;
  const gA = fn(A), gf = fn(f), dA = poch(gA), jestC = maZm(A, 'C');
  if (ma(A, m => m.t === 'v' && !['x', 'C'].includes(m.n))) return {wynik:'skladnia', m:'Zmienną jest tu $x$, a widzę jeszcze inną literę.'};
  let zleC = false;
  if (jestC) { const g1 = fn(A, 1), r = PKT.filter(x => Math.abs(gA(x)) < 1e7).map(x => g1(x) - gA(x)).filter(isFinite); zleC = !r.length || r.some(v => !blisko(v, r[0])) || Math.abs(r[0]) < 1e-9; }
  if (rowne(dA, gf, pk)) {
    if (zleC) return {wynik:'prawie', kod:'brakC', m:'Funkcja dobra, ale $C$ ma być **dodane** na końcu, a nie przez coś mnożone.'};
    const bezM = PKT.some(x => isFinite(gf(x)) && isFinite(gA(x)) && !isFinite(ev(A, {x, C:0}, false)));
    if (!jestC && bezM) return {wynik:'prawie', kod:'brakC', m:'Rachunek bezbłędny, zostały dwie formalności: moduł w logarytmie i $+C$. Dopisz obie.'};
    if (!jestC) return {wynik:'prawie', kod:'brakC', m:'Całkowanie bezbłędne, brakuje tylko $+C$. Na kolokwium to zwykle stracony punkt, tutaj tylko uwaga na marginesie. Dopisz.'};
    if (bezM) return {wynik:'prawie', kod:'modul', m:'Gra wszystko poza jednym: w logarytmie potrzebne są kreski modułu. Bez nich wzór nie działa tam, gdzie argument jest ujemny.'};
    return {wynik:'ok'};
  }
  if (!bezN) { const n = zNawiasem(txt, t => calka(z, t, 1).wynik); if (n) return n; }
  if (rowne(gA, gf, pk)) {
    if (jestC) return {wynik:'zle', kod:'inne', m:'To nadal funkcja spod całki, tylko z dopisanym $C$. Samo $C$ jeszcze niczego nie całkuje.'};
    return tex(A) === tex(f) ? {wynik:'krok', m:'To na razie treść zadania. Teraz zrób z nią coś.'} : {wynik:'krok', dobry:1, m:'Zgadza się, to ta sama funkcja w wygodniejszej postaci. Teraz całkuj.'};
  }
  for (const p of z.pulapki || []) if (rowne(dA, poch(fn(parse(p.w))), pk)) return {wynik:'zle', kod:p.kod || 'inne', m:p.m};
  const d = diag(gA, gf);
  if (d.kod !== 'inne') return {wynik:'zle', ...d};
  const s = poSkladnikach(A, fe);
  if (s) return {wynik:'zle', ...s};
  return {wynik:'zle', kod:'inne', m:'Pochodna tego wyniku nie daje funkcji spod całki. Zrób test pochodnej i zobacz, w którym miejscu się rozjeżdża.'};
}
function rownosc(z, txt, bezN) {
  const A = parse(txt), T = parse(z.odp), pk = z.punkty, gA = fn(A), gT = fn(T);
  if (maZm(A, 'C') && rowne(gA, gT, pk)) return {wynik:'prawie', kod:'inne', m: z.zC || 'Tu $C$ nie jest potrzebne: niczego nie całkujesz, tylko przepisujesz.'};
  if (rowne(gA, gT, pk)) {
    const b = z.bez || [];
    if (b.includes('pierw') && ma(A, m => m.t === 'root')) return {wynik:'krok', m:'Wartość się zgadza, ale pierwiastek wciąż siedzi w zapisie. Zamień go na potęgę.'};
    if (b.includes('ulamek') && ma(A, m => m.t === '/' && maZm(m.b, 'x'))) return {wynik:'krok', m:'Wartość dobra, ale $x$ nadal siedzi w mianowniku. Uprość albo przenieś go na górę z minusem w wykładniku.'};
    if (z.skladniki && (skladniki(A).length < z.skladniki || ma(A, m => m.t === '/' && skladniki(m.a).length > 1))) return {wynik:'krok', m:'To ta sama funkcja, ale jeszcze nierozdzielona. Każdy składnik licznika dostaje własny ułamek.'};
    return {wynik:'ok'};
  }
  if (!bezN) { const n = zNawiasem(txt, t => rownosc(z, t, 1).wynik); if (n) return n; }
  for (const p of z.pulapki || []) if (rowne(gA, fn(parse(p.w)), pk)) return {wynik:'zle', kod:p.kod || 'inne', m:p.m};
  const k = stosunek(gA, gT, pk);
  if (k !== null && blisko(k, -1)) return {wynik:'zle', kod:'znak', m:'Znak się odwrócił. Reszta dobrze.'};
  const u = gA(2), w = gT(2), F = v => '$' + String(Math.round(v * 100) / 100).replace('.', '{,}') + '$';
  return {wynik:'zle', kod:z.kod || 'inne', m:'To nie jest ta sama funkcja.' + (isFinite(u) && isFinite(w) && Math.abs(u - w) > 0.01 ? ' Kontrola na liczbach: dla $x=2$ powinno wyjść około ' + F(w) + ', a wychodzi ' + F(u) + '.' : '')};
}
function liczba(z, txt) {
  if (/nie\s*istnieje|brak/i.test(txt)) return /nie\s*istnieje|brak/i.test(z.odp) ? {wynik:'ok'} : {wynik:'zle', kod:z.kod || 'inne', m:'Istnieje, spokojnie. Spróbuj ją policzyć.'};
  const A = parse(txt);
  if (maZm(A, 'x')) return {wynik:'skladnia', m:'Tu potrzebuję samej liczby, bez $x$.'};
  const v = ev(A, {}), w = /nie\s*istnieje|brak/i.test(z.odp) ? NaN : ev(parse(z.odp), {});
  if (v === w || Math.abs(v - w) <= (z.tol || 1e-6) * Math.max(1, Math.abs(w))) return {wynik:'ok'};
  for (const p of z.pulapki || []) { const q = ev(parse(p.w), {}); if (v === q || Math.abs(v - q) < 1e-6) return {wynik:'zle', kod:p.kod || 'inne', m:p.m}; }
  if (Math.abs(v + w) < 1e-6) return {wynik:'zle', kod:'znak', m:'Liczba dobra, znak odwrotny.'};
  return {wynik:'zle', kod:z.kod || 'inne', m:'Nie tym razem. Policz jeszcze raz, powoli.'};
}
function tekst(z, txt) {
  const n = s => String(s).toLowerCase().replace(/[−–—]/g, '-').replace(/∞/g, 'inf').replace(/[⟨⟩<>]/g, c => '⟨<'.includes(c) ? '[' : ']').replace(/\s+/g, '').replace(/,/g, ';');
  const t = n(txt); if (!t) return {wynik:'skladnia', m:'Pusto. Wpisz coś, choćby odważną hipotezę.'};
  if ([].concat(z.odp).some(o => n(o) === t)) return {wynik:'ok'};
  for (const p of z.pulapki || []) if (n(p.w) === t) return {wynik:'zle', kod:p.kod || 'inne', m:p.m};
  return {wynik:'zle', kod:z.kod || 'inne', m:'Nie tym razem.'};
}
const TRYBY = {calka, rownosc, liczba, tekst};
function sprawdz(z, txt) {
  try { return TRYBY[z.tryb || 'calka'](z, txt); }
  catch (e) { if (e instanceof Skladnia) return {wynik:'skladnia', m:e.message}; throw e; }
}
function podglad(txt) { try { return {tex: tex(parse(txt), 1)}; } catch (e) { return {blad: e.message}; } }

/* ---------- kontrola pliku lekcji ---------- */
function waliduj(L) {
  const b = [], TYPY = ['info', 'wybor', 'wpisz', 'blad', 'dopasuj', 'widget'];
  if (!L || typeof L !== 'object') return ['Plik nie zawiera lekcji.'];
  if (L.format !== 'korki-lekcja') b.push('To nie jest plik lekcji do tej apki (brak znacznika „korki-lekcja”).');
  if (L.wersja > 1) b.push('Lekcja jest w nowszej wersji formatu niż ta apka.');
  if (!/^[a-z0-9-]+$/.test(L.id || '')) b.push('Brakuje poprawnego pola „id”.');
  if (!L.tytul) b.push('Brakuje tytułu.');
  if (!Array.isArray(L.moduly) || !L.moduly.length) return b.concat('Brakuje modułów.');
  const ids = new Set();
  L.moduly.forEach((m, i) => {
    const g = 'Moduł ' + (i + 1);
    if (!m.id || ids.has(m.id)) b.push(g + ': brak „id” albo powtórzone.'); ids.add(m.id);
    if (!m.tytul) b.push(g + ': brak tytułu.');
    const kr = [...(m.kroki || []), ...(m.test || []), ...(m.zadania || [])];
    if (!kr.length) b.push(g + ': nie ma żadnych kroków.');
    kr.forEach((k, j) => {
      const h = g + ', krok ' + (j + 1), typ = k.typ || 'wpisz';
      if (!TYPY.includes(typ)) return b.push(h + ': nieznany typ „' + typ + '”.');
      if (typ === 'wybor' && !(Array.isArray(k.opcje) && k.opcje.some(o => o.ok))) b.push(h + ': żadna odpowiedź nie jest poprawna.');
      if (typ === 'dopasuj' && !Array.isArray(k.pary)) b.push(h + ': brak par.');
      if (typ === 'blad' && !(k.linie && k.linie[k.bledna])) b.push(h + ': nie wskazano błędnej linii.');
      if (typ === 'wpisz') {
        const wz = k.F || [].concat(k.odp || [])[0];
        if (!TRYBY[k.tryb || 'calka']) b.push(h + ': nieznany tryb „' + k.tryb + '”.');
        else if (!wz) b.push(h + ': brak wzorcowej odpowiedzi.');
        else { const r = sprawdz(k, wz); if (r.wynik !== 'ok') b.push(h + ': wzorcowa odpowiedź nie przechodzi własnego sprawdzenia (' + (r.m || r.wynik) + ')'); }
      }
    });
  });
  return b;
}

const Mat = {parse, ev, tex: n => tex(n, 1), fn, poch, sprawdz, podglad, waliduj, skladniki, maZm, liczbaTex};
if (typeof module !== 'undefined' && module.exports) module.exports = Mat; else g.Mat = Mat;
})(typeof window !== 'undefined' ? window : globalThis);
