import { test } from "node:test";
import assert from "node:assert/strict";
import { creerTravaux, CLE_INDEX, CONSERVATION_MS } from "../app/travaux.js";

// Faux Storage (même interface que localStorage / sessionStorage)
function stockage() {
  const m = new Map();
  return {
    getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k),
    key: (i) => [...m.keys()][i] ?? null, get length() { return m.size; }, _m: m,
  };
}
const etiquette = (e) => ({ prenoms: [e.ident.prenom, e.ident.prenom2].filter(Boolean).join(" et "), classe: e.ident.classe || "" });

test("à l'ouverture, aucun travail ouvert : l'écran d'entrée s'affiche", () => {
  const T = creerTravaux(stockage(), stockage());
  assert.equal(T.courant(), null);
});

test("un binôme commence : son travail est ouvert pour l'onglet, avec ses propres clés", () => {
  const ls = stockage(), ss = stockage();
  const T = creerTravaux(ls, ss);
  const id = T.creer({ prenoms: "Léa et Tom", classe: "4e B" });
  assert.equal(T.courant(), id);
  assert.match(T.prefixe(), new RegExp(`^materiautheque@${id}:$`));
  // rechargement de la page : même onglet, même sessionStorage
  assert.equal(creerTravaux(ls, ss).courant(), id);
});

test("nouvel utilisateur (nouvel onglet ou navigateur relancé) : rien n'est rouvert, mais le travail reste à reprendre", () => {
  const ls = stockage();
  const A = creerTravaux(ls, stockage());
  const idA = A.creer({ prenoms: "Léa et Tom", classe: "4e B" });
  ls.setItem(A.prefixe() + "materiautheque-i2", JSON.stringify({ etape: 3 }));
  const B = creerTravaux(ls, stockage());
  assert.equal(B.courant(), null, "le binôme suivant ne tombe pas sur le travail précédent");
  assert.deepEqual(B.liste().map((t) => t.id), [idA]);
  B.ouvrir(idA);
  assert.equal(JSON.parse(ls.getItem(B.prefixe() + "materiautheque-i2")).etape, 3, "la reprise retrouve le travail");
});

test("deux binômes sur le même poste : travaux séparés, le plus récent en tête", () => {
  let t = 1000;
  const ls = stockage();
  const T = creerTravaux(ls, stockage(), () => t);
  const a = T.creer({ prenoms: "A", classe: "4e A" }); ls.setItem(T.prefixe() + "materiautheque-i2", "a");
  t = 2000;
  const b = T.creer({ prenoms: "B", classe: "4e C" }); ls.setItem(T.prefixe() + "materiautheque-i2", "b");
  assert.notEqual(a, b);
  assert.deepEqual(T.liste().map((x) => x.prenoms), ["B", "A"]);
  T.ouvrir(a); assert.equal(ls.getItem(T.prefixe() + "materiautheque-i2"), "a");
});

test("un travail laissé 3 semaines est effacé, avec ses clés", () => {
  let t = 0;
  const ls = stockage();
  const T = creerTravaux(ls, stockage(), () => t);
  T.creer({ prenoms: "Vieux", classe: "4e D" }); ls.setItem(T.prefixe() + "materiautheque-i2", "x");
  t = 10; const recent = T.creer({ prenoms: "Récent", classe: "4e E" });
  t = CONSERVATION_MS + 5;
  T.purger();
  assert.deepEqual(T.liste().map((x) => x.prenoms), ["Récent"]);
  assert.equal([...ls._m.keys()].some((k) => k.includes("materiautheque@") && !k.includes(recent)), false);
});

test("toucher met à jour l'avancement et la date du travail ouvert", () => {
  let t = 5;
  const T = creerTravaux(stockage(), stockage(), () => t);
  T.creer({ prenoms: "Léa", classe: "4e B" });
  t = 9; T.toucher({ avancement: "étape 3 · Je définis mes critères" });
  const [x] = T.liste();
  assert.equal(x.avancement, "étape 3 · Je définis mes critères");
  assert.equal(x.maj, 9);
});

test("ancien enregistrement (sans préfixe) : devient un travail à reprendre, au nom trouvé, et les anciennes clés disparaissent", () => {
  const ls = stockage();
  ls.setItem("materiautheque-i2", JSON.stringify({ etape: 4, ident: { prenom: "Inès", prenom2: "Noé", classe: "4e F" } }));
  ls.setItem("materiautheque-niveau", "4");
  ls.setItem("materiautheque-theme", "dark");
  const T = creerTravaux(ls, stockage());
  const id = T.migrer(etiquette);
  assert.ok(id);
  assert.equal(ls.getItem("materiautheque-i2"), null);
  assert.equal(ls.getItem("materiautheque-theme"), "dark", "le thème n'est pas un travail");
  assert.equal(T.courant(), null, "l'ancien travail n'est pas rouvert d'office");
  assert.deepEqual(T.liste().map((x) => [x.prenoms, x.classe]), [["Inès et Noé", "4e F"]]);
  T.ouvrir(id);
  assert.equal(JSON.parse(ls.getItem(T.prefixe() + "materiautheque-i2")).etape, 4);
  assert.equal(T.migrer(etiquette), null, "une seule migration");
  assert.ok(ls.getItem(CLE_INDEX));
});
