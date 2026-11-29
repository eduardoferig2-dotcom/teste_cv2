import { buildMetadata } from "@/app/metadata";
import RootShell from "@/app/RootShell";

// Layout raiz da versão em inglês, servida em /en.
export const generateMetadata = () => buildMetadata("en");

export default function EnglishLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <RootShell lang="en">{children}</RootShell>;
}
