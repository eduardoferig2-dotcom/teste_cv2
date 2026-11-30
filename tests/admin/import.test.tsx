import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AdminStatusProvider } from "@/components/admin/AdminStatus";
import ImportPanel from "@/components/admin/ImportPanel";
import Toast from "@/components/admin/Toast";
import type { ImportResult } from "@/lib/importers/types";

const refresh = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh, push: vi.fn() }), usePathname: () => "/admin/importar" }));
const previewImport = vi.fn();
const applyImportNow = vi.fn();
const undoImportNow = vi.fn();
vi.mock("@/app/(admin)/admin/actions", () => ({
  previewImport: (f: FormData) => previewImport(f),
  applyImportNow: (d: unknown, s: unknown) => applyImportNow(d, s),
  undoImportNow: () => undoImportNow(),
  exportJsonResume: vi.fn(),
}));

const data: ImportResult = {
  profile: { name: "Bia", role: "Analista" },
  experiences: [{ role: "Analista", company: "Firma", location: "", period: "2020 – atual", current: true, bullets: [] }],
  education: [],
  skills: [{ name: "Excel", group: "Competências", level: null }, { name: "SQL", group: "Competências", level: null }],
  languages: [],
  projects: [],
};
const counts = { profile: 2, experiences: 1, education: 0, skills: 2, languages: 0, projects: 0 };

beforeEach(() => {
  vi.clearAllMocks();
  previewImport.mockResolvedValue({ ok: true, source: "linkedin", data, counts, warnings: [] });
  applyImportNow.mockResolvedValue({ ok: true });
  undoImportNow.mockResolvedValue(true);
});
afterEach(cleanup);

const ui = () => render(<AdminStatusProvider><ImportPanel /><Toast /></AdminStatusProvider>);
const choose = (name = "export.zip") =>
  fireEvent.change(screen.getByLabelText(/Escolher arquivo/), { target: { files: [new File(["x"], name)] } });

describe("Importar", () => {
  it("explica como baixar a exportação do LinkedIn", () => {
    ui();
    expect(screen.getByText(/Obter uma cópia dos seus dados/)).toBeTruthy();
  });

  it("mostra a prévia: o que veio, marcado; seção vazia desabilitada", async () => {
    ui();
    choose();
    expect(await screen.findByText(/LinkedIn/, { selector: "h2" })).toBeTruthy();
    const exp = screen.getByRole("checkbox", { name: /Experiências \(1\)/ });
    expect((exp as HTMLInputElement).checked).toBe(true);
    const edu = screen.getByRole("checkbox", { name: /Formação \(0\)/ }) as HTMLInputElement;
    expect(edu.checked).toBe(false);
    expect(edu.disabled).toBe(true);
    expect(screen.getByText(/substituem o que está no painel/)).toBeTruthy();
  });

  it("exportação do LinkedIn sem algumas planilhas: diz o que não veio e como pedir de novo", async () => {
    ui();
    choose();
    const note = (await screen.findByText(/Não vieram neste arquivo/)).closest("p")!;
    expect(note.textContent).toContain("Formação, Idiomas e Projetos");
    expect(note.textContent).toMatch(/Quer algo em particular/);
  });

  it("exportação completa: sem o aviso do que faltou", async () => {
    previewImport.mockResolvedValue({ ok: true, source: "linkedin", data, counts: { profile: 2, experiences: 1, education: 1, skills: 2, languages: 1, projects: 1 }, warnings: [] });
    ui();
    choose();
    await screen.findByText(/LinkedIn/, { selector: "h2" });
    expect(screen.queryByText(/Não vieram neste arquivo/)).toBeNull();
  });

  it("importa só as seções marcadas, atualiza o painel e oferece desfazer", async () => {
    ui();
    choose();
    fireEvent.click(await screen.findByRole("checkbox", { name: /Competências \(2\)/ }));
    fireEvent.click(screen.getByRole("button", { name: /Importar 2 seções/ }));
    await waitFor(() => expect(applyImportNow).toHaveBeenCalledWith(data, ["profile", "experiences"]));
    expect(refresh).toHaveBeenCalled();
    vi.stubGlobal("confirm", vi.fn(() => true));
    fireEvent.click(await screen.findByRole("button", { name: "Desfazer importação" }));
    await waitFor(() => expect(undoImportNow).toHaveBeenCalled());
    expect(await screen.findByText(/Importação desfeita/)).toBeTruthy();
    vi.unstubAllGlobals();
  });

  it("voltando à página depois de importar, o Desfazer continua lá", async () => {
    vi.stubGlobal("confirm", vi.fn(() => true));
    render(<AdminStatusProvider><ImportPanel canUndo /><Toast /></AdminStatusProvider>);
    fireEvent.click(screen.getByRole("button", { name: "Desfazer importação" }));
    await waitFor(() => expect(undoImportNow).toHaveBeenCalled());
    vi.unstubAllGlobals();
  });

  it("mostra os avisos do que precisa ajustar depois", async () => {
    previewImport.mockResolvedValue({ ok: true, source: "linkedin", data, counts, warnings: ["Perfil: Resumo tem 1300 caracteres (limite 1200)."] });
    ui();
    choose();
    expect(await screen.findByText(/Resumo tem 1300 caracteres/)).toBeTruthy();
  });

  it("desfazer pede confirmação", async () => {
    vi.stubGlobal("confirm", vi.fn(() => false));
    render(<AdminStatusProvider><ImportPanel canUndo /><Toast /></AdminStatusProvider>);
    fireEvent.click(screen.getByRole("button", { name: "Desfazer importação" }));
    expect(undoImportNow).not.toHaveBeenCalled();
    vi.unstubAllGlobals();
  });

  it("cópia de antes corrompida: explica em vez de dizer que não há o que desfazer", async () => {
    vi.stubGlobal("confirm", vi.fn(() => true));
    undoImportNow.mockResolvedValue("corrompido");
    render(<AdminStatusProvider><ImportPanel canUndo /><Toast /></AdminStatusProvider>);
    fireEvent.click(screen.getByRole("button", { name: "Desfazer importação" }));
    expect(await screen.findByText(/cópia de antes da importação está com erro/)).toBeTruthy();
    vi.unstubAllGlobals();
  });

  it("baixar JSON Resume com erro avisa", async () => {
    const actions = await import("@/app/(admin)/admin/actions");
    vi.mocked(actions.exportJsonResume).mockRejectedValue(new Error("x"));
    ui();
    fireEvent.click(screen.getByRole("button", { name: "Baixar JSON Resume (PT)" }));
    expect(await screen.findByText(/Não deu para gerar o arquivo/)).toBeTruthy();
  });

  it("a prévia avisa que as imagens dos projetos antigos ficam de fora", async () => {
    ui();
    choose();
    expect(await screen.findByText(/imagens dos projetos substituídos/)).toBeTruthy();
  });

  it("arquivo errado mostra o motivo", async () => {
    previewImport.mockResolvedValue({ ok: false, error: "Este .zip não parece uma exportação do LinkedIn" });
    ui();
    choose("fotos.zip");
    expect((await screen.findByRole("alert")).textContent).toMatch(/não parece uma exportação do LinkedIn/);
  });
});
