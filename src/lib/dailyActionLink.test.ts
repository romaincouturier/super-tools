import { describe, expect, it } from "vitest";
import { splitActionLink } from "./dailyActionLink";

describe("splitActionLink", () => {
  it("isole le lien final", () => {
    expect(splitActionLink("Date limite CFP : 20 décembre (J-10) — événement le 12 mars 2027, Lyon — https://cfp.example/x"))
      .toEqual({ text: "Date limite CFP : 20 décembre (J-10) — événement le 12 mars 2027, Lyon", url: "https://cfp.example/x" });
  });
  it("laisse intacte une description sans lien", () => {
    expect(splitActionLink("Vérifier le CFP")).toEqual({ text: "Vérifier le CFP", url: null });
    expect(splitActionLink(null)).toEqual({ text: null, url: null });
  });
});
