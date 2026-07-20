"use client";

import * as Sentry from "@sentry/nextjs";
import { useEffect } from "react";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    Sentry.captureException(error);
  }, [error]);

  return (
    <html lang="fr">
      <body
        style={{
          margin: 0,
          background: "#F4F1EA",
          color: "#172B3D",
          fontFamily: "Inter, system-ui, sans-serif",
        }}
      >
        <main
          style={{
            display: "grid",
            minHeight: "100vh",
            placeItems: "center",
            padding: "24px",
          }}
        >
          <section style={{ maxWidth: "520px", textAlign: "center" }}>
            <div
              aria-hidden="true"
              style={{
                display: "grid",
                width: "72px",
                height: "72px",
                margin: "0 auto 24px",
                placeItems: "center",
                border: "5px solid #8EAFB0",
                borderRadius: "50%",
                background: "#172B3D",
                color: "#FFFEFB",
                fontSize: "36px",
                fontWeight: 800,
              }}
            >
              1
            </div>
            <p style={{ color: "#2F6668", fontSize: "12px", fontWeight: 800, letterSpacing: "0.16em" }}>
              LE CHRONO S’EST ARRÊTÉ
            </p>
            <h1 style={{ margin: "12px 0", fontSize: "clamp(32px, 7vw, 48px)", lineHeight: 1.05 }}>
              On remet 1minpro en route.
            </h1>
            <p style={{ margin: "0 auto 28px", color: "#5C6B78", fontSize: "17px", lineHeight: 1.6 }}>
              L’erreur a été enregistrée. Tu peux relancer cette page sans perdre le fil de ton travail.
            </p>
            <button
              type="button"
              onClick={() => reset()}
              style={{
                minHeight: "48px",
                border: 0,
                borderRadius: "12px",
                background: "#B9562F",
                color: "#172B3D",
                cursor: "pointer",
                fontSize: "16px",
                fontWeight: 800,
                padding: "12px 24px",
              }}
            >
              Réessayer
            </button>
          </section>
        </main>
      </body>
    </html>
  );
}
