// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";
import robots from "@/app/robots";
import sitemap from "@/app/sitemap";

afterEach(() => vi.unstubAllEnvs());

describe("SEO", () => {
  it("sitemap lista as duas versões, apontando uma para a outra", () => {
    const urls = sitemap();
    expect(urls.map((u) => new URL(u.url).pathname)).toEqual(["/", "/en/"]);
    expect(urls[0].alternates?.languages?.en).toMatch(/\/en\/$/);
  });

  it("mantém o subcaminho do site (GitHub Pages de um repositório comum)", () => {
    vi.stubEnv("SITE_URL", "https://ana.github.io/portifolIA");
    expect(sitemap().map((u) => u.url)).toEqual(["https://ana.github.io/portifolIA/", "https://ana.github.io/portifolIA/en/"]);
    expect(robots().sitemap).toBe("https://ana.github.io/portifolIA/sitemap.xml");
  });

  it("robots libera o site e indica o sitemap", () => {
    const r = robots();
    const rule = Array.isArray(r.rules) ? r.rules[0] : r.rules;
    expect(rule.allow).toBe("/");
    expect(String(r.sitemap)).toMatch(/\/sitemap\.xml$/);
  });
});
