"use client";

import Link from "next/link";

const filiales = [
  { label: "QJ 58 – Nevers", slug: "qj-58-nevers" },
  { label: "QJ 89 – Auxerre", slug: "qj-89-auxerre" },
  { label: "QJ 31 – Toulouse", slug: "qj-31-toulouse" },
  {
    label: "QJ 06 – Aix-en-Provence",
    slug: "qj-06-aix-en-provence",
  },
];

export default function FormationRhIndexPage() {
  return (
    <main
      style={{
        minHeight: "100vh",
        padding: 32,
        background: "#f5f7fb",
        color: "#172033",
      }}
    >
      <div style={{ marginBottom: 28 }}>
        <div style={{ color: "#596579", fontSize: 13 }}>
          QUALIJURIS SMQE
        </div>
        <h1 style={{ margin: "6px 0", color: "#123b66" }}>
          Formation & RH
        </h1>
        <p style={{ color: "#596579" }}>
          Sélectionnez une filiale pour consulter ses collaborateurs.
        </p>
      </div>

      <div
        style={{
          display: "grid",
          gridTemplateColumns:
            "repeat(auto-fit, minmax(240px, 1fr))",
          gap: 16,
        }}
      >
        {filiales.map((filiale) => (
          <Link
            key={filiale.slug}
            href={`/formation-rh/${filiale.slug}`}
            style={{
              display: "block",
              padding: 24,
              borderRadius: 12,
              background: "#ffffff",
              color: "#123b66",
              textDecoration: "none",
              fontWeight: 700,
              boxShadow:
                "0 4px 16px rgba(15, 23, 42, 0.08)",
            }}
          >
            {filiale.label}
          </Link>
        ))}
      </div>

      <Link
        href="/"
        style={{
          display: "inline-block",
          marginTop: 28,
          color: "#1d4ed8",
          textDecoration: "none",
          fontWeight: 600,
        }}
      >
        Retour à l’accueil
      </Link>
    </main>
  );
}