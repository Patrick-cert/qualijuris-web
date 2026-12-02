"use client";

import { useEffect, useMemo, useState } from "react";

type RevueItem = {
  id: string;
  Title?: string;
  QJ_Reference?: string;
  QJ_Exercice?: number | string;
  QJ_SujetRevue?: string;
  QJ_Rubrique?: string;
  QJ_Contenu?: string;
  QJ_DateRevue?: string;
  QJ_Filiale?: string;
  QJ_Responsable?: string;
  QJ_StatutRevue?: string;
  QJ_Lieu?: string;
  QJ_President?: string;
  QJ_Animateurs?: string;
  QJ_Duree?: string;
  QJ_EcheanceAction?: string;
  QJ_PrioriteAction?: string;
  QJ_StatutAction?: string;
  [key: string]: unknown;
};

const rubriqueOrder = [
  "Actions de la revue précédente",
  "Suivi de la revue de direction précédente",
  "Plan d'actions issu de la Revue de Direction",
  "Enjeux internes et externes",
  "Parties intéressées",
  "Aspects environnementaux",
  "Satisfaction clients",
  "Non-conformités et actions correctives",
  "Résultats des audits",
  "Évaluation des fournisseurs",
  "Ressources",
  "Risques et opportunités",
  "Performance des processus",
  "Opportunités d'amélioration",
];
const rubriqueLabels: Record<string, string> = {
  "Actions de la revue précédente":
    "Suivi de la revue de direction précédente",
};

function formatDate(value?: string) {
  if (!value) {
    return "";
  }

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return value;
  }

  return date.toLocaleDateString("fr-FR");
}

