"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Loader2, Sparkles, Settings } from "lucide-react";
import { createCheckoutSession, createPortalSession } from "../_actions/billing";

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
    window.location.href = res.url;
  }

  return (
    <button
      type="button"
      onClick={go}
      disabled={loading || disabled}
      className="inline-flex items-center justify-center gap-2 rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-700 disabled:opacity-50"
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
      className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-5 py-2.5 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-50"
    >
      {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Settings className="h-4 w-4" />}
      Gérer mon abonnement
    </button>
  );
}
