import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { getWorkspaceMembership } from "@/lib/workspace";
import MobileNav from "./MobileNav";

export default async function MobileHeader() {
  const session = await auth();
  const email = session?.user?.email ?? "—";
  const name = session?.user?.name ?? null;
  const image = session?.user?.image ?? null;

  const membership = session?.user?.id
    ? await getWorkspaceMembership(session.user.id)
    : null;
  const workspaceName = membership?.workspace.name ?? null;
  const plan = membership?.workspace.plan ?? "FREE";
  const workspaceId = membership?.workspaceId ?? null;

  const memoryCount = workspaceId
    ? await db.memory.count({ where: { workspaceId } })
    : 0;

  return <MobileNav workspaceName={workspaceName} email={email} name={name} image={image} plan={plan} memoryCount={memoryCount} />;
}