export default function RevueDirectionPage() {
  const [items, setItems] = useState<RevueItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [openSections, setOpenSections] = useState<Record<string, boolean>>({});
  const [showForm, setShowForm] = useState(false);
const [saving, setSaving] = useState(false);
const [formError, setFormError] = useState("");

const [form, setForm] = useState({
  sujetRevue: "",
  rubrique: "Plan d'actions issu de la Revue de Direction",
  contenu: "",
  dateRevue: "2026-01-08",
  echeanceAction: "",
  prioriteAction: "",
  statutAction: "",
});
function exportRevueCsv() {
  const headers = [
    "Référence",
    "Exercice",
    "Rubrique",
    "Sujet",
    "Contenu",
    "Date",
    "Échéance",
    "Priorité",
    "Statut",
  ];

  const rows = items.map((item) => [
    item.QJ_Reference || "",
    item.QJ_Exercice || "",
    item.QJ_Rubrique || "",
    item.QJ_SujetRevue || item.Title || "",
    item.QJ_Contenu || "",
    item.QJ_DateRevue || "",
    item.QJ_EcheanceAction || "",
    item.QJ_PrioriteAction || "",
    item.QJ_StatutAction || item.QJ_StatutRevue || "",
  ]);

  const csv = [headers, ...rows]
    .map((row) =>
      row
        .map((value) => `"${String(value).replace(/"/g, '""')}"`)
        .join(";"),
    )
    .join("\n");

  const blob = new Blob(["\ufeff" + csv], {
    type: "text/csv;charset=utf-8;",
  });

  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");

  link.href = url;
  link.download = "revue-direction-RD-2027-001.csv";
  link.click();

  URL.revokeObjectURL(url);
}
  async function createRubrique() {
  if (!form.sujetRevue.trim()) {
    setFormError("Le sujet est obligatoire.");
    return;
  }

  if (!form.rubrique.trim()) {
    setFormError("La rubrique est obligatoire.");
    return;
  }

  try {
    setSaving(true);
    setFormError("");

    const response = await fetch("/api/revue-direction", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(form),
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(
        data?.details ||
          data?.error ||
          "Impossible de créer la rubrique",
      );
    }

    await loadRevueDirection();

    setForm({
      sujetRevue: "",
      rubrique: "Plan d'actions issu de la Revue de Direction",
      contenu: "",
      dateRevue: "2026-01-08",
      echeanceAction: "",
      prioriteAction: "",
      statutAction: "",
    });

    setShowForm(false);
  } catch (createError) {
    setFormError(
      createError instanceof Error
        ? createError.message
        : "Erreur lors de la création",
    );
  } finally {
    setSaving(false);
  }
}

  async function loadRevueDirection() {
    try {
      setLoading(true);
      setError("");

      const response = await fetch("/api/revue-direction", {
        cache: "no-store",
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data?.error || "Impossible de charger la Revue de Direction",
        );
      }

      setItems(Array.isArray(data) ? data : []);
    } catch (loadError) {
      setError(
        loadError instanceof Error
          ? loadError.message
          : "Erreur inconnue",
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadRevueDirection();
  }, []);

  const revue = items[0];

  const groupedItems = useMemo(() => {
    const groups = new Map<string, RevueItem[]>();

    for (const item of items) {
      const rubrique = String(item.QJ_Rubrique || "Autres");

      if (!groups.has(rubrique)) {
        groups.set(rubrique, []);
      }

      groups.get(rubrique)?.push(item);
    }

    return Array.from(groups.entries()).sort(([rubriqueA], [rubriqueB]) => {
      const indexA = rubriqueOrder.indexOf(rubriqueA);
      const indexB = rubriqueOrder.indexOf(rubriqueB);

      if (indexA === -1 && indexB === -1) {
        return rubriqueA.localeCompare(rubriqueB);
      }

      if (indexA === -1) {
        return 1;
      }

      if (indexB === -1) {
        return -1;
      }

      return indexA - indexB;
    });
  }, [items]);

  if (loading) {
    return (
      <main style={styles.page}>
        <div style={styles.loading}>Chargement de la Revue de Direction...</div>
      </main>
    );
  }

  if (error) {
    return (
      <main style={styles.page}>
        <div style={styles.error}>{error}</div>
        <button type="button" onClick={loadRevueDirection} style={styles.button}>
          Réessayer
        </button>
      </main>
    );
  }

  return (
    <main style={styles.page}>
      <div style={styles.topBar}>
        <div>
          <div style={styles.eyebrow}>QUALIJURIS SMQE</div>
          <h1 style={styles.title}>Revue de Direction</h1>
          <p style={styles.subtitle}>
            Synthèse et suivi des décisions du système de management intégré
          </p>
        </div>

        <div style={{ display: "flex", gap: "10px" }}>
  <button
    type="button"
    onClick={() => {
  setFormError("");
  setShowForm(true);
}}
    style={styles.button}
  >
    + Nouvelle rubrique
  </button>

  <button
    type="button"
    onClick={loadRevueDirection}
    style={styles.button}
  >
    Actualiser
  </button>
  <button
  type="button"
  onClick={() => window.print()}
  style={styles.button}
>
  Imprimer
</button>
<button
  type="button"
  onClick={exportRevueCsv}
  style={styles.button}
>
  Exporter
</button>
</div>
      </div>

      <section style={styles.htmlHero}>
  <div style={styles.htmlLogo}>
    QUALIJURIS
    <span style={styles.htmlLogoSub}>SMQE Éditable</span>
  </div>

  <div style={styles.htmlTitle}>
    Revue de Direction - Système de Management Intégré
  </div>

  <div style={styles.htmlSubtitle}>
    QUALIJURIS - Commissaires de Justice Associés
  </div>

  <div style={styles.htmlTags}>
    <span style={styles.htmlTag}>ISO 9001:2015 - Qualité</span>
    <span style={styles.htmlTag}>ISO 14001:2015 - Environnement</span>
    <span style={styles.htmlTag}>Clause 9.3</span>
  </div>

  <div style={styles.htmlMetaGrid}>
    <div>
      <span style={styles.htmlMetaLabel}>Référence</span>
      <strong>
        {String(revue?.QJ_Reference || "RD-2027-001")}
      </strong>
    </div>

    <div>
      <span style={styles.htmlMetaLabel}>Date</span>
      <strong>
        {formatDate(String(revue?.QJ_DateRevue || ""))}
      </strong>
    </div>

    <div>
      <span style={styles.htmlMetaLabel}>Lieu</span>
      <strong>
        {String(revue?.QJ_Lieu || "Non renseigné")}
      </strong>
    </div>

    <div>
      <span style={styles.htmlMetaLabel}>Présidée par</span>
      <strong>
        {String(revue?.QJ_President || "Non renseigné")}
      </strong>
    </div>

    <div>
      <span style={styles.htmlMetaLabel}>Animée par</span>
      <strong>
        {String(revue?.QJ_Animateurs || "Non renseigné")}
      </strong>
    </div>

    <div>
      <span style={styles.htmlMetaLabel}>Durée</span>
      <strong>
        {String(revue?.QJ_Duree || "Non renseignée")}
      </strong>
    </div>
  </div>
</section>
<nav style={styles.sectionNav}>
  {groupedItems.map(([rubrique], index) => (
    <a
      key={rubrique}
      href={`#rubrique-${index}`}
      style={styles.sectionNavLink}
    >
      {index + 1}. {rubriqueLabels[rubrique] ?? rubrique}
    </a>
  ))}
</nav>
      {showForm ? (
  <section
    style={{
      marginBottom: "24px",
      padding: "24px",
      background: "#ffffff",
      border: "1px solid #dce5ed",
      borderRadius: "14px",
    }}
  >
    <h2 style={{ marginTop: 0, color: "#123b5d" }}>
      Nouvelle rubrique
    </h2>

    {formError ? (
      <div
        style={{
          marginBottom: "16px",
          padding: "12px",
          borderRadius: "8px",
          background: "#fff0f0",
          color: "#b42318",
          whiteSpace: "pre-wrap",
        }}
      >
        {formError}
      </div>
    ) : null}

    <div style={{ display: "grid", gap: "14px" }}>
      <label>
        Sujet ou action
        <input
          value={form.sujetRevue}
          onChange={(event) =>
            setForm({
              ...form,
              sujetRevue: event.target.value,
            })
          }
          style={styles.formInput}
        />
      </label>

      <label>
        Rubrique
        <select
          value={form.rubrique}
          onChange={(event) =>
            setForm({
              ...form,
              rubrique: event.target.value,
            })
          }
          style={styles.formInput}
        >
          <option value="Suivi de la revue de direction précédente">
            Suivi de la revue de direction précédente
          </option>
          <option value="Plan d'actions issu de la Revue de Direction">
            Plan d'actions issu de la Revue de Direction
          </option>
          <option value="Enjeux internes et externes">
            Enjeux internes et externes
          </option>
          <option value="Risques et opportunités">
            Risques et opportunités
          </option>
          <option value="Objectifs et décisions">
            Objectifs et décisions
          </option>
          <option value="Conclusions et signatures">
            Conclusions et signatures
          </option>
        </select>
      </label>

      <label>
        Contenu
        <textarea
          value={form.contenu}
          onChange={(event) =>
            setForm({
              ...form,
              contenu: event.target.value,
            })
          }
          rows={5}
          style={styles.formInput}
        />
      </label>

      <label>
        Échéance de l’action
        <input
          type="date"
          value={form.echeanceAction}
          onChange={(event) =>
            setForm({
              ...form,
              echeanceAction: event.target.value,
            })
          }
          style={styles.formInput}
        />
      </label>

      <label>
        Priorité
        <select
          value={form.prioriteAction}
          onChange={(event) =>
            setForm({
              ...form,
              prioriteAction: event.target.value,
            })
          }
          style={styles.formInput}
        >
          <option value="">Aucune</option>
          <option value="Critique">Critique</option>
          <option value="Élevée">Élevée</option>
          <option value="Modérée">Modérée</option>
          <option value="Faible">Faible</option>
        </select>
      </label>

      <label>
        Statut
        <select
          value={form.statutAction}
          onChange={(event) =>
            setForm({
              ...form,
              statutAction: event.target.value,
            })
          }
          style={styles.formInput}
        >
          <option value="">Aucun</option>
          <option value="À lancer">À lancer</option>
          <option value="En cours">En cours</option>
          <option value="Terminée">Terminée</option>
          <option value="En retard">En retard</option>
          <option value="Annulée">Annulée</option>
        </select>
      </label>
    </div>

    <div style={{ display: "flex", gap: "10px", marginTop: "18px" }}>
      <button
        type="button"
        onClick={createRubrique}
        disabled={saving}
        style={styles.button}
      >
        {saving ? "Enregistrement..." : "Enregistrer"}
      </button>

      <button
        type="button"
        onClick={() => setShowForm(false)}
        style={styles.cancelButton}
      >
        Annuler
      </button>
    </div>
  </section>
) : null}

      {items.length === 0 ? (
        <section style={styles.emptyCard}>
          Aucune donnée n’est encore enregistrée dans la liste
          QJ_RevueDirection.
        </section>
      ) : (
        <div style={styles.sections}>
          {groupedItems.map(([rubrique, rubriqueItems], index) => (
            <section
              key={rubrique}
              id={`rubrique-${index}`}
              style={styles.sectionCard}
            >
              <div
                style={{
                  ...styles.sectionHeader,
                  cursor: "pointer",
                }}
                onClick={() =>
                  setOpenSections((current) => ({
                    ...current,
                    [rubrique]: current[rubrique] === false,
                  }))
                }
              >
                <div>
                  <span style={styles.sectionNumber}>
                    {index + 1}
                  </span>

                  <h2 style={styles.sectionTitle}>
                    {rubriqueLabels[rubrique] ?? rubrique}
                  </h2>
                </div>

                <span style={styles.count}>
                  {rubriqueItems.length} élément
                  {rubriqueItems.length > 1 ? "s" : ""}
                </span>
              </div>

              {openSections[rubrique] !== false ? (
                <div style={styles.items}>
                  {rubriqueItems.map((item) => (
                    <article
                      key={item.id}
                      style={styles.itemCard}
                    >
                      <div style={styles.itemTop}>
                        <h3 style={styles.itemTitle}>
                          {String(
                            item.QJ_SujetRevue ||
                              item.Title ||
                              "Élément sans titre",
                          )}
                        </h3>

                        {item.QJ_StatutAction ||
                        item.QJ_StatutRevue ? (
                          <span style={styles.itemStatus}>
                            {String(
                              item.QJ_StatutAction ||
                                item.QJ_StatutRevue,
                            )}
                          </span>
                        ) : null}
                      </div>

                      {item.QJ_Contenu ? (
                        <p style={styles.content}>
                          {String(item.QJ_Contenu)}
                        </p>
                      ) : null}

                      <div style={styles.itemMeta}>
                        {item.QJ_Responsable ? (
                          <span>
                            <strong>Responsable :</strong>{" "}
                            {String(item.QJ_Responsable)}
                          </span>
                        ) : null}

                        {item.QJ_EcheanceAction ||
                        item.QJ_DateRevue ? (
                          <span>
                            <strong>
                              {item.QJ_EcheanceAction
                                ? "Échéance :"
                                : "Date :"}
                            </strong>{" "}
                            {formatDate(
                              String(
                                item.QJ_EcheanceAction ||
                                  item.QJ_DateRevue,
                              ),
                            )}
                          </span>
                        ) : null}

                        {item.QJ_PrioriteAction ? (
                          <span>
                            <strong>Priorité :</strong>{" "}
                            {String(item.QJ_PrioriteAction)}
                          </span>
                        ) : null}
                      </div>
                    </article>
                  ))}
                </div>
              ) : null}
            </section>
          ))}
        </div>
      )}
    </main>
  );
}

const styles: Record<string, React.CSSProperties> = {
  page: {
    minHeight: "100vh",
    padding: "32px",
    background: "#f5f7fb",
    color: "#183b56",
  },
  topBar: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: "24px",
    marginBottom: "24px",
  },
  eyebrow: {
    color: "#158f83",
    fontSize: "12px",
    fontWeight: 800,
    letterSpacing: "0.12em",
    textTransform: "uppercase",
  },
  title: {
    margin: "6px 0",
    fontSize: "32px",
    color: "#123b5d",
  },
  subtitle: {
    margin: 0,
    color: "#64748b",
    fontSize: "15px",
  },
  button: {
    border: "none",
    borderRadius: "8px",
    padding: "10px 16px",
    background: "#123b5d",
    color: "#ffffff",
    cursor: "pointer",
    fontWeight: 700,
  },
  headerCard: {
    padding: "24px",
    background: "#ffffff",
    border: "1px solid #dce5ed",
    borderRadius: "14px",
    boxShadow: "0 8px 24px rgba(18, 59, 93, 0.06)",
    marginBottom: "24px",
  },
  headerTitleRow: {
    display: "flex",
    justifyContent: "space-between",
    gap: "20px",
    alignItems: "flex-start",
    marginBottom: "24px",
  },
  reference: {
    color: "#158f83",
    fontSize: "13px",
    fontWeight: 800,
  },
  headerTitle: {
    margin: "8px 0 0",
    fontSize: "24px",
    color: "#123b5d",
  },
  status: {
    padding: "7px 12px",
    borderRadius: "999px",
    background: "#d9f5ed",
    color: "#087f5b",
    fontSize: "12px",
    fontWeight: 800,
    whiteSpace: "nowrap",
  },
  metadataGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
    gap: "18px",
  },
  label: {
    display: "block",
    marginBottom: "5px",
    color: "#8492a6",
    fontSize: "12px",
    fontWeight: 700,
  },
  value: {
    display: "block",
    color: "#30475e",
    fontSize: "14px",
  },
  sections: {
    display: "flex",
    flexDirection: "column",
    gap: "20px",
  },
  sectionCard: {
    background: "#ffffff",
    border: "1px solid #dce5ed",
    borderRadius: "14px",
    overflow: "hidden",
  },
  sectionHeader: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    gap: "16px",
    padding: "16px 20px",
    background: "#eef9f5",
    borderBottom: "1px solid #dce5ed",
  },
  sectionNumber: {
    display: "inline-flex",
    justifyContent: "center",
    alignItems: "center",
    width: "26px",
    height: "26px",
    marginRight: "10px",
    borderRadius: "50%",
    background: "#158f83",
    color: "#ffffff",
    fontSize: "12px",
    fontWeight: 800,
  },
  sectionTitle: {
    display: "inline",
    margin: 0,
    color: "#145c58",
    fontSize: "18px",
  },
  count: {
    color: "#64748b",
    fontSize: "12px",
    fontWeight: 700,
  },
  items: {
    display: "flex",
    flexDirection: "column",
  },
  itemCard: {
    padding: "18px 20px",
    borderBottom: "1px solid #edf1f5",
  },
  itemTop: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: "16px",
  },
  itemTitle: {
    margin: 0,
    color: "#23415c",
    fontSize: "15px",
  },
  itemStatus: {
    padding: "5px 9px",
    borderRadius: "999px",
    background: "#e8f0ff",
    color: "#2563a8",
    fontSize: "11px",
    fontWeight: 800,
    whiteSpace: "nowrap",
  },
  content: {
    margin: "10px 0 0",
    color: "#52677b",
    fontSize: "14px",
    lineHeight: 1.6,
  },
  itemMeta: {
    display: "flex",
    flexWrap: "wrap",
    gap: "18px",
    marginTop: "12px",
    color: "#718096",
    fontSize: "12px",
  },
  emptyCard: {
    padding: "32px",
    background: "#ffffff",
    border: "1px solid #dce5ed",
    borderRadius: "14px",
    color: "#64748b",
  },
  loading: {
    padding: "48px",
    textAlign: "center",
    color: "#64748b",
  },
  error: {
    padding: "20px",
    marginBottom: "16px",
    borderRadius: "10px",
    background: "#fff0f0",
    color: "#b42318",
    fontWeight: 700,
  },
  htmlHero: {
    marginBottom: "18px",
    padding: "22px",
    borderRadius: "14px",
    background: "linear-gradient(135deg, #123b5d, #2563a8)",
    color: "#ffffff",
  },
  htmlLogo: {
    fontSize: "22px",
    fontWeight: 900,
    letterSpacing: "-0.5px",
  },
  htmlLogoSub: {
    marginLeft: "8px",
    color: "#bfdbfe",
    fontSize: "12px",
    fontWeight: 400,
  },
  htmlTitle: {
    marginTop: "14px",
    fontSize: "21px",
    fontWeight: 800,
  },
  htmlSubtitle: {
    marginTop: "4px",
    color: "#a7f3d0",
    fontSize: "13px",
  },
  htmlTags: {
    display: "flex",
    flexWrap: "wrap",
    gap: "6px",
    marginTop: "14px",
  },
  htmlTag: {
    padding: "4px 9px",
    border: "1px solid rgba(255,255,255,0.25)",
    borderRadius: "999px",
    color: "#d1fae5",
    fontSize: "11px",
  },
  htmlMetaGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
    gap: "16px",
    marginTop: "20px",
  },
  htmlMetaLabel: {
    display: "block",
    marginBottom: "4px",
    color: "#bfdbfe",
    fontSize: "11px",
  },
  sectionNav: {
    display: "flex",
    flexWrap: "wrap",
    gap: "8px",
    marginBottom: "20px",
    padding: "12px",
    background: "#ffffff",
    border: "1px solid #dce5ed",
    borderRadius: "10px",
  },
  sectionNavLink: {
    padding: "7px 10px",
    borderRadius: "7px",
    background: "#e8f0ff",
    color: "#2563a8",
    fontSize: "12px",
    fontWeight: 700,
    textDecoration: "none",
  },
};