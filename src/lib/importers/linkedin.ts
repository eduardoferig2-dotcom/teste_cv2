// Exportação de dados do LinkedIn (Configurações → Privacidade de dados → Obter uma cópia dos seus dados).
// Planilhas em inglês, com os nomes de coluna que o LinkedIn usa.
import { parseCsv } from "./csv";
import { compact, DEFAULT_GROUP, httpUrl, lines, period, type ImportResult } from "./types";

const PROFICIENCY: [RegExp, string, number][] = [
  [/native|bilingual/i, "Nativo ou bilíngue", 5],
  [/full professional/i, "Profissional completo", 4],
  [/professional working/i, "Profissional", 3],
  [/limited working/i, "Intermediário", 2],
  [/elementary/i, "Básico", 1],
];

export function fromLinkedIn(files: Map<string, Uint8Array>): ImportResult {
  const byName = new Map([...files].map(([path, data]) => [path.split("/").pop()!.toLowerCase(), data]));
  const sheet = (name: string, required: string[]) => {
    const data = byName.get(name.toLowerCase());
    return data ? parseCsv(new TextDecoder().decode(data), required) : null;
  };

  const profileRows = sheet("Profile.csv", ["First Name"]);
  const positions = sheet("Positions.csv", ["Company Name", "Title"]);
  const educationRows = sheet("Education.csv", ["School Name"]);
  const skillRows = sheet("Skills.csv", ["Name"]);
  const languageRows = sheet("Languages.csv", ["Name"]);
  const projectRows = sheet("Projects.csv", ["Title"]);
  const emails = sheet("Email Addresses.csv", ["Email Address"]);
  // Exportações mais novas trazem o resumo numa planilha separada.
  const summaryRows = sheet("Profile Summary.csv", ["Profile Summary"]);
  if (![profileRows, positions, educationRows, skillRows, languageRows, projectRows].some(Boolean)) {
    throw new Error("Este .zip não parece uma exportação do LinkedIn: não achei Profile.csv, Positions.csv nem as outras planilhas.");
  }

  const p = profileRows?.[0];
  const name = p ? [p["First Name"], p["Last Name"]].filter(Boolean).join(" ") : "";
  const sites = (p?.Websites ?? "").match(/https?:\/\/[^\s,\]]+/g) ?? [];
  const email = emails?.find((e) => /^yes$/i.test(e.Primary ?? ""))?.["Email Address"] ?? emails?.[0]?.["Email Address"];

  return {
    profile: compact({
      name,
      fullName: name,
      role: p?.Headline,
      summary: p?.Summary || summaryRows?.[0]?.["Profile Summary"],
      location: p?.["Geo Location"],
      email,
      githubUrl: sites.find((s) => /github\.com/i.test(s)),
      linkedinUrl: sites.find((s) => /linkedin\.com/i.test(s)),
    }),
    experiences: (positions ?? []).map((r) => ({
      role: r.Title,
      company: r["Company Name"],
      location: r.Location ?? "",
      period: period(r["Started On"], r["Finished On"]),
      current: !r["Finished On"],
      bullets: lines(r.Description),
    })),
    education: (educationRows ?? []).map((r) => ({
      // "Bacharelado" + "Ciência da Computação" (coluna Field Of Study) -> "Bacharelado em Ciência da Computação".
      course:
        r["Degree Name"] && r["Field Of Study"]
          ? `${r["Degree Name"]} em ${r["Field Of Study"]}`
          : r["Degree Name"] || r["Field Of Study"] || r["School Name"],
      school: r["School Name"],
      period: period(r["Start Date"], r["End Date"]),
      note: r.Notes || null,
    })),
    skills: (skillRows ?? []).filter((r) => r.Name).map((r) => ({ name: r.Name, group: DEFAULT_GROUP, level: null })),
    languages: (languageRows ?? []).filter((r) => r.Name).map((r) => {
      const hit = PROFICIENCY.find(([re]) => re.test(r.Proficiency ?? ""));
      return { name: r.Name, level: hit?.[1] ?? (r.Proficiency || "Básico"), proficiency: hit?.[2] ?? 1 };
    }),
    projects: (projectRows ?? []).filter((r) => r.Title).map((r) => ({
      title: r.Title,
      description: r.Description ?? "",
      stack: [],
      url: httpUrl(r.Url),
      metric: null,
    })),
  };
}
