import { redirect } from "next/navigation";
import { getServerSession } from "@/lib/auth";
import { AdminShell } from "@/components/admin-shell";

export default async function AdminPanelLayout({ children }: { children: React.ReactNode }) {
  const session = await getServerSession();
  if (!session) redirect("/admin/login");
  return <AdminShell email={session.email}>{children}</AdminShell>;
}
