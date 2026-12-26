import { LibraryApp } from "@/components/library-app";
import { SetupPanel } from "@/components/setup-panel";
import { getDatabaseMode, listFinds } from "@/lib/db";
import type { Find } from "@/lib/finds";

export const dynamic = "force-dynamic";

export default async function Page() {
  const mode = getDatabaseMode();

  if (mode === "missing") {
    return (
      <SetupPanel message="This shelf is not connected to a Neon database yet." />
    );
  }

  let finds: Find[];
  try {
    finds = await listFinds();
  } catch (error) {
    console.error("Could not load finds", error);
    return (
      <SetupPanel message="The shelf could not reach its Neon database. Check DATABASE_URL and that the database is active." />
    );
  }

  return <LibraryApp initialFinds={finds} dbMode={mode} />;
}
