// Rundgang (seit CCCXVII, Davids Wunsch vom 3.12.2026): ein gemeinsamer Baustein für alle Seiten von Aude (Aude selbst, Cursus, Tabula,
// Schreiben, Fabrica). Ein gelber Lichtkegel zeigt auf eine Stelle, eine Karte daneben erklärt sie und führt sie mit einer kleinen Vorführung vor.
// Diese Datei gibt es zweimal: famulus-app/public/rundgang.js und tabula/rundgang.js. Beide müssen gleich sein (Test aude-teile.test.mjs).
//
//   Rundgang.start(schritte, { name, bereich, ab, fertig })   schritte: Liste oder Funktion, die die Liste liefert
//   Rundgang.einmal(name, schritte, opt)                       nur, wenn dieser Rundgang auf dem Gerät noch nicht gelaufen ist
//   Rundgang.taste("K") → "⌘K" am Mac, sonst "Strg K"; Rundgang.MAC, Rundgang.MOD
//   Schritt: { ziel, titel, text, demo, an(demoEl, uhr), vor(), reiter }   ziel: Selektor, Funktion oder Liste davon; ohne Ziel steht die Karte mittig
(function () {
  if (window.Rundgang) return;
  const MAC = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent || "");
  const MOD = MAC ? "⌘" : "Strg";
  const taste = (k, o = {}) => (MAC ? MOD + (o.shift ? "⇧" : "") + (o.alt ? "⌥" : "") + k : MOD + (o.shift ? " Umschalt" : "") + (o.alt ? " Alt" : "") + " " + k);
  const LS = "aude.rundgang";
  const ruhig = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
  const h = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const S = { auf: false, i: 0, L: null, quelle: null, opt: {}, uhr: [], el: null, ziel: null, rect: "", wach: 0 };
  const uhr = (f, ms) => { const t = setTimeout(f, ms); S.uhr.push(t); return t; };
  const gesehenListe = () => { try { return JSON.parse(localStorage.getItem(LS + ".bereiche") || "[]"); } catch { return []; } };
  function gesehen(name) { if (!name) return false; if (name === "aude") { try { return localStorage.getItem(LS) === "1"; } catch { return false; } } return gesehenListe().includes(name); }
  function merken(name) { if (!name) return; try { if (name === "aude") localStorage.setItem(LS, "1"); else { const L = gesehenListe(); if (!L.includes(name)) { L.push(name); localStorage.setItem(LS + ".bereiche", JSON.stringify(L)); } } } catch {} }
  function vergessen() { try { localStorage.removeItem(LS); localStorage.removeItem(LS + ".bereiche"); } catch {} }

  const CSS = `
#rgTour { --rg-gelb: #e2b25c; --rg-karte: #24252a; --rg-tief: #1b1c20; --rg-ink: #f3f0ea; --rg-matt: #cbc6bc; --rg-blass: #8f8b84; --rg-linie: #3a3b41;
  --rg-serif: "Iowan Old Style", "Palatino Linotype", Palatino, Georgia, serif; --rg-ui: system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
  position: fixed; inset: 0; z-index: 2147483000; pointer-events: none; font-family: var(--rg-ui); }
#rgTour[hidden] { display: none; }
#rgTour .rg-deck { position: absolute; inset: 0; pointer-events: auto; }
#rgTour .rg-loch { position: absolute; border-radius: 12px; box-shadow: 0 0 0 9999px rgba(8, 8, 12, .66); outline: 2px solid var(--rg-gelb); outline-offset: 3px; pointer-events: none;
  transition: top .45s cubic-bezier(.2,.8,.2,1), left .45s cubic-bezier(.2,.8,.2,1), width .45s cubic-bezier(.2,.8,.2,1), height .45s cubic-bezier(.2,.8,.2,1); }
#rgTour .rg-loch.mitte { outline-color: transparent; }
#rgTour .rg-loch::after { content: ""; position: absolute; inset: -9px; border-radius: 16px; border: 2px solid var(--rg-gelb); opacity: 0; }
#rgTour .rg-karte { position: absolute; box-sizing: border-box; width: min(384px, calc(100vw - 24px)); max-height: calc(100vh - 24px); overflow: auto; background: var(--rg-karte); color: var(--rg-ink);
  border: 1px solid color-mix(in srgb, var(--rg-gelb) 45%, var(--rg-linie)); border-radius: 14px; box-shadow: 0 22px 60px rgba(0,0,0,.5); padding: 18px 18px 14px; pointer-events: auto;
  transition: top .45s cubic-bezier(.2,.8,.2,1), left .45s cubic-bezier(.2,.8,.2,1); text-align: left; line-height: 1.5; }
#rgTour .rg-kopf { display: flex; align-items: baseline; gap: 10px; margin-bottom: 6px; font-size: 12px; color: var(--rg-gelb); font-variant-numeric: tabular-nums; }
#rgTour .rg-kopf .rg-bereich { color: var(--rg-blass); }
#rgTour h3 { font: 600 21px/1.2 var(--rg-serif); margin: 0 0 8px; color: var(--rg-ink); text-wrap: balance; letter-spacing: 0; }
#rgTour p { margin: 0 0 10px; color: var(--rg-matt); font-size: 14.5px; line-height: 1.55; }
#rgTour p b, #rgTour .rg-demo b { color: var(--rg-ink); font-weight: 600; }
#rgTour kbd { font: 600 12.5px var(--rg-ui); padding: 1px 6px; border-radius: 5px; border: 1px solid var(--rg-linie); border-bottom-width: 2px; background: #2d2e34; color: var(--rg-ink); }
#rgTour .rg-demo { background: var(--rg-tief); border: 1px solid var(--rg-linie); border-radius: 10px; padding: 12px 14px; margin: 4px 0 12px; min-height: 52px; font-size: 14px; color: var(--rg-matt); overflow: hidden; }
#rgTour .rg-fuss { display: flex; align-items: center; justify-content: flex-end; gap: 8px; }
#rgTour .rg-punkte { display: flex; gap: 5px; margin: 2px 0 12px; }
#rgTour .rg-fuss .rg-aus { margin-right: auto; }
#rgTour .rg-punkte i { width: 6px; height: 6px; border-radius: 50%; background: var(--rg-linie); transition: background .3s, width .3s; }
#rgTour .rg-punkte i.an { background: var(--rg-gelb); width: 16px; border-radius: 3px; }
#rgTour .rg-punkte i.fertig { background: color-mix(in srgb, var(--rg-gelb) 55%, var(--rg-linie)); }
#rgTour button { font: 14px var(--rg-ui); border-radius: 9px; min-height: 36px; padding: 0 14px; cursor: pointer; border: 1px solid var(--rg-linie); background: transparent; color: var(--rg-ink); margin: 0; }
#rgTour button.rg-weiter { background: var(--rg-gelb); border-color: var(--rg-gelb); color: #241a05; font-weight: 600; }
#rgTour button.rg-aus { border: 0; color: var(--rg-blass); padding: 0 6px; }
#rgTour button:focus-visible { outline: 2px solid var(--rg-gelb); outline-offset: 2px; }
#rgTour .rg-tippen { color: var(--rg-ink); white-space: pre-wrap; }
#rgTour .rg-tippen::after { content: ""; display: inline-block; width: 2px; height: 1.05em; vertical-align: -2px; margin-left: 1px; background: var(--rg-gelb); }
#rgTour .rg-zeile { display: flex; align-items: center; gap: 9px; padding: 3px 0; }
#rgTour .rg-zeile svg { width: 16px; height: 16px; flex: none; fill: none; stroke: var(--rg-gelb); stroke-width: 1.4; stroke-linecap: round; stroke-linejoin: round; }
#rgTour .rg-karte-klein { border: 1px solid color-mix(in srgb, var(--rg-gelb) 50%, var(--rg-linie)); border-radius: 8px; padding: 8px 10px; }
#rgTour .rg-knopf { display: inline-block; margin-top: 6px; padding: 3px 10px; border-radius: 6px; background: var(--rg-gelb); color: #241a05; font-size: 12.5px; font-weight: 600; }
#rgTour .rg-liste span { display: inline-block; padding: 3px 8px; margin: 2px 3px 2px 0; border-radius: 6px; border: 1px solid var(--rg-linie); transition: border-color .3s, color .3s, background .3s; }
#rgTour .rg-liste span.an { border-color: var(--rg-gelb); color: var(--rg-ink); background: color-mix(in srgb, var(--rg-gelb) 14%, transparent); }
#rgTour .rg-tasten { display: flex; gap: 6px; align-items: center; justify-content: center; padding: 4px 0; }
#rgTour .rg-tasten kbd { font-size: 15px; min-width: 34px; height: 34px; display: inline-flex; align-items: center; justify-content: center; border-radius: 8px; border-bottom-width: 3px; padding: 0 8px; box-sizing: border-box; transition: transform .12s, border-bottom-width .12s; }
#rgTour .rg-tasten kbd.druck { transform: translateY(2px); border-bottom-width: 1px; border-color: var(--rg-gelb); }
#rgTour .rg-wort { font: 600 30px/1 var(--rg-serif); color: var(--rg-ink); position: relative; display: inline-block; }
#rgTour .rg-wort::after { content: ""; position: absolute; left: 0; right: 0; bottom: -6px; height: 3px; border-radius: 2px; background: var(--rg-gelb); transform-origin: left; }
#rgTour .rg-woche { display: grid; grid-template-columns: repeat(5, 1fr); gap: 4px; }
#rgTour .rg-woche i { height: 10px; border-radius: 3px; background: var(--rg-linie); transition: background .3s; }
#rgTour .rg-woche i.an { background: var(--rg-gelb); }
#rgTour .rg-woche i.schule { background: #4a4b52; }
#rgTour .rg-strich { stroke-dasharray: 220; stroke-dashoffset: 220; }
@media (prefers-reduced-motion: no-preference) {
  #rgTour .rg-loch:not(.mitte)::after { animation: rgPuls 1.8s ease-out infinite; }
  @keyframes rgPuls { 0% { opacity: .9; transform: scale(.98); } 100% { opacity: 0; transform: scale(1.06); } }
  #rgTour .rg-karte.neu { animation: rgRein .35s cubic-bezier(.2,.8,.2,1); }
  @keyframes rgRein { from { opacity: 0; transform: translateY(8px); } to { opacity: 1; transform: none; } }
  #rgTour .rg-tippen::after { animation: rgCursor 1s steps(1) infinite; }
  @keyframes rgCursor { 50% { opacity: 0; } }
  #rgTour .rg-wort::after { animation: rgStrichX .9s .2s cubic-bezier(.2,.8,.2,1) both; }
  @keyframes rgStrichX { from { transform: scaleX(0); } to { transform: scaleX(1); } }
  #rgTour .rg-knopf { animation: rgKnopf 1.6s ease-in-out infinite; }
  @keyframes rgKnopf { 50% { box-shadow: 0 0 0 4px color-mix(in srgb, var(--rg-gelb) 30%, transparent); } }
  #rgTour .rg-strich { animation: rgZeichnen 2.6s ease-in-out infinite; }
  @keyframes rgZeichnen { 0% { stroke-dashoffset: 220; } 55%, 80% { stroke-dashoffset: 0; } 100% { stroke-dashoffset: 0; opacity: 0; } }
}
@media (prefers-reduced-motion: reduce) { #rgTour .rg-loch, #rgTour .rg-karte { transition: none; } #rgTour .rg-strich { stroke-dashoffset: 0; } }
`;
  function bauen() {
    if (S.el) return S.el;
    const st = document.createElement("style"); st.id = "rgStil"; st.textContent = CSS; document.head.appendChild(st);
    const el = document.createElement("div"); el.id = "rgTour"; el.hidden = true; el.setAttribute("role", "dialog"); el.setAttribute("aria-modal", "true"); el.setAttribute("aria-labelledby", "rgTitel");
    el.innerHTML = `<div class="rg-deck"></div><div class="rg-loch"></div><div class="rg-karte"></div>`;
    document.body.appendChild(el);
    el.addEventListener("click", (e) => { const b = e.target.closest("[data-rg]"); if (!b) return; const t = b.dataset.rg; if (t === "weiter") gehe(1); else if (t === "zurueck") gehe(-1); else zu("uebersprungen"); });
    addEventListener("keydown", (e) => {
      if (!S.auf) return;
      if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); zu("uebersprungen"); }
      else if (e.key === "ArrowRight") { e.preventDefault(); e.stopPropagation(); gehe(1); }
      else if (e.key === "ArrowLeft") { e.preventDefault(); e.stopPropagation(); gehe(-1); }
      else if (e.key === "Tab") { const B = [...el.querySelectorAll(".rg-karte button")]; if (!B.length) return; const i = B.indexOf(document.activeElement); e.preventDefault(); B[(i + (e.shiftKey ? -1 : 1) + B.length) % B.length].focus(); }   // Fokus bleibt in der Karte
      else if (!/^(Shift|Meta|Control|Alt|Enter| )$/.test(e.key)) { e.preventDefault(); e.stopPropagation(); }   // nichts tippt durch den Rundgang in die Seite
    }, true);
    addEventListener("resize", () => { if (S.auf) lage(true); });
    addEventListener("scroll", () => { if (S.auf) lage(true); }, true);
    S.el = el; return el;
  }
  const liste = () => { const L = typeof S.quelle === "function" ? S.quelle() : S.quelle; return (L || []).filter((s) => s && (!s.wenn || s.wenn())); };
  function zielVon(sel) {
    if (!sel) return null;
    for (const x of [].concat(sel)) {
      let e = null; try { e = typeof x === "function" ? x() : document.querySelector(x); } catch {}
      if (!e || !e.getBoundingClientRect) continue;
      const r = e.getBoundingClientRect(), cs = getComputedStyle(e);
      if (r.width > 4 && r.height > 4 && cs.visibility !== "hidden" && cs.display !== "none" && Number(cs.opacity) > 0.05) return e;
    }
    return null;
  }
  function reiter(key) { try { if (window.huelle && window.huelle.rundgangReiter) window.huelle.rundgangReiter(key || ""); } catch {} }
  async function malen() {
    const L = liste(); S.L = L; const st = L[S.i], el = bauen(); if (!st) return zu("fertig");
    S.uhr.forEach(clearTimeout); S.uhr = [];
    if (st.vor) { try { await st.vor(); } catch {} await new Promise((r) => setTimeout(r, 120)); if (!S.auf || S.L[S.i] !== st) return; }
    S.ziel = zielVon(st.ziel);
    if (S.ziel && S.ziel.scrollIntoView) { const r = S.ziel.getBoundingClientRect(); if ((r.top < 0 || r.bottom > innerHeight) && r.height < innerHeight * 0.7) S.ziel.scrollIntoView({ block: "nearest", behavior: ruhig() ? "auto" : "smooth" }); }   // große Ziele nicht verschieben
    reiter(st.reiter);
    const karte = el.querySelector(".rg-karte"), b = S.opt.bereich;
    karte.innerHTML = `<div class="rg-kopf"><span>${S.i + 1} von ${L.length}</span>${b ? `<span class="rg-bereich">${h(b)}</span>` : ""}</div><h3 id="rgTitel" aria-live="polite">${h(st.titel)}</h3><p>${st.text || ""}</p>${st.demo ? `<div class="rg-demo">${st.demo}</div>` : ""}
      <div class="rg-punkte" aria-hidden="true">${L.length > 1 ? L.map((_, j) => `<i class="${j === S.i ? "an" : j < S.i ? "fertig" : ""}"></i>`).join("") : ""}</div><div class="rg-fuss">${S.i === L.length - 1 ? "" : `<button type="button" class="rg-aus" data-rg="aus">Überspringen</button>`}${S.i ? `<button type="button" data-rg="zurueck">Zurück</button>` : ""}<button type="button" class="rg-weiter" data-rg="weiter">${S.i === L.length - 1 ? (st.knopf || "Fertig") : "Weiter"}</button></div>`;
    karte.classList.remove("neu"); void karte.offsetWidth; karte.classList.add("neu");
    S.rect = ""; lage(false);
    const demo = karte.querySelector(".rg-demo"); if (demo && st.an) try { st.an(demo, uhr); } catch {}
    karte.querySelector(".rg-weiter").focus({ preventScroll: true });
    clearInterval(S.wach); S.wach = setInterval(() => lage(true), 400);   // rückt das Ziel (Seite lädt nach, Leiste klappt auf), wandert der Kegel mit
  }
  function lage(nurWennAnders) {
    const el = S.el; if (!el || !S.auf) return;
    const st = S.L && S.L[S.i]; if (!st) return;
    if (!S.ziel || !S.ziel.isConnected) S.ziel = zielVon(st.ziel);
    const z = S.ziel, W = innerWidth, H = innerHeight, pad = 8, loch = el.querySelector(".rg-loch"), karte = el.querySelector(".rg-karte");
    const r = z ? z.getBoundingClientRect() : null, sig = r ? [r.left, r.top, r.width, r.height, W, H].map(Math.round).join(",") : "mitte," + W + "," + H;
    if (nurWennAnders && sig === S.rect) return; S.rect = sig;
    if (r) { const x = Math.max(4, r.left - pad), y = Math.max(4, r.top - pad), w = Math.min(W - x - 4, r.width + 2 * pad), hh = Math.min(H - y - 4, r.height + 2 * pad); Object.assign(loch.style, { left: x + "px", top: y + "px", width: Math.max(0, w) + "px", height: Math.max(0, hh) + "px" }); loch.classList.remove("mitte"); }
    else { Object.assign(loch.style, { left: W / 2 + "px", top: H / 2 + "px", width: "0px", height: "0px" }); loch.classList.add("mitte"); }
    const kw = karte.offsetWidth, kh = karte.offsetHeight; let kx = (W - kw) / 2, ky = !r && st.oben ? 16 : (H - kh) / 2;
    if (r) { const gap = 22, mitteY = r.top + r.height / 2 - kh / 2, mitteX = r.left + r.width / 2 - kw / 2;   // rechts, links, darunter, darüber, sonst mittig
      if (r.right + gap + kw < W - 12) { kx = r.right + gap; ky = mitteY; }
      else if (r.left - gap - kw > 12) { kx = r.left - gap - kw; ky = mitteY; }
      else if (r.bottom + gap + kh < H - 12) { kx = mitteX; ky = r.bottom + gap; }
      else if (r.top - gap - kh > 12) { kx = mitteX; ky = r.top - gap - kh; }
      else { kx = W - kw - 12; ky = H - kh - 12; } }   // Ziel füllt den Bildschirm: Karte in die Ecke, das Ziel bleibt sichtbar
    karte.style.left = Math.round(Math.min(Math.max(12, kx), W - kw - 12)) + "px"; karte.style.top = Math.round(Math.min(Math.max(12, ky), H - kh - 12)) + "px";
  }
  function gehe(d) { const n = liste().length, i = S.i + d; if (i >= n) return zu("fertig"); if (i < 0) return; S.i = i; malen(); }
  function zu(wie = "fertig") {
    if (!S.auf) return; S.auf = false; S.uhr.forEach(clearTimeout); S.uhr = []; clearInterval(S.wach); reiter("");
    if (S.el) S.el.hidden = true; merken(S.opt.name);
    const f = S.opt.fertig; S.opt = {}; if (f) try { f(wie); } catch {}
  }
  function start(schritte, opt = {}) {
    if (S.auf) zu("abgebrochen");
    const el = bauen(); S.quelle = schritte; S.opt = opt || {}; S.i = Math.max(0, opt.ab || 0); S.auf = true; el.hidden = false;
    merken(S.opt.name);   // seit CCCXXV: gilt als gesehen, sobald er einmal erscheint, nicht erst am Ende (Davids Fund 5.12.: wer die App schließt oder den Reiter wechselt, bekam ihn bei jedem Neustart wieder)
    malen();
  }
  // Ein Bereichsrundgang kommt nur einmal je Gerät und nie mitten in einen anderen hinein; der Hauptrundgang hat Vorrang.
  function einmal(name, schritte, opt = {}) { if (S.auf || gesehen(name) || (name !== "aude" && !gesehen("aude") && !opt.ohneHaupt)) return false; // Seit CCCXXIV: Eine vorgeladene, noch unsichtbare Seite (Aude lädt Cursus und Tabula im Hintergrund vor) wartet, bis sie wirklich zu sehen ist.
    const los = () => { if (!S.auf && !gesehen(name)) start(schritte, { ...opt, name }); }, sichtbar = () => innerWidth > 0 && innerHeight > 0;
    setTimeout(() => { if (sichtbar()) return los(); const r = () => { if (!sichtbar()) return; removeEventListener("resize", r); setTimeout(los, 400); }; addEventListener("resize", r); }, opt.warte == null ? 500 : opt.warte); return true; }

  // Kleine Vorführungen für die Karte
  const demo = {
    tippen(el, texte) { let t = 0, k = 0, zurueck = false; if (!el) return; if (ruhig()) { el.textContent = texte[0]; return; }
      const f = () => { if (!S.auf || !el.isConnected) return; const s = texte[t];
        if (!zurueck) { k++; el.textContent = s.slice(0, k); if (k >= s.length) { zurueck = true; return uhr(f, 1500); } return uhr(f, 38 + Math.random() * 40); }
        k -= 3; el.textContent = s.slice(0, Math.max(0, k)); if (k <= 0) { zurueck = false; k = 0; t = (t + 1) % texte.length; return uhr(f, 400); } uhr(f, 18); };
      uhr(f, 500); },
    reihum(el, sel, ms = 900) { if (!el) return; const L = [...el.querySelectorAll(sel)]; let i = 0; const f = () => { if (!S.auf || !el.isConnected) return; L.forEach((x, j) => x.classList.toggle("an", j === i)); i = (i + 1) % L.length; if (!ruhig()) uhr(f, ms); }; f(); },
    tasten(el) { const K = [...el.querySelectorAll("kbd")]; if (ruhig()) return; const f = () => { if (!S.auf || !el.isConnected) return; K.forEach((k) => k.classList.add("druck")); uhr(() => K.forEach((k) => k.classList.remove("druck")), 260); uhr(f, 1600); }; uhr(f, 600); },
    folge(el, bilder, ms = 1500) { if (!el) return; let i = 0; const f = () => { if (!S.auf || !el.isConnected) return; el.innerHTML = bilder[i]; i = (i + 1) % bilder.length; if (!ruhig()) uhr(f, ms); }; f(); },
  };
  const tastenHtml = (k, o) => `<div class="rg-tasten">${(MAC ? [MOD, ...(o && o.shift ? ["⇧"] : []), k] : [MOD, ...(o && o.shift ? ["Umschalt"] : []), k]).map((x) => `<kbd>${h(x)}</kbd>`).join("<span>+</span>")}</div>`;
  // Am Mac heißen die Tasten ⌘, ⇧ und ⌥. Viele Seiten schreiben „Strg+S“ fest in Tooltips und Hinweise; das hier stellt es am Mac in der ganzen Seite
  // um, auch in allem, was später dazukommt. Eingaben, Editoren, Notizen und Gesprächstexte bleiben unberührt.
  const SPERRE = "textarea, input, [contenteditable], .cm-editor, .CodeMirror, pre, code, .msg, #dok, .doktext, script, style";
  const macText = (s) => s.replace(/Strg\s*\+\s*Umschalt\s*\+\s*/g, "⌘⇧").replace(/Strg\s*\+\s*Alt\s*\+\s*/g, "⌘⌥").replace(/Strg\s*\+\s*Enter/g, "⌘↩").replace(/Strg\s*\+\s*/g, "⌘").replace(/Strg K\b/g, "⌘K");
  const KBD = { Strg: "⌘", Umschalt: "⇧", Alt: "⌥" };
  function macTasten(wurzel) {
    if (!MAC || !wurzel) return;
    const els = wurzel.nodeType === 1 ? [wurzel, ...wurzel.querySelectorAll("[title], [placeholder], [aria-label], kbd")] : [];
    for (const e of els) {
      for (const a of ["title", "placeholder", "aria-label"]) { const v = e.getAttribute && e.getAttribute(a); if (v && v.includes("Strg")) { const n = macText(v); if (n !== v) e.setAttribute(a, n); } }
      if (e.tagName === "KBD" && KBD[e.textContent.trim()] && !e.closest(SPERRE)) e.textContent = KBD[e.textContent.trim()];
    }
    const w = document.createTreeWalker(wurzel, NodeFilter.SHOW_TEXT, { acceptNode: (t) => t.nodeValue.includes("Strg") && !(t.parentElement && t.parentElement.closest(SPERRE)) ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT });
    const L = []; while (w.nextNode()) L.push(w.currentNode); for (const t of L) { const n = macText(t.nodeValue); if (n !== t.nodeValue) t.nodeValue = n; }
  }
  if (MAC) { const los = () => { macTasten(document.body); let warte = null; const neu = new Set();
      new MutationObserver((M) => { for (const m of M) { if (m.type === "childList") m.addedNodes.forEach((n) => neu.add(n)); else neu.add(m.target); } if (!warte) warte = setTimeout(() => { warte = null; const N = [...neu]; neu.clear(); N.forEach((n) => { if (!n.isConnected) return; if (n.nodeType === 3) { if (n.nodeValue.includes("Strg") && !(n.parentElement && n.parentElement.closest(SPERRE))) n.nodeValue = macText(n.nodeValue); } else macTasten(n); }); }, 60); })
        .observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["title", "placeholder", "aria-label"] }); };
    if (document.body) los(); else addEventListener("DOMContentLoaded", los); }
  window.Rundgang = { macTasten, macText, reiter, start, einmal, zu, gehe, gesehen, merken, vergessen, taste, tastenHtml, MAC, MOD, demo, get offen() { return S.auf; }, get schritt() { return S.i; } };
})();
