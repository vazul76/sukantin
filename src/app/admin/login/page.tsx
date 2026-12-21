import { redirect } from "next/navigation";
import { getServerSession } from "@/lib/auth";
import { LoginForm } from "./login-form";

export const metadata = {
  title: "Masuk Admin — SUKAntin",
};

export default async function AdminLoginPage() {
  const session = await getServerSession();
  if (session) redirect("/admin");
  return <LoginForm />;
}
