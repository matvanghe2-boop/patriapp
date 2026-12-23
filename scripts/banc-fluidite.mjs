/**
 * Mesure la fluidité d'un build : ouverture et passage d'un onglet à l'autre.
 *
 *   VITE_SUPABASE_URL= VITE_SUPABASE_ANON_KEY= npx vite build --outDir <dossier>
 *   node scripts/banc-fluidite.mjs <dossier> charge
 *   node scripts/banc-fluidite.mjs <dossier> onglets
 *
 * Le build se fait SANS compte : les données d'essai sont inventées, déposées
 * dans un profil Chrome jetable, et rien ne sort de ce PC.
 *
 *  - « charge » : processeur ÷4 et 4G lente ; une première ouverture, puis trois
 *    réouvertures (environ une minute).
 *  - « onglets » : à pleine vitesse, chaque onglet deux fois.
 *
 * Les chiffres bougent d'environ 15 % d'un essai à l'autre : comparer deux
 * builds sur le même PC, sans rien d'autre qui tourne.
 */
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import zlib from "node:zlib";
import { spawn } from "node:child_process";

const args = process.argv.slice(2);
const dossier = path.resolve(args[0]);
const sobre = args.includes("--sobre");
const port = args.includes("--port") ? Number(args[args.indexOf("--port") + 1]) : 4801;
const attendre = (ms) => new Promise((r) => setTimeout(r, ms));

/* ── Serveur : mêmes en-têtes de cache que la production ── */
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript", ".css": "text/css", ".json": "application/json", ".png": "image/png", ".woff2": "font/woff2", ".ico": "image/x-icon" };
const cache = new Map();
const serveur = http.createServer((req, res) => {
  const chemin = decodeURIComponent(new URL(req.url, "http://x").pathname);
  if (chemin.startsWith("/api/") || chemin.startsWith("/_vercel/")) return void res.writeHead(503).end("{}");
  let f = path.join(dossier, chemin === "/" ? "index.html" : chemin);
  if (!f.startsWith(dossier) || !fs.existsSync(f)) return void res.writeHead(404).end();
  if (!cache.has(f)) {
    const brut = fs.readFileSync(f);
    const texte = /\.(html|m?js|css|json)$/.test(f);
    cache.set(f, { corps: texte ? zlib.brotliCompressSync(brut, { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 6 } }) : brut, texte, etag: `"${brut.length}-${path.basename(f)}"` });
  }
  const { corps, texte, etag } = cache.get(f);
  const h = { "Content-Type": TYPES[path.extname(f)] || "application/octet-stream", ETag: etag };
  h["Cache-Control"] = chemin.startsWith("/assets/") ? "public, max-age=31536000, immutable" : "public, max-age=0, must-revalidate";
  if (req.headers["if-none-match"] === etag) return void res.writeHead(304, h).end();
  if (texte) h["Content-Encoding"] = "br";
  res.writeHead(200, h).end(corps);
});
await new Promise((r) => serveur.listen(port, "127.0.0.1", r));
const ORIGINE = `http://localhost:${port}`;

