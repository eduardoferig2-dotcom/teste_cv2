import ContentTools from "@/components/admin/ContentTools";
import GettingStarted from "@/components/admin/GettingStarted";
import ProfileEditor from "@/components/admin/ProfileEditor";
import StorageCleanup from "@/components/admin/StorageCleanup";
import { db } from "@/lib/db";
import { isExampleContent } from "@/lib/example";

export default async function ProfilePage() {
  const profile = await db.profile.findUniqueOrThrow({ where: { id: 1 } });
  return (
    <>
      {isExampleContent(profile.name) && <GettingStarted />}
      <h1 className="text-xl font-semibold">Perfil</h1>
      <ProfileEditor row={profile} />
      <ContentTools />
      <StorageCleanup />
    </>
  );
}
