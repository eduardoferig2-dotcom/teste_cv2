"use client";

import { usePathname } from "next/navigation";
import ThemeToggle from "@/components/ThemeToggle";
import { getDictionary } from "@/i18n/dictionary";
import { useAdminStatus } from "./AdminStatus";
import PublishButton from "./PublishButton";

const sections: Record<string, string> = {
  projetos: "projetos",
  experiencias: "experiências",
  competencias: "competências",
  formacao: "formação",
  idiomas: "idiomas",
  importar: "importar",
  aparencia: "aparência",
};

const themeDict = getDictionary("pt").theme;

export default function AdminHeader({ name, photoPath }: { name: string; photoPath: string | null }) {
  const pathname = usePathname();
  const { dirty, crumb, menuOpen, setMenuOpen } = useAdminStatus();
  const section = sections[pathname.split("/")[2] ?? ""] ?? "perfil";
  const initials = name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join("");

  return (
    <header className="flex items-center gap-3 border-b border-[var(--border)] px-4 py-3 text-sm md:px-6">
      <a href="#conteudo" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-[var(--surface)] focus:px-4 focus:py-2">
        Pular para o conteúdo
      </a>
      <button
        type="button"
        id="admin-menu-button"
        aria-label="Abrir menu"
        aria-controls="admin-sidebar"
        aria-expanded={menuOpen}
        onClick={() => setMenuOpen(!menuOpen)}
        className="btn btn-icon text-lg md:hidden"
      >
        ☰
      </button>
      <span className="whitespace-nowrap font-mono text-[var(--accent)]">&gt; admin</span>
      <span className="min-w-0 truncate text-[var(--muted)]">
        / {section}
        {crumb && <> / {crumb}</>}
      </span>
      <span className="flex-1" />
      <span className={`whitespace-nowrap font-mono text-xs ${dirty ? "text-[var(--danger)]" : "text-[var(--success)]"}`}>
        ● {dirty ? "alterações não salvas" : "salvo"}
      </span>
      <ThemeToggle dict={themeDict} />
      <a href="/" target="_blank" rel="noopener" className="pill hidden sm:inline-flex">Prévia do site ↗</a>
      <PublishButton />
      <span
        aria-hidden="true"
        className="flex h-10 w-10 items-center justify-center overflow-hidden rounded-full border border-[var(--border)] bg-[var(--surface)] text-xs font-semibold"
      >
        {photoPath ? (
          // eslint-disable-next-line @next/next/no-img-element -- foto local em /uploads
          <img src={photoPath} alt="" className="h-full w-full object-cover" />
        ) : (
          initials
        )}
      </span>
    </header>
  );
}
