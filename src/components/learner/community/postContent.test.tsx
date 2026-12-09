import { render, screen, cleanup } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { renderPostContent, shortUrlLabel } from "./postContent";

afterEach(cleanup);

describe("contenu d'un message de la communauté", () => {
  it("rend un lien markdown cliquable avec son libellé, sans afficher l'adresse", () => {
    render(<p>{renderPostContent("Voir le [calendrier des lives](https://academy.supertilt.fr/lms/x/home?view=calendar) !")}</p>);
    const link = screen.getByRole("link", { name: "calendrier des lives" });
    expect(link).toHaveAttribute("href", "https://academy.supertilt.fr/lms/x/home?view=calendar");
    expect(screen.queryByText(/\]\(/)).toBeNull();
  });

  it("raccourcit une adresse longue en clair", () => {
    expect(shortUrlLabel("https://www.exemple.fr/un/chemin/vraiment/tres/long/vers/une/page?x=1")).toBe("exemple.fr/un/chemin/vraiment/tres…");
  });
});
