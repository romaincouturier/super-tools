import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import ImageHotspotBlockViewer from "./ImageHotspotBlockViewer";

beforeAll(() => vi.stubGlobal("ResizeObserver", class {
  observe() {}
  disconnect() {}
}));
afterEach(cleanup);

const content = {
  image_url: "/image.png",
  hotspots: [
    { id: "a", label: "Premier point", x_pct: 50, y_pct: 30, description_html: "<p>Première description</p>" },
    { id: "b", label: "Second point", x_pct: 50, y_pct: 45, description_html: "<p>Seconde description</p>" },
  ],
};

describe("Image annotée", () => {
  it("ouvre une seule description et permet de changer de point", () => {
    render(<ImageHotspotBlockViewer content={content} />);
    fireEvent.click(screen.getByRole("button", { name: "Premier point" }));
    expect(screen.getByRole("region", { name: "Premier point" })).toHaveTextContent("Première description");
    fireEvent.click(screen.getByRole("button", { name: "Second point" }));
    expect(screen.queryByRole("region", { name: "Premier point" })).not.toBeInTheDocument();
    expect(screen.getByRole("region", { name: "Second point" })).toHaveTextContent("Seconde description");
  });

  it("ferme par la croix, le même point ou l'image", () => {
    const { container } = render(<ImageHotspotBlockViewer content={content} />);
    const point = screen.getByRole("button", { name: "Premier point" });
    fireEvent.click(point);
    fireEvent.click(screen.getByRole("button", { name: "Fermer la description" }));
    expect(screen.queryByRole("region")).not.toBeInTheDocument();
    fireEvent.click(point);
    fireEvent.click(point);
    expect(screen.queryByRole("region")).not.toBeInTheDocument();
    fireEvent.click(point);
    fireEvent.click(container.querySelector("img")!);
    expect(screen.queryByRole("region")).not.toBeInTheDocument();
  });
});