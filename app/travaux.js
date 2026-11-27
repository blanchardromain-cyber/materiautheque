// Travaux des binômes sur ce poste (et cette session Windows).
// - Chaque binôme a son propre enregistrement : ses clés localStorage portent le préfixe « materiautheque@<id>: ».
// - Le travail ouvert dans l'onglet est noté dans sessionStorage : recharger la page le garde,
//   une nouvelle ouverture du navigateur ou un nouvel onglet arrive sur l'écran d'entrée (commencer / reprendre).
// - Un travail non modifié depuis 3 semaines est effacé.
// - L'enregistrement d'avant cette version (clés sans préfixe) devient un travail à reprendre, étiqueté avec les prénoms trouvés.

export const CLE_INDEX = "materiautheque-travaux";
export const CLE_COURANT = "materiautheque-travail-courant";
export const CONSERVATION_MS = 21 * 24 * 3600 * 1000;
const ANCIENNES = (k) => k === "materiautheque-5e" || k === "materiautheque-i2" || k === "materiautheque-niveau"
  || k === "materiautheque-piece" || k.startsWith("materiautheque-4e-");

const sur = (f, def) => { try { return f(); } catch { return def; } };

export function creerTravaux(ls, ss, maintenant = () => Date.now()) {
  const lire = () => sur(() => JSON.parse(ls.getItem(CLE_INDEX)) || {}, {});
  const ecrire = (ix) => sur(() => ls.setItem(CLE_INDEX, JSON.stringify(ix)));
  const cles = () => sur(() => Array.from({ length: ls.length }, (_, i) => ls.key(i)), []);
  const prefixeDe = (id) => `materiautheque@${id}:`;
  let enMemoire = null; // si sessionStorage est indisponible

  function courant() {
    const id = sur(() => ss.getItem(CLE_COURANT), enMemoire) ?? enMemoire;
    return id && lire()[id] ? id : null;
  }
  function ouvrir(id) { enMemoire = id; sur(() => ss.setItem(CLE_COURANT, id)); }
  function fermer() { enMemoire = null; sur(() => ss.removeItem(CLE_COURANT)); }

  function creer({ prenoms, classe }) {
    const id = maintenant().toString(36) + Math.random().toString(36).slice(2, 6);
    const ix = lire();
    ix[id] = { prenoms, classe, cree: maintenant(), maj: maintenant(), avancement: "pas commencé" };
    ecrire(ix);
    ouvrir(id);
    return id;
  }
  function toucher(infos) {
    const id = courant(); if (!id) return;
    const ix = lire();
    ix[id] = { ...ix[id], ...infos, maj: maintenant() };
    ecrire(ix);
  }
  function supprimer(id) {
    const p = prefixeDe(id);
    cles().filter((k) => k && k.startsWith(p)).forEach((k) => sur(() => ls.removeItem(k)));
    const ix = lire(); delete ix[id]; ecrire(ix);
    if (courant() === id) fermer();
  }
  function purger() {
    const ix = lire(), limite = maintenant() - CONSERVATION_MS;
    Object.entries(ix).filter(([, t]) => !(t.maj > limite)).forEach(([id]) => supprimer(id));
  }
  // Liste pour l'écran « Nous reprenons », du plus récent au plus ancien.
  function liste() {
    return Object.entries(lire()).map(([id, t]) => ({ id, ...t })).sort((a, b) => b.maj - a.maj);
  }
  // Ancien enregistrement unique (avant les travaux par binôme) → un travail à reprendre.
  function migrer(etiquette) {
    const anciennes = cles().filter((k) => k && ANCIENNES(k));
    if (!anciennes.length) return null;
    const id = "ancien" + maintenant().toString(36);
    const p = prefixeDe(id);
    let infos = { prenoms: "Travail sans nom", classe: "" };
    anciennes.forEach((k) => {
      const v = sur(() => ls.getItem(k), null);
      if (v !== null) sur(() => ls.setItem(p + k, v));
      const e = sur(() => JSON.parse(v), null);
      if (e && e.ident && (e.ident.prenom || e.ident.prenom2)) infos = etiquette(e);
      sur(() => ls.removeItem(k));
    });
    const ix = lire();
    ix[id] = { ...infos, cree: maintenant(), maj: maintenant(), avancement: "enregistré avant la mise à jour" };
    ecrire(ix);
    return id;
  }
  const prefixe = () => { const id = courant(); return id ? prefixeDe(id) : ""; };

  return { courant, ouvrir, fermer, creer, toucher, supprimer, purger, liste, migrer, prefixe, lire };
}
