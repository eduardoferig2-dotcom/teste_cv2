import ImportPanel from "@/components/admin/ImportPanel";
import { hasImportBackup } from "@/lib/db";

export default async function ImportPage() {
  return (
    <>
      <h1 className="text-xl font-semibold">Importar</h1>
      <ImportPanel canUndo={await hasImportBackup()} />
    </>
  );
}
