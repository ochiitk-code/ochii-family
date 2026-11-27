import { getMembers } from "@/lib/members";
import LoginForm from "./LoginForm";

export const dynamic = "force-dynamic";

export default async function LoginPage() {
  const members = await getMembers();
  return (
    <main className="login">
      <h1 className="title-xl">おちいファミリー</h1>
      <p className="muted">忘れない、楽しむ、つながる。</p>
      <LoginForm members={members} />
    </main>
  );
}
