import AppearancePanel from "@/components/admin/AppearancePanel";
import { getTheme } from "@/lib/db";

export default async function AppearancePage() {
  return (
    <>
      <h1 className="text-xl font-semibold">Aparência</h1>
      <AppearancePanel theme={await getTheme()} />
    </>
  );
}
