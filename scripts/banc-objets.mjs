/**
 * Mesure et photographie les objets en volume, écran par écran.
 *
 *   VITE_SUPABASE_URL= VITE_SUPABASE_ANON_KEY= npx vite build --outDir <dossier>
 *   node scripts/banc-objets.mjs <dossier> [--mobile] [--captures <dossier>]
 *
 * `--clair`, `--calme`, `--discret` : thème clair, animations coupées, montants masqués.
 * `--mobile` : 390 × 844 et processeur ÷4. Données inventées, profil Chrome jetable.
 * Pour chaque objet : la plus longue tâche qui a bloqué la page à son arrivée,
 * la même chose quand lui seul arrive à l'écran, son onglet étant déjà ouvert (« seul »),
 * puis la part du temps où le processeur travaille, 7 s après.
 */
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { spawn } from "node:child_process";

const args = process.argv.slice(2);
const dossier = path.resolve(args[0]);
const mobile = args.includes("--mobile");
const captures = args.includes("--captures") ? path.resolve(args[args.indexOf("--captures") + 1]) : null;
const attendre = (ms) => new Promise((r) => setTimeout(r, ms));

const TYPES = { ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript", ".css": "text/css", ".json": "application/json", ".png": "image/png", ".webp": "image/webp", ".svg": "image/svg+xml", ".woff2": "font/woff2", ".ico": "image/x-icon" };
const serveur = http.createServer((req, res) => {
  const chemin = decodeURIComponent(new URL(req.url, "http://x").pathname);
  const f = path.join(dossier, chemin === "/" ? "index.html" : chemin);
  if (!f.startsWith(dossier) || !fs.existsSync(f)) return void res.writeHead(404).end("{}");
  res.writeHead(200, { "Content-Type": TYPES[path.extname(f)] || "application/octet-stream" }).end(fs.readFileSync(f));
});
await new Promise((r) => serveur.listen(0, "127.0.0.1", r));
const ORIGINE = `http://localhost:${serveur.address().port}`;

const jour = (n) => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10);
const graine = {
  profile: { monthly_income: 2300, monthly_expenses: 1400 },
  livrets: [
    { id: "la", name: "Livret A", balance: 12000, rate: 0.017, limit: 22950, envelope: "Livret" },
    { id: "ld", name: "LDDS", balance: 10000, rate: 0.017, limit: 12000, envelope: "Livret" },
  ],
  bourse: {
    envelope: "PEA", cash_pocket: 800, peaVersements: 10000, operations: [],
    positions: ["CW8.PA", "AI.PA", "MC.PA"].map((t, i) => ({ id: `p${i}`, ticker: t, name: `Valeur ${t}`, quantity: 20, pru: 100, current_price: 150 + i * 20, type: i ? "Action" : "ETF" })),
  },
  subs: ["Netflix", "Salle", "Mobile"].map((l, i) => ({ id: `s${i}`, label: l, montant: 9 + i * 8, frequence: "mensuelle", prochaine_date: jour(3 + i * 6), statut: "actif" })),
  objectifs: [
    { id: "a", libelle: "Fonds de secours", cible: 5000, echeance: jour(150), departDate: jour(-300), departValeur: 0 },
    { id: "b", libelle: "Apport maison", cible: 90000, echeance: jour(9), departDate: jour(-300), departValeur: 10000 },
  ],
  apparence: { theme: args.includes("--clair") ? "clair" : "sombre", effets: "vivant", animations: !args.includes("--calme") },
};
const amorce = `try{ if(location.origin==="${ORIGINE}"&&!localStorage.getItem("__graine")){ const g=${JSON.stringify(graine)}; for(const k in g) localStorage.setItem("patrimoine:"+k, JSON.stringify(g[k])); localStorage.setItem("patrimoine:modeLocal","true"); localStorage.setItem("__graine","1"); } sessionStorage.setItem("patrimoine:localOnly","1"); }catch(e){}
window.__lt=[]; window.__images=0; { const r=window.requestAnimationFrame.bind(window); window.requestAnimationFrame=(f)=>r((t)=>{ window.__images++; f(t); }); }
 new PerformanceObserver(l=>l.getEntries().forEach(e=>window.__lt.push([e.startTime,e.duration]))).observe({type:"longtask",buffered:true});`;

