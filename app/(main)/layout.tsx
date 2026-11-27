import Nav from "@/components/Nav";

export const dynamic = "force-dynamic";

export default function MainLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="shell">
      {children}
      <Nav />
    </div>
  );
}
