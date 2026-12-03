import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { isPlaceAlert, parsePlaceAlert } from "./tender-place";
import { dedupKey } from "./tender-tools";

const html = readFileSync("supabase/functions/_shared/fixtures/place-alert.html", "utf8");

describe("alertes PLACE", () => {
  it("reconnaît l'objet du mail", () => {
    expect(isPlaceAlert("Mentions Légales - Place - Plate-forme des achats de l'état - Nouvelles consultations : 1 - Conseil")).toBe(true);
    expect(isPlaceAlert("Courrier AWS N°12")).toBe(false);
  });
  it("extrait chaque consultation du tableau et les CPV du rappel", () => {
    const { notices, cpv } = parsePlaceAlert(html);
    expect(cpv).toEqual(["79400000", "79998000", "79419000", "79952000"]);
    expect(notices).toHaveLength(1);
    const n = notices[0];
    expect(n).toMatchObject({
      consultationId: "3115072",
      orgAcronyme: "l2m",
      url: "https://www.marches-publics.gouv.fr/?page=Entreprise.EntrepriseAdvancedSearch&AllCons&id=3115072&orgAcronyme=l2m",
      procedure: "MAPA",
      categorie: "Services",
      dateparution: "2026-12-02",
      reference: "MP2026-12",
      acheteur: "Chambres de Commerce et d'Industrie (CCI)",
      datelimitereponse: "2026-12-15T16:00:00.000Z",
    });
    expect(n.intitule).toBe("Marché d’assistance et conseils de gestion du patrimoine foncier et immobilier de la CCI Loir-et-Cher");
  });
  it("utilise la même clé de doublon que les autres sources", () => {
    const n = parsePlaceAlert(html).notices[0];
    expect(dedupKey({ objet: n.intitule, acheteur: n.acheteur, datelimitereponse: n.datelimitereponse })).toContain("|2026-12-15");
  });
  it("ne renvoie rien pour un mail sans tableau", () => {
    expect(parsePlaceAlert("<p>Bonjour</p>").notices).toEqual([]);
  });
});
