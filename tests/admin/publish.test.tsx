import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AdminStatusProvider, useAdminStatus } from "@/components/admin/AdminStatus";
import PublishButton, { CONTENT_CHANGED } from "@/components/admin/PublishButton";
import Toast from "@/components/admin/Toast";

vi.mock("@/app/(admin)/admin/actions", () => ({ publishState: vi.fn(), publishNow: vi.fn(), backupDraft: vi.fn() }));
afterEach(cleanup);

const info = { siteUrl: "https://ana.github.io/", actionsUrl: "https://github.com/ana/ana.github.io/actions", codespace: false };
const state = (pending: number) => vi.fn(async () => ({ pending, ...info }));

function Leave({ fn }: { fn: () => Promise<boolean> }) {
  const { setLeave } = useAdminStatus();
  act(() => setLeave(fn));
  return null;
}

const ui = (props: React.ComponentProps<typeof PublishButton>, leave?: () => Promise<boolean>) =>
  render(
    <AdminStatusProvider>
      {leave && <Leave fn={leave} />}
      <PublishButton {...props} />
      <Toast />
    </AdminStatusProvider>,
  );

describe("botão Publicar", () => {
  it("mostra quantas mudanças faltam publicar e fica desabilitado sem nenhuma", async () => {
    ui({ getState: state(3), doPublish: vi.fn() });
    const btn = await screen.findByRole("button", { name: /Publicar.*3/ });
    expect(btn.hasAttribute("disabled")).toBe(false);
    cleanup();
    ui({ getState: state(0), doPublish: vi.fn() });
    await waitFor(() => expect(screen.getByRole("button", { name: /Publicar/ }).hasAttribute("disabled")).toBe(true));
  });

  it("grava a edição aberta antes de publicar e avisa quando deu certo", async () => {
    const order: string[] = [];
    const leave = vi.fn(async () => (order.push("salvou"), true));
    const doPublish = vi.fn(async () => (order.push("publicou"), { ok: true as const, files: 3, ...info }));
    ui({ getState: state(3), doPublish }, leave);
    fireEvent.click(await screen.findByRole("button", { name: /Publicar.*3/ }));
    await waitFor(() => expect(screen.getByRole("status").textContent).toMatch(/Publicado!.*1–2 minutos.*Settings → Pages/));
    expect(order).toEqual(["salvou", "publicou"]);
    expect(screen.getByRole("button", { name: "Abrir meu site" })).toBeTruthy();
  });

  it("edição aberta com erro: não publica e explica", async () => {
    const doPublish = vi.fn();
    ui({ getState: state(2), doPublish }, async () => false);
    fireEvent.click(await screen.findByRole("button", { name: /Publicar.*2/ }));
    expect((await screen.findByRole("alert")).textContent).toMatch(/Corrija o campo/);
    expect(doPublish).not.toHaveBeenCalled();
  });

  it.each([
    ["forbidden", /Use this template/],
    ["behind", /Nada foi perdido/],
    ["auth", /gh auth login/],
    ["nothing", /Nada novo para publicar/],
    ["error", /continuam aqui/],
    ["noremote", /ainda não está ligado a um repositório/],
    ["notmain", /branch main/],
    ["merging", /mesclagem/],
  ] as const)("falha %s mostra a explicação certa", async (reason, text) => {
    ui({ getState: state(1), doPublish: vi.fn(async () => ({ ok: false as const, reason, ...info })) });
    fireEvent.click(await screen.findByRole("button", { name: /Publicar.*1/ }));
    expect((await screen.findByRole("alert")).textContent).toMatch(text);
  });

  it("no Codespaces guarda cópia de segurança a cada 10 min enquanto há mudança; fora dele, não", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    try {
      const backup = vi.fn(async () => "saved" as const);
      ui({ getState: vi.fn(async () => ({ pending: 2, ...info, codespace: true })), doPublish: vi.fn(), backup });
      await screen.findByRole("button", { name: /Publicar.*2/ });
      await act(async () => void vi.advanceTimersByTime(10 * 60_000));
      expect(backup).toHaveBeenCalledTimes(1);
      cleanup();
      const none = vi.fn(async () => "saved" as const);
      ui({ getState: state(2), doPublish: vi.fn(), backup: none });
      await screen.findByRole("button", { name: /Publicar.*2/ });
      await act(async () => void vi.advanceTimersByTime(10 * 60_000));
      expect(none).not.toHaveBeenCalled();
    } finally {
      vi.useRealTimers();
    }
  });

  it("cópia de segurança que falha 3 vezes seguidas avisa para publicar", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    try {
      const backup = vi.fn(async () => "error" as const);
      ui({ getState: vi.fn(async () => ({ pending: 2, ...info, codespace: true })), doPublish: vi.fn(), backup });
      await screen.findByRole("button", { name: /Publicar.*2/ });
      for (let i = 0; i < 3; i++) await act(async () => void vi.advanceTimersByTime(10 * 60_000));
      expect(backup).toHaveBeenCalledTimes(3);
      expect(screen.getByRole("status").textContent).toMatch(/cópia de segurança/);
    } finally {
      vi.useRealTimers();
    }
  });

  it("atualiza o contador na hora quando outra tela muda o conteúdo (ex.: importar)", async () => {
    const getState = vi.fn(async () => ({ pending: 0, ...info }));
    ui({ getState, doPublish: vi.fn() });
    await waitFor(() => expect(getState).toHaveBeenCalled());
    const calls = getState.mock.calls.length;
    getState.mockResolvedValue({ pending: 7, ...info });
    act(() => void window.dispatchEvent(new Event(CONTENT_CHANGED)));
    await waitFor(() => expect(getState.mock.calls.length).toBeGreaterThan(calls));
    expect(await screen.findByRole("button", { name: /Publicar.*7/ })).toBeTruthy();
  });
});
