"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  FileText,
  ReceiptText,
  Users,
  Settings,
  LogOut,
  BookOpen,
  UserCircle,
  CreditCard,
  Rocket,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { createClient } from "@/lib/supabase/client";
import { useRouter } from "next/navigation";

const navItems = [
  { href: "/app", label: "Dashboard", icon: LayoutDashboard },
  { href: "/app/devis", label: "Devis", icon: FileText },
  { href: "/app/factures", label: "Factures", icon: ReceiptText },
  { href: "/app/clients", label: "Clients", icon: Users },
  { href: "/app/prestations", label: "Catalogue", icon: BookOpen },
  { href: "/app/profil", label: "Mon profil", icon: UserCircle },
  { href: "/app/abonnement", label: "Abonnement", icon: CreditCard },
  { href: "/app/parametres", label: "Paramètres", icon: Settings },
];

export function Sidebar({ showDemarrer = false }: { showDemarrer?: boolean }) {
  const pathname = usePathname();
  const router = useRouter();
  const supabase = createClient();

  async function handleSignOut() {
    await supabase.auth.signOut();
    router.push("/login");
    router.refresh();
  }

  return (
    <aside className="flex h-full w-56 flex-col border-r border-border bg-card">
      <div className="flex h-14 items-center border-b border-border px-4">
        <Link href="/app" className="text-lg font-extrabold text-primary">
          1minpro
        </Link>
      </div>

      <nav className="flex-1 space-y-1 p-3">
        {showDemarrer && (
          <Link
            href="/app/demarrer"
            className={cn(
              "flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-semibold transition-colors",
              pathname === "/app/demarrer"
                ? "bg-primary/10 text-primary"
                : "bg-primary/5 text-primary hover:bg-primary/10"
            )}
          >
            <Rocket className="h-4 w-4" />
            Démarrer
          </Link>
        )}
        {navItems.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            className={cn(
              "flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
              pathname === item.href
                ? "bg-primary/10 text-primary"
                : "text-muted-foreground hover:bg-card hover:text-foreground"
            )}
          >
            <item.icon className="h-4 w-4" />
            {item.label}
          </Link>
        ))}
      </nav>

      <div className="border-t border-border p-3">
        <button
          onClick={handleSignOut}
          className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-muted-foreground hover:bg-card hover:text-foreground transition-colors"
        >
          <LogOut className="h-4 w-4" />
          Déconnexion
        </button>
      </div>
    </aside>
  );
}
