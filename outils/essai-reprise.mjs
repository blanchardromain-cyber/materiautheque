// Essai navigateur de l'écran d'entrée (commencer / reprendre) — Chrome sans interface, Playwright de video-technologie.
// Usage : node outils/essai-reprise.mjs   (sert le dossier sur http://localhost:8765)
import { createRequire } from "node:module";
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
const require = createRequire(`${process.env.USERPROFILE}/Documents/video-technologie/package.json`);
const { chromium } = require("playwright");
const racine = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg", ".webp": "image/webp" };
const serveur = http.createServer((q, r) => {
  let p = decodeURIComponent(new URL(q.url, "http://x").pathname); if (p.endsWith("/")) p += "index.html";
  const f = path.join(racine, p);
  if (!f.startsWith(racine) || !fs.existsSync(f)) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { "Content-Type": TYPES[path.extname(f)] || "application/octet-stream" }); fs.createReadStream(f).pipe(r);
}).listen(8765);
const U = "http://localhost:8765/?niveau=4";
const APE = path.join(racine, "outils", "essai-reprise"); fs.mkdirSync(APE, { recursive: true });

let ko = 0; const ok = (c, m) => { console.log((c ? "OK   " : "ÉCHEC ") + m); if (!c) ko++; };
const nav = await chromium.launch();
const erreurs = [];
const suivre = (p) => { p.on("pageerror", (e) => erreurs.push(e.message)); p.on("console", (m) => m.type() === "error" && !/fonts\.g|ERR_INTERNET|net::/.test(m.text()) && erreurs.push(m.text())); };
const entree = (p) => p.locator("#entree-titre").isVisible();

const ctx = await nav.newContext({ viewport: { width: 1280, height: 860 }, serviceWorkers: "block" });
const a = await ctx.newPage(); suivre(a);
await a.goto(U); await a.waitForSelector("#scene section");
ok(await entree(a), "1. à l'ouverture, l'écran d'entrée s'affiche (aucun travail ouvert)");
await a.screenshot({ path: path.join(APE, "1_entree_vide.png") });
await a.click("button[type=submit]");
ok(await a.locator("#entree-message").isVisible(), "2. sans prénom ni classe, un message demande de les écrire");
await a.fill("#entree-prenom", "léa"); await a.fill("#entree-prenom2", "tom"); await a.fill("#entree-classe", "4e B");
await a.click("button[type=submit]");
ok(await a.locator(".accueil h1").isVisible(), "3. « Commencer » ouvre l'accueil du parcours");
await a.click('.accueil [data-aller="1"]'); await a.waitForTimeout(200);
const etapeA = await a.locator('#etapes [aria-current="step"] .etape-num').textContent();
ok(etapeA === "1", "4. le binôme avance à l'étape 1");
await a.reload(); await a.waitForSelector("#scene section");
ok(!(await entree(a)) && (await a.locator('#etapes [aria-current="step"] .etape-num').textContent()) === "1", "5. recharger la page garde le travail ouvert");

const b = await ctx.newPage(); suivre(b);
await b.goto(U); await b.waitForSelector("#scene section");
ok(await entree(b), "6. nouvel onglet (binôme suivant) : écran d'entrée, pas le travail précédent");
const liste = await b.locator(".travail").allTextContents();
ok(liste.length === 1 && /Léa et Tom/.test(liste[0]) && /4e B/.test(liste[0]) && /étape 1/.test(liste[0]), "7. le travail précédent est proposé à la reprise : " + liste.map((t) => t.replace(/\s+/g, " ").trim()).join(" | "));
await b.screenshot({ path: path.join(APE, "2_entree_avec_travail.png") });
await b.fill("#entree-prenom", "inès"); await b.fill("#entree-classe", "4e C"); await b.click("button[type=submit]");
ok(await b.locator(".accueil h1").isVisible() && !(await b.locator('#etapes button:not([disabled])').count()), "8. le nouveau binôme part du début (aucune étape débloquée)");
await b.click("#changer-binome"); await b.waitForSelector("#entree-titre");
ok((await b.locator(".travail").count()) === 2, "9. « Changer de binôme » revient à l'entrée, les 2 travaux sont gardés");
await b.click('.travail:has-text("Léa et Tom")'); await b.waitForSelector("#etapes");
ok((await b.locator('#etapes [aria-current="step"] .etape-num').count()) === 1 || (await b.locator(".accueil h1").count()) === 1, "10. reprise du travail de Léa et Tom");
const max = await b.locator("#etapes button:not([disabled])").count();
ok(max >= 1, `11. son avancement est retrouvé (${max} étape(s) débloquée(s))`);
await b.click('[data-aller="6"]').catch(() => {});

// Identité retrouvée à l'étape « Je justifie » ? (on lit l'état enregistré)
const ident = await b.evaluate(() => { const ix = JSON.parse(localStorage.getItem("materiautheque-travaux")); return Object.values(ix).map((t) => t.prenoms + "|" + t.classe).sort(); });
ok(JSON.stringify(ident) === JSON.stringify(["Inès|4e C", "Léa et Tom|4e B"]), "12. index des travaux : " + ident.join(", "));

// Ancien enregistrement (avant la mise à jour) : proposé à la reprise, pas rouvert d'office
const ctx2 = await nav.newContext({ viewport: { width: 1280, height: 860 }, serviceWorkers: "block" });
await ctx2.addInitScript(() => {
  if (!localStorage.getItem("essai-init")) {
    localStorage.setItem("essai-init", "1");
    localStorage.setItem("materiautheque-i2", JSON.stringify({ schema: 2, niveau: 4, composant: "turbine-p11", etape: 3, max: 3, ident: { prenom: "Noé", classe: "4e F" } }));
    localStorage.setItem("materiautheque-niveau", "4");
  }
});
const c = await ctx2.newPage(); suivre(c);
await c.goto(U); await c.waitForSelector("#scene section");
const lc = await c.locator(".travail").allTextContents();
ok(await entree(c) && lc.length === 1 && /Noé/.test(lc[0]), "13. ancien travail sur le poste : écran d'entrée, travail « Noé » proposé");
await c.click(".travail"); await c.waitForTimeout(300);
ok((await c.locator('#etapes [aria-current="step"] .etape-num').textContent()) === "3", "14. sa reprise rouvre l'étape 3");

// Niveau 5e
const d = await ctx.newPage(); suivre(d);
await d.goto("http://localhost:8765/?niveau=5"); await d.waitForSelector("#entree-titre");
await d.fill("#entree-prenom", "zoé"); await d.fill("#entree-classe", "5e A"); await d.click("button[type=submit]");
ok(/casserole/i.test(await d.locator(".accueil h1").textContent()), "15. en 5e, « Commencer » ouvre la casserole");

ok(erreurs.length === 0, "16. aucune erreur dans la console" + (erreurs.length ? " : " + erreurs.join(" | ") : ""));
await nav.close(); serveur.close();
console.log(ko ? `${ko} échec(s)` : "tout est bon");
process.exit(ko ? 1 : 0);
