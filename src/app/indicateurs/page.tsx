"use client";

import { useEffect, useMemo, useState } from "react";

type Indicateur = {
  id: string;
  Title?: string;
  QJ_Filiale?: string;
  QJ_Processus?: string;
  QJ_Valeur?: number | string;
  QJ_Unite?: string;
  QJ_Objectif?: number | string;
  QJ_DateMesure?: string;
  QJ_Tendance?: string;
  QJ_Commentaire?: string;
};

function stripHtml(value?: string) {
  if (!value) {
    return "";
  }

  return value.replace(/<[^>]*>/g, "").trim();
}

function formatDate(value?: string) {
  if (!value) {
    return "";
  }

  return new Date(value).toLocaleDateString("fr-FR");
}

function formatValue(value?: number | string, unit?: string) {
  if (value === undefined || value === null || value === "") {
    return "";
  }

  return `${value}${unit || ""}`;
}

const fieldStyle: React.CSSProperties = {
  display: "flex",
  flexDirection: "column",
  gap: "6px",
};

const inputStyle: React.CSSProperties = {
  width: "100%",
  boxSizing: "border-box",
  padding: "10px 12px",
  border: "1px solid #d8e2eb",
  borderRadius: "8px",
};
export default function IndicateursPage() {
  const [indicateurs, setIndicateurs] = useState<Indicateur[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [indicatorToEdit, setIndicatorToEdit] =
  useState<Indicateur | null>(null);
  const [
  indicatorFormOpen,
  setIndicatorFormOpen,
] = useState(false);
  const [filialeFilter, setFilialeFilter] = useState("");
const [tendanceFilter, setTendanceFilter] = useState("");
const [processusFilter, setProcessusFilter] =
  useState("");
  const [
  processusDisponibles,
  setProcessusDisponibles,
] = useState<string[]>([]);
const [
  filialesDisponibles,
  setFilialesDisponibles,
] = useState<string[]>([]);
  useEffect(() => {
    async function loadIndicateurs() {
      try {
        const response = await fetch("/api/indicateurs");

        if (!response.ok) {
          throw new Error("Impossible de charger les indicateurs");
        }

        const data = await response.json();
        setIndicateurs(data);
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : "Erreur lors du chargement des indicateurs",
        );
      } finally {
        setLoading(false);
      }
    }

    loadIndicateurs();
  }, []);
  useEffect(() => {
    async function loadProcessusDisponibles() {
      try {
       const response = await fetch(
  "/api/indicateurs?options=processus",
);

        if (!response.ok) {
          return;
        }

        const data = await response.json();

        const titres = Array.from(
  new Set(
    (Array.isArray(data) ? data : [])
      .map((item) =>
        String(item ?? "").trim(),
      )
      .filter(Boolean),
  ),
).sort();
        setProcessusDisponibles(titres);
      } catch {
        setProcessusDisponibles([]);
      }
    }

    loadProcessusDisponibles();
  }, []);
  useEffect(() => {
    async function loadFilialesDisponibles() {
      try {
        const response = await fetch(
          "/api/indicateurs?options=filiales",
        );

        if (!response.ok) {
          return;
        }

        const data = await response.json();

        setFilialesDisponibles(
          Array.isArray(data) ? data : [],
        );
      } catch {
        setFilialesDisponibles([]);
      }
    }

    loadFilialesDisponibles();
  }, []);

  const filiales = filialesDisponibles;

const tendances = useMemo(
  () =>
    Array.from(
      new Set(
        indicateurs
          .map((indicateur) => indicateur.QJ_Tendance)
          .filter(Boolean),
      ),
    ).sort(),
  [indicateurs],
);
const processusOptions = processusDisponibles;

const visibleIndicateurs = useMemo(
  () =>
    indicateurs.filter(
      (indicateur) =>
        (!filialeFilter ||
          indicateur.QJ_Filiale === filialeFilter) &&
        (!tendanceFilter ||
          indicateur.QJ_Tendance === tendanceFilter) &&
        (!processusFilter ||
          indicateur.QJ_Processus === processusFilter),
    ),
  [
    indicateurs,
    filialeFilter,
    tendanceFilter,
    processusFilter,
  ],
);
const indicateursConformes =
    visibleIndicateurs.filter((indicateur) => {
      const valeur = Number(
        indicateur.QJ_Valeur ?? 0,
      );
      const objectif = Number(
        indicateur.QJ_Objectif ?? 0,
      );

      return valeur >= objectif;
    }).length;

  const indicateursEnBaisse =
    visibleIndicateurs.filter((indicateur) =>
      String(
        indicateur.QJ_Tendance ?? "",
      )
        .toLowerCase()
        .includes("baisse"),
    ).length;

  const tauxMoyenObjectif =
    visibleIndicateurs.length > 0
      ? Math.round(
          visibleIndicateurs.reduce(
            (total, indicateur) => {
              const valeur = Number(
                indicateur.QJ_Valeur ?? 0,
              );
              const objectif = Number(
                indicateur.QJ_Objectif ?? 0,
              );

              if (objectif <= 0) {
                return total;
              }

              return total + (valeur / objectif) * 100;
            },
            0,
          ) / visibleIndicateurs.length,
        )
      : 0;
  return (
    <main
      style={{
        minHeight: "100vh",
        padding: "32px",
        background: "#f5f7fb",
        color: "#172033",
      }}
    >
      <h1 style={{ marginBottom: "8px" }}>
        Indicateurs QSE
      </h1>

      <p style={{ marginBottom: "24px", color: "#596579" }}>
        Indicateurs enregistrés dans la liste SharePoint QJ_Indicateurs.
      </p>
      <div
        style={{
          display: "flex",
          justifyContent: "flex-end",
          marginBottom: "16px",
        }}
      >
        <button
          type="button"
          onClick={() => {
            setIndicatorToEdit(null);
            setIndicatorFormOpen(true);
          }}
          style={{
            padding: "10px 16px",
            border: "none",
            borderRadius: "8px",
            background: "#1d4ed8",
            color: "#ffffff",
            cursor: "pointer",
            fontWeight: 600,
          }}
        >
          + Créer un indicateur
        </button>
      </div>
      {!loading &&
        !error &&
        indicateurs.length > 0 && (
          <div
            style={{
              display: "grid",
              gridTemplateColumns:
                "repeat(4, minmax(180px, 1fr))",
              gap: "16px",
              marginBottom: "20px",
            }}
          >
            <div
              style={{
                padding: "18px",
                background: "#ffffff",
                borderRadius: "12px",
                boxShadow:
                  "0 4px 16px rgba(15, 23, 42, 0.08)",
              }}
            >
              <div style={{ color: "#596579" }}>
                Indicateurs visibles
              </div>
              <strong
                style={{
                  display: "block",
                  marginTop: "8px",
                  fontSize: "28px",
                  color: "#123b66",
                }}
              >
                {visibleIndicateurs.length}
              </strong>
              <small style={{ color: "#596579" }}>
                Selon les filtres actifs
              </small>
            </div>

            <div
              style={{
                padding: "18px",
                background: "#ffffff",
                borderRadius: "12px",
                boxShadow:
                  "0 4px 16px rgba(15, 23, 42, 0.08)",
              }}
            >
              <div style={{ color: "#596579" }}>
                Conformes
              </div>
              <strong
                style={{
                  display: "block",
                  marginTop: "8px",
                  fontSize: "28px",
                  color: "#188754",
                }}
              >
                {indicateursConformes}
              </strong>
              <small style={{ color: "#596579" }}>
                Valeur supérieure ou égale à l’objectif
              </small>
            </div>

            <div
              style={{
                padding: "18px",
                background: "#ffffff",
                borderRadius: "12px",
                boxShadow:
                  "0 4px 16px rgba(15, 23, 42, 0.08)",
              }}
            >
              <div style={{ color: "#596579" }}>
                En baisse
              </div>
              <strong
                style={{
                  display: "block",
                  marginTop: "8px",
                  fontSize: "28px",
                  color: "#c0392b",
                }}
              >
                {indicateursEnBaisse}
              </strong>
              <small style={{ color: "#596579" }}>
                Selon la tendance enregistrée
              </small>
            </div>

            <div
              style={{
                padding: "18px",
                background: "#ffffff",
                borderRadius: "12px",
                boxShadow:
                  "0 4px 16px rgba(15, 23, 42, 0.08)",
              }}
            >
              <div style={{ color: "#596579" }}>
                Atteinte moyenne
              </div>
              <strong
                style={{
                  display: "block",
                  marginTop: "8px",
                  fontSize: "28px",
                  color: "#1d4ed8",
                }}
              >
                {tauxMoyenObjectif} %
              </strong>
              <small style={{ color: "#596579" }}>
                Valeur moyenne par rapport aux objectifs
              </small>
            </div>
          </div>
        )}

{!loading && !error && indicateurs.length > 0 && (
  <div
    style={{
      display: "flex",
      gap: "12px",
      flexWrap: "wrap",
      marginBottom: "20px",
      padding: "16px",
      background: "#ffffff",
      borderRadius: "12px",
      boxShadow: "0 4px 16px rgba(15, 23, 42, 0.08)",
    }}
  >
    <select
      value={filialeFilter}
      onChange={(event) => setFilialeFilter(event.target.value)}
      style={{
        padding: "10px 12px",
        border: "1px solid #d8e2eb",
        borderRadius: "8px",
        minWidth: "220px",
      }}
    >
      <option value="">Toutes les filiales</option>

      {filiales.map((filiale) => (
        <option key={filiale} value={filiale}>
          {filiale}
        </option>
      ))}
    </select>

    <select
      value={tendanceFilter}
      onChange={(event) => setTendanceFilter(event.target.value)}
      style={{
        padding: "10px 12px",
        border: "1px solid #d8e2eb",
        borderRadius: "8px",
        minWidth: "220px",
      }}
    >
      <option value="">Toutes les tendances</option>

      {tendances.map((tendance) => (
        <option key={tendance} value={tendance}>
          {tendance}
        </option>
      ))}
    </select>
    <select
      value={processusFilter}
      onChange={(event) =>
        setProcessusFilter(event.target.value)
      }
      style={{
        padding: "10px 12px",
        border: "1px solid #d8e2eb",
        borderRadius: "8px",
        minWidth: "220px",
      }}
    >
      <option value="">Tous les processus</option>

      {processusOptions.map((processus) => (
        <option key={processus} value={processus}>
          {processus}
        </option>
      ))}
    </select>

    <button
      type="button"
      onClick={() => {
        setFilialeFilter("");
        setTendanceFilter("");
      }}
      style={{
        padding: "10px 14px",
        border: "none",
        borderRadius: "8px",
        background: "#e8edf5",
        color: "#172033",
        cursor: "pointer",
        fontWeight: 600,
      }}
    >
      Réinitialiser
    </button>
  </div>
)}
{indicatorFormOpen &&
  !loading &&
  !error &&
  indicateurs.length > 0 && (
  <form
    key={indicatorToEdit?.id ?? "new"}
    onSubmit={async (event) => {
      event.preventDefault();

      const formData = new FormData(event.currentTarget);
      const payload = Object.fromEntries(formData.entries());
const isEditing = Boolean(indicatorToEdit);

const response = await fetch("/api/indicateurs", {
  method: isEditing ? "PATCH" : "POST",
  headers: {
    "Content-Type": "application/json",
  },
  body: JSON.stringify({
    ...payload,
    ...(isEditing
      ? { id: indicatorToEdit?.id }
      : {}),
  }),
});

      const data = await response.json();

      if (!response.ok) {
        window.alert(
          data.error || "Erreur lors de la création de l’indicateur",
        );
        return;
      }

      window.alert(
  isEditing
    ? "Indicateur modifié avec succès."
    : "Indicateur créé avec succès.",
);
      window.location.reload();
    }}
    style={{
      display: "grid",
      gridTemplateColumns: "repeat(4, minmax(180px, 1fr))",
      gap: "14px",
      marginBottom: "20px",
      padding: "20px",
      background: "#ffffff",
      borderRadius: "12px",
      boxShadow: "0 4px 16px rgba(15, 23, 42, 0.08)",
    }}
  >
    <label style={fieldStyle}>
      <span>Nom de l’indicateur</span>
      <input
        name="title"
        defaultValue={indicatorToEdit?.Title ?? ""}
        required
        placeholder="Ex. Satisfaction client"
        style={inputStyle}
      />
    </label>

    <label style={fieldStyle}>
      <span>Filiale</span>
      <select
        name="filiale"
        defaultValue={indicatorToEdit?.QJ_Filiale ?? ""}
        required
        style={inputStyle}
      >
        <option value="">Sélectionner...</option>
        {filiales.map((filiale) => (
          <option key={filiale} value={filiale}>
            {filiale}
          </option>
        ))}
      </select>
    </label>
    <label style={fieldStyle}>
      <span>Processus</span>
      <select
        name="processus"
        defaultValue={
          indicatorToEdit?.QJ_Processus ?? ""
        }
        style={inputStyle}
      >
        <option value="">
          Sélectionner...
        </option>

        {processusOptions.map((processus) => (
          <option
            key={processus}
            value={processus}
          >
            {processus}
          </option>
        ))}
      </select>
    </label>

    <label style={fieldStyle}>
      <span>Valeur</span>
      <input
        type="number"
        name="valeur"
        defaultValue={indicatorToEdit?.QJ_Valeur ?? ""}
        required
        step="any"
        placeholder="Ex. 85"
        style={inputStyle}
      />
    </label>

    <label style={fieldStyle}>
      <span>Unité</span>
      <input
  name="unite"
  defaultValue={indicatorToEdit?.QJ_Unite ?? "%"}
  required
  style={inputStyle}
/>
    </label>

    <label style={fieldStyle}>
      <span>Objectif</span>
      <input
        type="number"
        name="objectif"
        defaultValue={indicatorToEdit?.QJ_Objectif ?? ""}
        required
        step="any"
        placeholder="Ex. 80"
        style={inputStyle}
      />
    </label>

    <label style={fieldStyle}>
      <span>Date de mesure</span>
      <input
        type="date"
        name="dateMesure"
        defaultValue={
    indicatorToEdit?.QJ_DateMesure?.slice(0, 10) ?? ""
  }
        required
        style={inputStyle}
      />
    </label>

    <label style={fieldStyle}>
      <span>Tendance</span>
      <select
        name="tendance"
        defaultValue={indicatorToEdit?.QJ_Tendance ?? ""}
        required
        style={inputStyle}
      >
        <option value="">Sélectionner...</option>
        {tendances.map((tendance) => (
          <option key={tendance} value={tendance}>
            {tendance}
          </option>
        ))}
      </select>
    </label>

    <label style={fieldStyle}>
      <span>Commentaire</span>
      <input
        name="commentaire"
        defaultValue={stripHtml(indicatorToEdit?.QJ_Commentaire ?? "")}
        placeholder="Commentaire facultatif"
        style={inputStyle}
      />
    </label>

    <div
      style={{
        gridColumn: "1 / -1",
        display: "flex",
        justifyContent: "flex-end",
      }}
    >
      <button
        type="submit"
        style={{
          padding: "11px 18px",
          border: "none",
          borderRadius: "8px",
          background: "#1d4ed8",
          color: "#ffffff",
          cursor: "pointer",
          fontWeight: 600,
        }}
      >
        Enregistrer
      </button>

      <button
        type="button"
        onClick={() => {
          setIndicatorFormOpen(false);
          setIndicatorToEdit(null);
        }}
        style={{
          padding: "11px 18px",
          border: "none",
          borderRadius: "8px",
          background: "#e8edf5",
          color: "#172033",
          cursor: "pointer",
          fontWeight: 600,
        }}
      >
        Annuler
      </button>
    </div>
  </form>
)}
      {loading && <p>Chargement des indicateurs...</p>}

      {error && (
        <p style={{ color: "#b42318" }}>
          {error}
        </p>
      )}

      {!loading && !error && indicateurs.length === 0 && (
        <p>Aucun indicateur trouvé.</p>
      )}

      {!loading && !error && indicateurs.length > 0 && (
        <div
          style={{
            overflowX: "auto",
            background: "#ffffff",
            borderRadius: "12px",
            boxShadow: "0 4px 16px rgba(15, 23, 42, 0.08)",
          }}
        >
          <table
            style={{
              width: "100%",
              borderCollapse: "collapse",
              minWidth: "1100px",
            }}
          >
            <thead>
              <tr style={{ background: "#e8edf5" }}>
                <th style={cellStyle}>Indicateur</th>
                <th style={cellStyle}>Filiale</th>
                <th style={cellStyle}>Processus</th>
                <th style={cellStyle}>Valeur</th>
                <th style={cellStyle}>Objectif</th>
                <th style={cellStyle}>Date de mesure</th>
                <th style={cellStyle}>Tendance</th>
                <th style={cellStyle}>Actions</th>
                <th style={cellStyle}>Commentaire</th>
              </tr>
            </thead>

            <tbody>
              {visibleIndicateurs.map((indicateur) => (
                <tr key={indicateur.id}>
                  <td style={cellStyle}>
                    <strong>
                      {indicateur.Title || "Indicateur sans titre"}
                    </strong>
                  </td>

                  <td style={cellStyle}>
  {indicateur.QJ_Filiale || ""}
</td>

<td style={cellStyle}>
  {indicateur.QJ_Processus || ""}
</td>

                  <td style={cellStyle}>
                    {formatValue(
                      indicateur.QJ_Valeur,
                      indicateur.QJ_Unite,
                    )}
                  </td>

                  <td style={cellStyle}>
                    {formatValue(
                      indicateur.QJ_Objectif,
                      indicateur.QJ_Unite,
                    )}
                  </td>

                  <td style={cellStyle}>
                    {formatDate(indicateur.QJ_DateMesure)}
                  </td>

                  <td style={cellStyle}>
                    <span
                      style={{
                        display: "inline-block",
                        padding: "5px 9px",
                        borderRadius: "999px",
                        background:
                          indicateur.QJ_Tendance === "Conforme à l’objectif"
                            ? "#dcfce7"
                            : "#fee2e2",
                        color:
                          indicateur.QJ_Tendance === "Conforme à l’objectif"
                            ? "#166534"
                            : "#991b1b",
                        fontSize: "13px",
                        fontWeight: 600,
                      }}
                    >
                      {indicateur.QJ_Tendance || ""}
                    </span>
                  </td>
                  <td style={cellStyle}>
  <button
  type="button"
  onClick={async () => {
    const confirmed = window.confirm(
      `Supprimer l’indicateur "${indicateur.Title}" ?`,
    );

    if (!confirmed) {
      return;
    }

    const response = await fetch(
      `/api/indicateurs?id=${encodeURIComponent(indicateur.id)}`,
      {
        method: "DELETE",
      },
    );

    const data = await response.json();

    if (!response.ok) {
      window.alert(
        data.error || "Erreur lors de la suppression",
      );
      return;
    }

    window.alert("Indicateur supprimé avec succès.");
    window.location.reload();
  }}
  style={{
    marginBottom: "12px",
    padding: "8px 12px",
    border: "none",
    borderRadius: "7px",
    
    background: "#fee2e2",
    color: "#991b1b",
    cursor: "pointer",
    fontWeight: 600,
  }}
>

  Supprimer
</button>
  <button
  type="button"
  onClick={() => {
  setIndicatorToEdit(indicateur);
  setIndicatorFormOpen(true);
}}
  style={{
    padding: "8px 12px",
    border: "none",
    borderRadius: "7px",
    background: "#e8edf5",
    color: "#172033",
    cursor: "pointer",
    fontWeight: 600,
  }}
>


  Modifier
</button>
</td>
                  <td style={cellStyle}>
                    {stripHtml(indicateur.QJ_Commentaire)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {!loading && !error && visibleIndicateurs.length > 0 && (
  <section
    style={{
      marginTop: "24px",
      padding: "24px",
      background: "#ffffff",
      borderRadius: "12px",
      boxShadow: "0 4px 16px rgba(15, 23, 42, 0.08)",
    }}
  >
    <h2 style={{ marginTop: 0 }}>
      Valeur et objectif des indicateurs
    </h2>

    {visibleIndicateurs.map((indicateur) => {
      const value = Number(indicateur.QJ_Valeur ?? 0);
      const objectif = Number(indicateur.QJ_Objectif ?? 0);
      const maximum = Math.max(value, objectif, 1);

      const valueWidth = `${Math.min(
        100,
        (value / maximum) * 100,
      )}%`;

      const objectifWidth = `${Math.min(
        100,
        (objectif / maximum) * 100,
      )}%`;

      return (
        <div
          key={`chart-${indicateur.id}`}
          style={{
            marginBottom: "22px",
          }}
        >
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              gap: "16px",
              marginBottom: "8px",
              fontWeight: 600,
            }}
          >
            <span>
              {indicateur.Title || "Indicateur sans titre"}
            </span>

            <span>
              {formatValue(indicateur.QJ_Valeur, indicateur.QJ_Unite)}
              {" / "}
              {formatValue(
                indicateur.QJ_Objectif,
                indicateur.QJ_Unite,
              )}
            </span>
          </div>

          <div
            style={{
              height: "12px",
              background: "#e8edf5",
              borderRadius: "999px",
              overflow: "hidden",
              marginBottom: "6px",
            }}
          >
            <div
              style={{
                width: valueWidth,
                height: "100%",
                background: "#2563eb",
                borderRadius: "999px",
              }}
            />
          </div>

          <div
            style={{
              height: "8px",
              background: "#e8edf5",
              borderRadius: "999px",
              overflow: "hidden",
            }}
          >
            <div
              style={{
                width: objectifWidth,
                height: "100%",
                background: "#94a3b8",
                borderRadius: "999px",
              }}
            />
          </div>

          <div
            style={{
              display: "flex",
              gap: "16px",
              marginTop: "8px",
              color: "#596579",
              fontSize: "13px",
            }}
          >
            <span>
              <strong style={{ color: "#2563eb" }}>■</strong> Valeur
            </span>
            <span>
              <strong style={{ color: "#94a3b8" }}>■</strong> Objectif
            </span>
          </div>
        </div>
      );
    })}
  </section>
)}
    </main>
  );
}

const cellStyle: React.CSSProperties = {
  padding: "14px 16px",
  borderBottom: "1px solid #e1e6ef",
  textAlign: "left",
  verticalAlign: "top",
};