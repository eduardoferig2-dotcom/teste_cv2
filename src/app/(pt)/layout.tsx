import { buildMetadata } from "@/app/metadata";
import RootShell from "@/app/RootShell";

// Layout raiz da versão em português (padrão), servida em /.
export const generateMetadata = () => buildMetadata("pt");

export default function PortugueseLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <RootShell lang="pt-BR">{children}</RootShell>;
}
