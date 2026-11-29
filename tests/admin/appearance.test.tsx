import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AdminStatusProvider } from "@/components/admin/AdminStatus";
import AppearancePanel from "@/components/admin/AppearancePanel";
import Toast from "@/components/admin/Toast";

const refresh = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh, push: vi.fn() }), usePathname: () => "/admin/aparencia" }));
const saveTheme = vi.fn();
vi.mock("@/app/(admin)/admin/actions", () => ({ saveTheme: (t: unknown) => saveTheme(t) }));

beforeEach(() => {
  vi.clearAllMocks();
  saveTheme.mockResolvedValue({ ok: true });
});
afterEach(cleanup);

const ui = () => render(<AdminStatusProvider><AppearancePanel theme={{ accent: "azul", font: "moderna" }} /><Toast /></AdminStatusProvider>);

describe("Aparência", () => {
  it("mostra as cores e as fontes como opções, com a atual marcada", () => {
    ui();
    expect((screen.getByRole("radio", { name: "Azul" }) as HTMLInputElement).checked).toBe(true);
    expect(screen.getAllByRole("radio", { name: /Azul|Verde|Roxo|Laranja|Rosa|Grafite/ })).toHaveLength(6);
    expect((screen.getByRole("radio", { name: /Moderna/ }) as HTMLInputElement).checked).toBe(true);
    expect(screen.getAllByRole("radio", { name: /Moderna|Clássica|Técnica/ })).toHaveLength(3);
  });

  it("escolher já salva (sem botão de salvar) e atualiza a tela", async () => {
    ui();
    fireEvent.click(screen.getByRole("radio", { name: "Verde" }));
    await waitFor(() => expect(saveTheme).toHaveBeenCalledWith({ accent: "verde", font: "moderna" }));
    expect(refresh).toHaveBeenCalled();
    expect(await screen.findByText(/Aparência salva/)).toBeTruthy();
    fireEvent.click(screen.getByRole("radio", { name: /Técnica/ }));
    await waitFor(() => expect(saveTheme).toHaveBeenLastCalledWith({ accent: "verde", font: "tecnica" }));
  });

  it("se não salvar, volta para a opção de antes e avisa", async () => {
    saveTheme.mockResolvedValue({ ok: false });
    ui();
    fireEvent.click(screen.getByRole("radio", { name: "Rosa" }));
    expect(await screen.findByText(/Não deu para salvar/)).toBeTruthy();
    expect((screen.getByRole("radio", { name: "Azul" }) as HTMLInputElement).checked).toBe(true);
  });
});
