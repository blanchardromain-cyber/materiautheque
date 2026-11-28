// Catalogue des matériaux (?catalogue) : toutes les propriétés du niveau 4 dans un seul tableau,
// à consulter sans parcours (exercices de P11 : relevé des propriétés, énergie grise).
// Lecture seule : aucun travail enregistré, aucun verdict.
import { $, esc } from "./commun.js";
import { formaterValeur } from "./moteur.js";

const COLONNES = [
  ["masseVolumique", "Masse volumique", (m) => `${formaterValeur(m.masseVolumique)} g/cm³`],
  ["notes.rigidite", "Rigidité", (m) => jauge(m.notes.rigidite)],
  ["notes.chocs", "Résistance aux chocs", (m) => jauge(m.notes.chocs)],
  ["notes.eau", "Résistance à l'eau", (m) => jauge(m.notes.eau)],
  ["notes.usure", "Résistance à l'usure", (m) => jauge(m.notes.usure)],
  ["tempMax", "Temp. max (°C)", (m) => esc(m.tempMaxTexte)],
  ["elec", "Électricité", (m) => esc(m.elec)],
  ["cout", "Coût", (m) => `<span aria-label="coût ${m.cout} sur 3">${"€".repeat(m.cout)}</span>`],
  ["recyclage.note", "Recyclabilité", (m) => jauge(m.recyclage.note)],
  ["energieGrise", "Énergie grise (kJ par gramme)", (m) => `<strong>${formaterValeur(m.energieGrise)}</strong>`],
];
// La note est écrite en chiffres à côté de la jauge : l'élève la relève sans compter des segments.
const jauge = (n) => `<span class="jauge" style="--n:${n}" aria-hidden="true"></span> <span class="note-chiffre">${n}/5</span>`;

export function rendreCatalogue(D, niveau = 4) {
  const familles = Object.fromEntries(D.familles.map((f) => [f.id, f]));
  const mats = D.materiaux.filter((m) => m.masseVolumique != null && m.energieGrise != null);
  $("#piece").textContent = "Catalogue des matériaux";
  $("#etapes").innerHTML = "";
  $("#niveau").hidden = true;
  $("#changer-binome").hidden = true;
  const ligne = (m) => {
    const f = familles[m.famille];
    return `<tr data-nom="${esc((m.nom[niveau] + " " + m.nom["5"]).toLowerCase())}" style="--famille:${f.couleur}">
      <th scope="row"><span class="cat-nom">${esc(m.nom[niveau])}</span><span class="cat-courant">${esc(m.nom["5"])}</span></th>
      <td>${esc(f.nom[niveau])}<br><span class="cat-sous">${esc(m.sousFamille[niveau] || "")}</span></td>
      ${COLONNES.map(([, , v]) => `<td>${v(m)}</td>`).join("")}</tr>`;
  };
  $("#scene").innerHTML = `<section class="catalogue">
    <h1 tabindex="-1">Catalogue des matériaux</h1>
    <p class="consigne">Toutes les propriétés des matériaux, comme dans les cartes du parcours. Repère ta ligne, puis relève la valeur dans la bonne colonne.</p>
    <label class="cat-filtre">Chercher un matériau <input type="search" id="cat-cherche" autocomplete="off" placeholder="ex. : aluminium, PP, bois"></label>
    <div class="tableau-defile"><table class="comparateur catalogue-table">
      <caption>${mats.length} matériaux · notes sur 5 (5 = le meilleur) · coût de € à €€€</caption>
      <thead><tr><th scope="col">Matériau</th><th scope="col">Famille / sous-famille</th>${COLONNES.map(([, t]) => `<th scope="col">${t}</th>`).join("")}</tr></thead>
      <tbody>${mats.map(ligne).join("")}</tbody>
    </table></div>
    <p class="aide"><strong>Énergie grise</strong> : toute l'énergie qu'il faut pour qu'une pièce existe — extraire la matière première,
      la transformer, fabriquer la pièce, la transporter, puis la traiter en fin de vie (son utilisation n'est pas comptée).
      Les valeurs sont des ordres de grandeur pour un matériau neuf, en kilojoules par gramme (kJ par gramme, c'est aussi des MJ par kg).</p>
  </section>`;
  $("#cat-cherche").addEventListener("input", (e) => {
    const t = e.target.value.trim().toLowerCase();
    document.querySelectorAll(".catalogue-table tbody tr").forEach((tr) => { tr.hidden = !!t && !tr.dataset.nom.includes(t); });
  });
}
