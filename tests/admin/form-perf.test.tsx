import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AdminStatusProvider } from "@/components/admin/AdminStatus";
import ItemEditor from "@/components/admin/ItemEditor";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }), usePathname: () => "/admin" }));
vi.mock("@/app/(admin)/admin/actions", () => ({
  saveItem: vi.fn(async () => ({ ok: true })),
  updateProfile: vi.fn(async () => ({ ok: true })),
  requestUpload: vi.fn(),
  skillIcon: vi.fn(),
}));
// Conta quantas vezes cada campo traduzível é desenhado.
const renders: Record<string, number> = {};
vi.mock("@/components/admin/form/I18nField", async () => {
  const real = await vi.importActual<typeof import("@/components/admin/form/I18nField")>("@/components/admin/form/I18nField");
  return { default: (p: Parameters<typeof real.default>[0]) => ((renders[p.def.name] = (renders[p.def.name] ?? 0) + 1), real.default(p)) };
});
afterEach(cleanup);

const project = { id: 3, title: "Pedidos", titleEn: "", description: "d", descriptionEn: "Orders", stack: '["PHP"]', stackEn: "[]", url: "", metric: "", metricEn: "", imagePath: null, visible: true };

describe("desempenho do formulário", () => {
  it("digitar num campo não desenha de novo os outros campos", () => {
    render(<AdminStatusProvider><ItemEditor kind="project" row={project} base="/admin/projetos" /></AdminStatusProvider>);
    const before = { ...renders };
    fireEvent.change(screen.getByLabelText("Título em português"), { target: { value: "Pedidos online" } });
    expect((screen.getByLabelText("Título em português") as HTMLInputElement).value).toBe("Pedidos online");
    expect(renders.title).toBeGreaterThan(before.title); // o campo digitado acompanha
    expect(renders.description).toBe(before.description); // os outros ficam como estavam
    expect(renders.metric).toBe(before.metric);
  });
});
