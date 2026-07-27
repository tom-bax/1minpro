"use client";

import { useRouter } from "next/navigation";
import { Building2, LifeBuoy, LogOut } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { LEGAL_IDENTITY } from "@/lib/legal";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

interface UserMenuProps {
  displayName: string;
  email: string;
}

export function UserMenu({ displayName, email }: UserMenuProps) {
  const router = useRouter();
  const supabase = createClient();

  const initials = displayName
    .split(" ")
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? "")
    .join("");

  async function handleSignOut() {
    await supabase.auth.signOut();
    router.push("/login");
    router.refresh();
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger className="flex items-center gap-2 rounded-lg px-2 py-1 hover:bg-secondary transition-colors outline-none">
        <Avatar className="h-8 w-8">
          <AvatarFallback className="bg-primary/10 text-primary text-xs font-semibold">
            {initials || "?"}
          </AvatarFallback>
        </Avatar>
        <div className="hidden sm:block text-left">
          <p className="text-sm font-medium text-foreground leading-none">{displayName}</p>
          <p className="text-xs text-muted-foreground mt-0.5 leading-none">{email}</p>
        </div>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem onClick={() => router.push("/app/profil")}>
          <Building2 className="h-4 w-4" />
          Mon entreprise
        </DropdownMenuItem>
        {/* Support joignable aussi sur mobile : l'artisan est souvent sur chantier. */}
        <DropdownMenuItem
          onSelect={() => {
            window.location.href = `mailto:${LEGAL_IDENTITY.email}?subject=${encodeURIComponent("Aide 1minpro")}`;
          }}
        >
          <LifeBuoy className="h-4 w-4" />
          Besoin d’aide
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem variant="destructive" onClick={handleSignOut}>
          <LogOut className="h-4 w-4" />
          Déconnexion
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
