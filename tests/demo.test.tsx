import { readFileSync } from "node:fs";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import DemoBar from "@/components/DemoBar";
import GettingStarted from "@/components/admin/GettingStarted";
import { EXAMPLE_NAME, isExampleContent } from "@/lib/example";
import { ACCENTS, FONTS } from "@/lib/themes";

afterEach(() => {
  cleanup();
  vi.unstubAllEnvs();
  document.getElementById("demo-theme")?.remove();
});

describe("faixa da demo", () => {
  it("só aparece na demo pública (NEXT_PUBLIC_DEMO=1); nas cópias, nada", () => {
    const { container } = render(<DemoBar locale="pt" theme={{ accent: "azul", font: "moderna" }} />);
    expect(container.innerHTML).toBe("");
  });

  it("leva para o modelo e troca o tema ao vivo", () => {
    vi.stubEnv("NEXT_PUBLIC_DEMO", "1");
    vi.stubEnv("NEXT_PUBLIC_TEMPLATE_URL", "https://github.com/eduardoerig/portifolIA");
    render(<DemoBar locale="pt" theme={{ accent: "rosa", font: "moderna" }} />);
    expect(screen.getByRole("link", { name: /Crie o seu/ }).getAttribute("href")).toBe("https://github.com/eduardoerig/portifolIA/generate");
    expect((screen.getByLabelText("Cor") as HTMLSelectElement).value).toBe("rosa"); // começa no tema do site
    fireEvent.change(screen.getByLabelText("Cor"), { target: { value: "verde" } });
    expect(document.getElementById("demo-theme")?.textContent).toContain(ACCENTS.verde.dark.accent);
    fireEvent.change(screen.getByLabelText("Fonte"), { target: { value: "tecnica" } });
    expect(document.getElementById("demo-theme")?.textContent).toContain(FONTS.tecnica.title);
  });

  it("em inglês fala inglês", () => {
    vi.stubEnv("NEXT_PUBLIC_DEMO", "1");
    render(<DemoBar locale="en" theme={{ accent: "azul", font: "moderna" }} />);
    expect(screen.getByRole("link", { name: /Create yours/ })).toBeTruthy();
  });
});

describe("primeiros passos no painel", () => {
  it("reconhece o conteúdo de exemplo pelo nome do perfil (o mesmo do conteudo.json)", () => {
    const content = JSON.parse(readFileSync("tests/fixtures/conteudo-exemplo.json", "utf8"));
    expect(content.profile.name).toBe(EXAMPLE_NAME);
    expect(isExampleContent(EXAMPLE_NAME)).toBe(true);
    expect(isExampleContent("Bia Teste")).toBe(false);
  });

  it("mostra os passos com links para cada tela", () => {
    render(<GettingStarted />);
    expect(screen.getByRole("heading", { name: /Comece por aqui/ })).toBeTruthy();
    const hrefs = screen.getAllByRole("link").map((a) => a.getAttribute("href"));
    expect(hrefs).toEqual(["/admin/importar", "/admin", "/admin/aparencia"]);
    expect(screen.getByText(/Publicar/)).toBeTruthy();
  });
});

describe("botão Editar no painel (só no modo painel)", () => {
  it("aparece com npm run painel e leva ao painel; no site publicado, nada", async () => {
    const { default: EditButton } = await import("@/components/EditButton");
    const { container } = render(<EditButton />);
    expect(container.innerHTML).toBe("");
    cleanup();
    vi.stubEnv("PAINEL", "1");
    render(<EditButton />);
    expect(screen.getByRole("link", { name: /Editar no painel/ }).getAttribute("href")).toBe("/admin");
  });
});
