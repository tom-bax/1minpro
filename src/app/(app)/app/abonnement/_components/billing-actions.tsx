"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Loader2, Sparkles, Settings } from "lucide-react";
import { createCheckoutSession, createPortalSession } from "../_actions/billing";
import { trackConversion } from "@/lib/analytics";

export function UpgradeButton({ disabled }: { disabled?: boolean }) {
  const [loading, setLoading] = useState(false);

  async function go() {
    setLoading(true);
    const res = await createCheckoutSession();
    if (!res.success) {
      setLoading(false);
      toast.error(res.error);
      return;
    }
    trackConversion("checkout_started");
    window.location.href = res.url;
  }

  return (
    <button
      type="button"
      onClick={go}
      disabled={loading || disabled}
      className="inline-flex items-center justify-center gap-2 rounded-lg bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90 disabled:opacity-50"
    >
      {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
      Passer au plan Pro
    </button>
  );
}

export function ManageButton() {
  const [loading, setLoading] = useState(false);

  async function go() {
    setLoading(true);
    const res = await createPortalSession();
    if (!res.success) {
      setLoading(false);
      toast.error(res.error);
      return;
    }
    window.location.href = res.url;
  }

  return (
    <button
      type="button"
      onClick={go}
      disabled={loading}
      className="inline-flex items-center justify-center gap-2 rounded-lg border border-border bg-card px-5 py-2.5 text-sm font-semibold text-foreground transition-colors hover:bg-card disabled:opacity-50"
    >
      {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Settings className="h-4 w-4" />}
      Gérer mon abonnement
    </button>
  );
}