/* ── Données d'essai, inventées et déterministes ── */
const jour = (n) => new Date(Date.UTC(2026, 11, 23 - n, 12)).toISOString().slice(0, 10);
const alea = (i) => { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
const TICKERS = ["CW8.PA", "AI.PA", "MC.PA", "OR.PA", "TTE.PA", "SAN.PA", "BNP.PA", "SU.PA", "DG.PA", "RMS.PA", "KER.PA", "CAP.PA", "STM.PA", "ORA.PA", "VIE.PA", "EN.PA"];
const operations = [];
for (let m = 0; m < 30; m++) operations.push({ id: `v${m}`, date: jour(5 + m * 30), type: "VERSEMENT", asset: null, quantity: null, price: null, fees: 0, amount: 600, montantNet: 600, plusValueRealisee: null });
for (let i = 0; i < 140; i++) operations.push({ id: `a${i}`, date: jour(10 + i * 6), type: "ACHAT", asset: TICKERS[i % 16], quantity: 1 + (i % 4), price: 40 + alea(i) * 100, fees: 1, amount: null, montantNet: 100, plusValueRealisee: null });
for (let i = 0; i < 40; i++) operations.push({ id: `d${i}`, date: jour(20 + i * 20), type: "DIVIDENDE", asset: TICKERS[i % 16], quantity: 10, price: 1.2, fees: 0, amount: 12, montantNet: 12, plusValueRealisee: null });
const MARCHANDS = [["CARREFOUR CITY", -2350], ["SNCF -VOYAGEURS", -4200], ["NETFLIX.COM", -1599], ["AMAZON EU", -3190], ["MC DONALD'S", -1240], ["DECATHLON", -5900], ["TOTAL ACCESS", -6100], ["PHARMACIE", -1890]];
const compteOperations = [];
for (let i = 0; i < 1500; i++) {
  const [nom, montant] = MARCHANDS[i % 8];
  compteOperations.push({ id: `c${i}`, date: jour(1 + Math.floor(i / 2)), montant: Math.round(montant * (0.6 + alea(i))), libelle: `CARTE 05/05/26 ${nom} CB*1234`, complements: [] });
}
for (let m = 0; m < 25; m++) compteOperations.push({ id: `s${m}`, date: jour(3 + m * 30), montant: 230000, libelle: "VIR SEPA SALAIRE SOCIETE", complements: [] });
const releves = [];
for (let m = 0; m < 25; m++) releves.push({ id: `r${m}`, debut: jour(30 + m * 30), fin: jour(1 + m * 30), soldeDebut: 200000, soldeFin: 210000, titulaire: "M TEST" });
const graine = {
  profile: { monthly_income: 2300, monthly_expenses: 1400 },
  livrets: [
    { id: "la", name: "Livret A", balance: 12000, rate: 0.017, limit: 22950, envelope: "Livret" },
    { id: "ld", name: "LDDS", balance: 5000, rate: 0.017, limit: 12000, envelope: "Livret" },
    { id: "av", name: "Assurance-Vie (Fonds Euro)", balance: 15000, rate: 0.025, limit: null, envelope: "AV" },
  ],
  bourse: {
    envelope: "PEA", cash_pocket: 800, peaVersements: 18000, operations,
    positions: TICKERS.map((t, i) => ({ id: `p${i}`, ticker: t, name: `Valeur ${t}`, quantity: 5 + i, pru: 60 + i * 5, current_price: 70 + i * 6, type: i ? "Action" : "ETF", annual_dividend: 2, dividendeMois: { [1 + (i % 12)]: 1 } })),
  },
  historyPast: Array.from({ length: 700 }, (_, i) => ({ id: `h${i}`, label: jour(700 - i), date: jour(700 - i), value: Math.round(30000 + i * 30 + 900 * Math.sin(i / 20)) })),
  bourseHistory: Array.from({ length: 700 }, (_, i) => ({ date: jour(700 - i), valeur: Math.round(9000 + i * 12 + 700 * Math.sin(i / 17)), capital: 8500 + i * 10 })),
  compteOperations, compteReleves: releves,
  enveloppes: [{ id: "e1", label: "Matelas", amount: 3000, colorIdx: 0 }, { id: "e2", label: "Voyage", amount: 950, colorIdx: 2 }],
  watchlist: TICKERS.slice(2, 12).map((t, i) => ({ id: `w${i}`, ticker: t, name: t, type: "Action", target_price: 80 })),
  subs: ["Netflix", "Spotify", "Salle", "Cloud", "Presse", "Mobile", "Fibre", "Assurance"].map((l, i) => ({ id: `s${i}`, label: l, montant: 9 + i * 3, frequence: "mensuelle", prochaine_date: jour(-3 - i) })),
  objectifs: [{ id: "o1", libelle: "Apport", cible: 90000, echeance: jour(-1000), departDate: jour(365), departValeur: 35000 }],
  lastSnapshotDate: null,
  apparence: { theme: "sombre", effets: sobre ? "sobre" : "vivant", animations: true },
};
const amorce = `try{ if(location.origin==="${ORIGINE}"){ sessionStorage.setItem("patrimoine:localOnly","1"); if(!localStorage.getItem("__graine")){ const g=${JSON.stringify(graine)}; for(const k in g){ localStorage.setItem("patrimoine:"+k, JSON.stringify(g[k])); } localStorage.setItem("__graine","1"); } } }catch(e){}
window.__lt=[]; try{ new PerformanceObserver(l=>l.getEntries().forEach(e=>window.__lt.push([e.startTime,e.duration]))).observe({type:"longtask",buffered:true}); }catch(e){}`;

/* ── Chrome piloté par son protocole de mise au point ── */
setTimeout(() => { console.log("ARRÊT : garde-fou"); try { chrome.kill(); } catch {} process.exit(2); }, 110000).unref();
const profil = fs.mkdtempSync(path.join(os.tmpdir(), "banc-"));
const chrome = spawn("C:/Program Files/Google/Chrome/Application/chrome.exe", ["--headless=new", "--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist", "--remote-debugging-port=0", `--user-data-dir=${profil}`, "--no-first-run", "--no-default-browser-check", "--window-size=1366,850", "about:blank"], { stdio: ["ignore", "ignore", "pipe"] });
const adresse = await new Promise((ok) => { let t = ""; chrome.stderr.on("data", (d) => { t += d; const m = t.match(/ws:\/\/[^\s]+/); if (m) ok(m[0]); }); });
const hote = new URL(adresse).host;

async function ouvrir() {
  const cible = await (await fetch(`http://${hote}/json/new?about:blank`, { method: "PUT" })).json();
  const ws = new WebSocket(cible.webSocketDebuggerUrl);
  await new Promise((r) => (ws.onopen = r));
  let n = 0; const attente = new Map(); const ecouteurs = [];
  ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.id) { attente.get(m.id)?.(m); attente.delete(m.id); } else ecouteurs.forEach((f) => f(m)); };
  const cdp = (method, params = {}) => new Promise((ok, ko) => { const id = ++n; attente.set(id, (m) => (m.error ? ko(new Error(method + " " + m.error.message)) : ok(m.result))); ws.send(JSON.stringify({ id, method, params })); });
  const evaluer = async (expression) => { const r = await cdp("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text); return r.result.value; };
  await cdp("Page.enable"); await cdp("Network.enable"); await cdp("Runtime.enable");
  // Sinon la sauvegarde hebdomadaire dépose de FAUSSES sauvegardes dans les vrais Téléchargements.
  await cdp("Browser.setDownloadBehavior", { behavior: "deny" });
  await cdp("Page.addScriptToEvaluateOnNewDocument", { source: amorce });
  const erreurs = [];
  ecouteurs.push((m) => { if (m.method === "Runtime.exceptionThrown") erreurs.push(m.params.exceptionDetails.exception?.description?.slice(0, 200) || m.params.exceptionDetails.text); });
  return { cdp, evaluer, ecouteurs, erreurs, fermer: async () => { await fetch(`http://${hote}/json/close/${cible.id}`); ws.close(); } };
}

const PRET = `(()=>{const m=document.getElementById("contenu-principal"); if(!m) return false; const vis=e=>e.getClientRects().length>0; if([...m.querySelectorAll('[aria-label="Chargement de la section"]')].some(vis)) return false; return [...m.querySelectorAll("h1")].some(vis);})()`;

async function chargement(nom) {
  const p = await ouvrir();
  await p.cdp("Emulation.setCPUThrottlingRate", { rate: 4 });
  await p.cdp("Network.emulateNetworkConditions", { offline: false, latency: 150, downloadThroughput: (1.6 * 1024 * 1024) / 8, uploadThroughput: 90000 });
  let octets = 0;
  p.ecouteurs.push((m) => { if (m.method === "Network.loadingFinished") octets += m.params.encodedDataLength; });
  await p.cdp("Page.navigate", { url: `${ORIGINE}/#/dashboard` });
  let page = null, utilisable = null, octetsPage = 0;
  for (let i = 0; i < 700 && utilisable === null; i++) {
    let e; try { e = await p.evaluer(`({t:performance.now(), pret:${PRET}, splash:!!document.querySelector("orbit-splash")})`); } catch { e = {}; }
    if (e.pret && page === null) { page = Math.round(e.t); octetsPage = octets; }
    if (e.pret && !e.splash) utilisable = Math.round(e.t);
    await attendre(30);
  }
  const bloque = await p.evaluer(`Math.round(window.__lt.reduce((s,[,d])=>s+Math.max(0,d-50),0))`);
  console.log(`${nom.padEnd(26)} tableau de bord rendu ${String(page).padStart(6)} ms | utilisable ${String(utilisable).padStart(6)} ms | reçu ${Math.round(octetsPage / 1024)} Ko | blocage ${bloque} ms`);
  return p;
}

const ONGLETS = ["Compte courant", "Livrets & Épargne", "PEA & Bourse", "Simulation", "Stratégie & Logs", "Abonnements", "Badges", "Dashboard"];
const CLIC = (label) => `(async()=>{
  const b=[...document.querySelectorAll('nav[aria-label="Navigation principale"] button')].find(x=>x.textContent.trim().startsWith(${JSON.stringify(label)})||x.getAttribute("aria-label")===${JSON.stringify(label)});
  const img=()=>Promise.race([new Promise(r=>requestAnimationFrame(r)),new Promise(r=>setTimeout(r,250))]);
  await img(); const t0=performance.now(); const h0=[...document.querySelectorAll("#contenu-principal h1")].find(e=>e.getClientRects().length)?.textContent;
  window.__lt.length=0; b.click(); let fin=null, der=performance.now(), pire=0, saut=0;
  while(performance.now()-t0<3000){ await img(); const t=performance.now(); const h=[...document.querySelectorAll("#contenu-principal h1")].find(e=>e.getClientRects().length)?.textContent;
    if(fin===null){ if(${PRET} && h!==h0){ fin=t-t0; der=t; } }
    else { pire=Math.max(pire,t-der); if(t-der>34) saut++; der=t; if(t-t0-fin>400) break; } }
  await new Promise(r=>setTimeout(r,60));
  return {fin:Math.round(fin??-1), bloque:Math.round(window.__lt.filter(([s])=>s>=t0-5).reduce((s,[,d])=>s+Math.max(0,d-50),0)), pire:Math.round(pire), saut};
})()`;

try {
  if (args.includes("charge")) {
  const p1 = await chargement("1re ouverture (4G lente)");
  await attendre(4000); // le service worker s'installe et garde les fragments
  await p1.fermer();
  for (let i = 2; i <= 4; i++) { const p2 = await chargement("Ouverture n° " + i); await p2.fermer(); }
  }
  if (args.includes("onglets")) {
  const p = await ouvrir();
  await p.cdp('Page.bringToFront');
  await p.cdp("Page.navigate", { url: `${ORIGINE}/#/dashboard` });
  for (let i = 0; i < 200; i++) { await attendre(100); try { if (await p.evaluer(`${PRET} && !document.querySelector("orbit-splash")`)) break; } catch {} }
  await attendre(3500); // temps morts : préchargement
  const lignes = ONGLETS.map((o) => ({ o }));
  for (const passe of [1, 2]) for (const l of lignes) l[passe] = await p.evaluer(CLIC(l.o));
  console.log(`\nChangement d'onglet (effets ${sobre ? "sobres" : "vivants"})\n${"".padEnd(20)} 1re visite : affiché / blocage / pire image   |  retour : affiché / blocage / pire image`);
  const f = (x) => `${String(x.fin).padStart(6)} ms ${String(x.bloque).padStart(6)} ms ${String(x.pire).padStart(6)} ms`;
  for (const l of lignes) console.log(`${l.o.padEnd(20)} ${f(l[1])}   | ${f(l[2])}`);
  const moy = (passe, c) => Math.round(lignes.reduce((s, l) => s + l[passe][c], 0) / lignes.length);
  console.log(`${"MOYENNE".padEnd(20)} ${f({ fin: moy(1, "fin"), bloque: moy(1, "bloque"), pire: moy(1, "pire") })}   | ${f({ fin: moy(2, "fin"), bloque: moy(2, "bloque"), pire: moy(2, "pire") })}`);
  console.log("nœuds DOM :", await p.evaluer("document.querySelectorAll('*').length"), "| erreurs :", p.erreurs.length ? p.erreurs : "aucune");
  if (args.includes("--capture")) {
    const s = await p.cdp("Page.captureScreenshot", { format: "png" });
    fs.writeFileSync(`${args[args.indexOf("--capture") + 1]}.png`, Buffer.from(s.data, "base64"));
  }
  }
} finally {
  chrome.kill();
  serveur.close();
  await attendre(400);
  try { fs.rmSync(profil, { recursive: true, force: true }); } catch { /* Chrome se ferme encore */ }
}
process.exit(0);
