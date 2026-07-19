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
          background: "#E8E4DC",
          color: "#102A43",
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
                border: "5px solid #55C2C7",
                borderRadius: "50%",
                background: "#102A43",
                color: "#FBFAF7",
                fontSize: "36px",
                fontWeight: 800,
              }}
            >
              1
            </div>
            <p style={{ color: "#0F6B78", fontSize: "12px", fontWeight: 800, letterSpacing: "0.16em" }}>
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
                background: "#F47A2A",
                color: "#102A43",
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