const profil = fs.mkdtempSync(path.join(os.tmpdir(), "banc-"));
const chrome = spawn("C:/Program Files/Google/Chrome/Application/chrome.exe", ["--headless=new", "--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist", "--remote-debugging-port=0", `--user-data-dir=${profil}`, "--no-first-run", "--no-default-browser-check", "about:blank"], { stdio: ["ignore", "ignore", "pipe"] });
const finir = (code) => { chrome.kill(); process.exit(code); };
setTimeout(() => { console.log("ARRÊT : garde-fou"); finir(2); }, 170000).unref();
const adresse = await new Promise((ok) => { let t = ""; chrome.stderr.on("data", (d) => { t += d; const m = t.match(/ws:\/\/[^\s]+/); if (m) ok(m[0]); }); });
const cible = await (await fetch(`http://${new URL(adresse).host}/json/new?about:blank`, { method: "PUT" })).json();
const ws = new WebSocket(cible.webSocketDebuggerUrl);
await new Promise((r) => (ws.onopen = r));
let n = 0;
const attente = new Map();
ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.id) { attente.get(m.id)?.(m); attente.delete(m.id); } else if (m.method === "Runtime.exceptionThrown") console.log("ERREUR", m.params.exceptionDetails.exception?.description); };
const cdp = (method, params = {}) => new Promise((ok, ko) => { const id = ++n; attente.set(id, (m) => (m.error ? ko(new Error(m.error.message)) : ok(m.result))); ws.send(JSON.stringify({ id, method, params })); });
const evaluer = async (expression) => { const r = await cdp("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description); return r.result.value; };
for (const d of ["Page", "Runtime", "Performance"]) await cdp(`${d}.enable`);
// Sinon la sauvegarde hebdomadaire dépose de fausses sauvegardes dans les vrais Téléchargements.
await cdp("Browser.setDownloadBehavior", { behavior: "deny" });
await cdp("Emulation.setDeviceMetricsOverride", mobile ? { width: 390, height: 844, deviceScaleFactor: 2, mobile: true } : { width: 1366, height: 900, deviceScaleFactor: 1, mobile: false });
await cdp("Page.addScriptToEvaluateOnNewDocument", { source: amorce });
await cdp("Page.navigate", { url: ORIGINE });
await attendre(4500);
// Les félicitations des badges couvrent l'écran à la première ouverture : les attendre, les fermer.
for (let i = 0; i < 40 && !(await evaluer(`!!document.querySelector('[role="dialog"]')`)); i++) await attendre(250);
await evaluer(`[...document.querySelectorAll('[role="dialog"] button')].at(-1)?.click()`);
await attendre(800);
if (mobile) await cdp("Emulation.setCPUThrottlingRate", { rate: 4 });
const travail = async () => { const { metrics } = await cdp("Performance.getMetrics"); return metrics.find((m) => m.name === "TaskDuration").value; };

const discret = args.includes("--discret");
if (discret) await evaluer(`document.querySelector('[aria-label*="asquer les montants"], [aria-label*="ode discret"]')?.click()`);

const VUES = [
  ["dashboard", ".volume-lingot"], ["dashboard", ".volume-tirelire"], ["dashboard/patrimoine", ".volume-balance"], ["dashboard", ".decor"], ["dashboard/avenir", ".decor img[src*=drapeau]"],
  ["livrets", ".volume-coffre"], ["simulation", ".volume-sablier"], ["simulation/projet", ".volume-maison", "Projet|Immobilier"],
  ["strategie", ".volume-boussole"], ["strategie", ".decor-illustration"], ["abonnements", ".volume-planetes"], ["badges", ".volume-vitrine"],
];
const voulues = args.includes("--seul") ? VUES.filter((v) => v[1].includes(args[args.indexOf("--seul") + 1])) : VUES;
let ouvert = "";
for (const [onglet, sel, bouton] of voulues) {
  const debut = await evaluer("performance.now()");
  if (onglet !== ouvert) await evaluer(`location.hash="#/${onglet}"`);
  ouvert = onglet;
  const trouve = await evaluer(`(async()=>{ const w=ms=>new Promise(r=>setTimeout(r,ms)), s=${JSON.stringify(sel)}; let y=0; await w(700);
    ${bouton ? `if(!document.querySelector(s)) [...document.querySelectorAll('button,[role=tab]')].find(b=>/${bouton}/.test(b.textContent))?.click();` : ""}
    for(let i=0;i<40&&!document.querySelector(s);i++){ window.scrollBy(0,600); await w(150); }
    const e=document.querySelector(s); if(!e) return null; window.scrollTo({top:0,behavior:"instant"}); await w(${captures ? 100 : 2500}); window.__seul=e.getBoundingClientRect().top<innerHeight?null:performance.now(); e.scrollIntoView({block:"center",behavior:"instant"}); await w(300); e.scrollIntoView({block:"center",behavior:"instant"}); const r=e.getBoundingClientRect(); return [r.width|0,r.height|0]; })()`);
  if (!trouve) {
    console.log(sel.padEnd(28), "ABSENT", await evaluer("[scrollY, document.body.scrollHeight, !!document.querySelector('[role=dialog]'), [...document.querySelectorAll('h1,h2,h3')].map((e) => e.textContent).slice(0, 30).join(' / ')].join(' | ')"));
    continue;
  }
  await attendre(captures ? 3000 : args.includes("--long") ? 16000 : 5500);
  const blocage = await evaluer(`Math.max(0,...window.__lt.filter(l=>l[0]>=${debut}).map(l=>l[1]))`);
  const seul = await evaluer(`window.__seul==null ? "déjà vu" : Math.round(Math.max(0,...window.__lt.filter(l=>l[0]>=window.__seul).map(l=>l[1])))+" ms"`);
  if (captures) {
    const { data } = await cdp("Page.captureScreenshot", { format: "png" });
    fs.mkdirSync(captures, { recursive: true });
    fs.writeFileSync(path.join(captures, `${onglet.replace("/", "-")}${sel.replace(/\W+/g, "-")}.png`), Buffer.from(data, "base64"));
    console.log(sel.padEnd(28), trouve.join("×"));
    continue;
  }
  await evaluer("window.__images=0");
  const t0 = await travail();
  await attendre(2000);
  console.log(sel.padEnd(28), `blocage ${Math.round(blocage)} ms`.padEnd(18), `seul ${seul}`.padEnd(14), `au repos ${(((await travail()) - t0) * 50).toFixed(1)} % du processeur`, `| ${await evaluer("window.__images + ' images demandées, ' + document.getAnimations().filter((a) => a.playState === 'running' && a.effect?.getTiming().iterations === Infinity).map((a) => a.animationName).join(' ')")}`);
}
finir(0);
