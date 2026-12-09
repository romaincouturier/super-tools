import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { isPlaceAlert, matchPlaceNotice, parsePlaceAlert } from "./tender-place";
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
  it("découpe correctement une alerte de plusieurs consultations", () => {
    const { notices, keywords } = parsePlaceAlert(readFileSync("supabase/functions/_shared/fixtures/place-alert-multi.html", "utf8"));
    expect(keywords).toBe("");
    expect(notices.map((n) => [n.consultationId, n.procedure, n.reference])).toEqual([
      ["3106972", "AOO", "26MAR010-ACF0-LUTTE-ANTI-VECTORI"],
      ["3110077", "MAPA", "2026-10"],
      ["3115877", "MAPA", "26-MAPA-S284"],
    ]);
    expect(notices[1].intitule).toBe("Assemblée générale du personnel de la Caf du Rhône");
    expect(notices[1].dateparution).toBe("2026-12-03");
  });
  it("retient une consultation quand l'alerte PLACE porte un mot-clé suivi", () => {
    const config = { cpvCodes: [], keywords: ["facilitation graphique"], exclusions: ["mobilier"] };
    const notice = { intitule: "ACCORD-CADRE CONCEPTION D'OUTILS DE COMMUNICATION - GRAPHISME", text: "Objet : outils de communication" };
    expect(matchPlaceNotice(notice, { cpv: ["79822500"], keywords: "facilitation graphique" }, config))
      .toEqual({ keep: true, matched: ["facilitation graphique (critère de l'alerte PLACE)"], reason: null });
    expect(matchPlaceNotice(notice, { cpv: ["79822500"], keywords: "" }, config))
      .toEqual({ keep: false, matched: [], reason: "Aucun mot-clé suivi dans l'objet" });
    expect(matchPlaceNotice({ ...notice, text: "Objet : mobilier de bureau" }, { cpv: [], keywords: "facilitation graphique" }, config).keep).toBe(false);
  });
  it("applique les mots-clés larges des alertes à l'intitulé et à l'objet (alerte du 09/12/2026)", () => {
    const config = { cpvCodes: [], keywords: [], exclusions: [], alertKeywords: ["formation", "managérial", "accompagnement"] };
    const alert = { cpv: ["79400000"], keywords: "" };
    expect(matchPlaceNotice({ intitule: "Marché d'accompagnement managérial et formation RPS", text: "" }, alert, config).matched)
      .toEqual(["formation", "managérial", "accompagnement"]);
    expect(matchPlaceNotice({
      intitule: "Prestation Transition Écologique",
      objet: "Prestation d'accompagnement RH dans le domaine de la transition écologique",
      text: "",
    }, alert, config).keep).toBe(true);
    expect(matchPlaceNotice({ intitule: "Assistance technique pour le système qualité", text: "" }, alert, config).keep).toBe(false);
  });
});
