import {
  BookOpen,
  CreditCard,
  FileText,
  LayoutDashboard,
  ReceiptText,
  UserCircle,
  type LucideIcon,
} from "lucide-react";

export interface AppNavItem {
  href: string;
  label: string;
  mobileLabel: string;
  icon: LucideIcon;
}

export const APP_NAV_ITEMS: AppNavItem[] = [
  { href: "/app", label: "Vue d’ensemble", mobileLabel: "Aperçu", icon: LayoutDashboard },
  { href: "/app/devis", label: "Devis", mobileLabel: "Devis", icon: FileText },
  { href: "/app/factures", label: "Factures", mobileLabel: "Factures", icon: ReceiptText },
  { href: "/app/prestations", label: "Catalogue", mobileLabel: "Tarifs", icon: BookOpen },
  { href: "/app/profil", label: "Mon entreprise", mobileLabel: "Profil", icon: UserCircle },
  { href: "/app/abonnement", label: "Abonnement", mobileLabel: "Offre", icon: CreditCard },
];

export const MOBILE_NAV_ITEMS = APP_NAV_ITEMS.filter((item) =>
  ["/app", "/app/devis", "/app/factures", "/app/prestations", "/app/profil"].includes(
    item.href
  )
);

export const CREATE_QUOTE_ACTION = {
  href: "/app/devis/nouveau",
  label: "Nouveau devis",
} as const;

export function isAppNavItemActive(pathname: string, href: string): boolean {
  return href === "/app" ? pathname === href : pathname === href || pathname.startsWith(`${href}/`);
}
