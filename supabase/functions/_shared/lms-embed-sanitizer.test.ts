import { describe, expect, it, vi } from "vitest";
import { sanitizeEmbedHtml, sanitizeUpdatePatch, sanitizeRestructureBlocks } from "./lms-block-catalog";

const widget = '<style>input:checked+label{font-weight:bold}</style><input type="radio" id="q" name="answer"><label for="q">Oui</label><details><summary>Réponse</summary>Bravo</details>';
describe("MCP script-free HTML/CSS writes", () => {
  it("preserves widgets in update and restructure for both block types", () => {
    for (const [type, key] of [["html_embed", "html"], ["exercise", "interactive_html"]]) {
      const patch = sanitizeUpdatePatch(type, { [key]: widget });
      expect(patch[key]).toContain("<style>");
      expect(patch[key]).toContain('for="q"');
      const blocks = sanitizeRestructureBlocks([{ type, content: { [key]: widget, ...(type === "exercise" ? { prompt_html: "Question" } : {}) } }]);
      expect(blocks[0].content[key]).toContain('type="radio"');
      expect(blocks[0].content[key]).toContain("<summary>");
    }
  });
  it("keeps author scripts, buttons and data attributes byte for byte", () => {
    const engine = '<style>a { text-decoration: none; }</style><input type="radio" name="duree" value=">15 min" data-filter="duree"><button class="search-button" onclick="scrollToResults()">Rechercher</button><script>function scrollToResults() { document.getElementById("g").innerHTML = `<a href="${u}">x</a>`; }</script>';
    for (const [type, key] of [["html_embed", "html"], ["exercise", "interactive_html"]]) {
      expect(sanitizeUpdatePatch(type, { [key]: engine })[key]).toBe(engine);
      const blocks = sanitizeRestructureBlocks([{ type, content: { [key]: engine, ...(type === "exercise" ? { prompt_html: "Question" } : {}) } }]);
      expect(blocks[0].content[key]).toBe(engine);
    }
  });
  it("refuses a non-string HTML value instead of storing a truncated one", () => {
    expect(() => sanitizeUpdatePatch("html_embed", { html: { value: "<p>x</p>" } })).toThrow(/update refused/);
    expect(() => sanitizeRestructureBlocks([{ type: "html_embed", content: { html: ["<p>x</p>"] } }])).toThrow(/update refused/);
  });
  it("accepts upcoming_sessions in a restructure", () => {
    const blocks = sanitizeRestructureBlocks([{ type: "upcoming_sessions", content: { catalog_ids: ["21648e11-61cb-4e81-89f1-0cfcba4498ee"], layout: "cta" } }]);
    expect(blocks[0]).toMatchObject({ type: "upcoming_sessions", kind: "content", content: { layout: "cta" } });
  });
  it("blocks dangerous markup and encoded URL schemes", () => {
    const html = sanitizeEmbedHtml('<script>bad()</script><input type="submit"><input type="file"><input type="checkbox" onclick="bad()"><form action="https://example.com">form</form><object>obj</object><embed><a href="java&#x73;cript:bad()">link</a>');
    expect(html).not.toMatch(/<script|bad\(\)|type="submit"|type="file"|onclick|<form|action=|<object|<embed|javascript:/i);
    expect(html).toContain('type="checkbox"');
  });
  it("keeps nested srcdoc CSS but strips scripts and overrides sandbox", () => {
    const html = sanitizeEmbedHtml('<iframe sandbox="allow-scripts" srcdoc="&lt;style&gt;p{color:red}&lt;/style&gt;&lt;script&gt;bad()&lt;/script&gt;&lt;p&gt;OK&lt;/p&gt;"></iframe>');
    const frame = new DOMParser().parseFromString(html, "text/html").querySelector("iframe");
    expect(frame?.getAttribute("srcdoc")).toContain("<style>");
    expect(frame?.getAttribute("srcdoc")).not.toContain("script");
    expect(frame?.getAttribute("sandbox")).toBe("allow-same-origin");
  });
});
