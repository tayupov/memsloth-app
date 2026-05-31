import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { getWorkspaceMembership } from "@/lib/workspace";
import Sidebar from "@/components/Sidebar";
import MobileHeader from "@/components/MobileHeader";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const session = await auth();

  if (!session) {
    return <>{children}</>;
  }

  const membership = await getWorkspaceMembership(session.user.id);
  if (!membership) {
    redirect("/onboarding");
  }

  return (
    <div className="flex flex-col md:flex-row h-screen">
      <MobileHeader />
      <Sidebar />
      <div className="flex-1 min-h-0 overflow-y-auto flex flex-col">
        {children}
      </div>
    </div>
  );
}
