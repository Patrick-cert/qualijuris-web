"use client";

import { useEffect, useMemo, useState } from "react";

type Audit = {
  id: string;
  Title?: string;

  QJ_TypeAudit?: string;
  QJ_Filiale?: string | string[];
  QJ_DateAudit?: string;
  QJ_ResultatAudit?: string;
QJ_NbNC?: number | string;
QJ_AuditeurNom?: string;
QJ_ConstatsPointsSensibles?: string;
  QJ_PistesProgres?: string;
  QJ_Commentaires?: string;
  QJ_NonConformites?: string;
  QJ_Auditeur?:
  | string
  | {
      LookupId?: number;
      LookupValue?: string;
      Email?: string;
    }
  | Array<{
      LookupId?: number;
      LookupValue?: string;
      Email?: string;
    }>;
  QJ_Valeur?: number | string;
  QJ_Unite?: string;
  QJ_Objectif?: number | string;
  QJ_DateMesure?: string;
  QJ_Commentaire?: string;
};

type SharePointAuditeur = {
  LookupId?: number;
  LookupValue?: string;
  Email?: string;
};

function normalizeAuditeurs(
  value: Audit["QJ_Auditeur"],
): SharePointAuditeur[] {
  if (!value) {
    return [];
  }

  if (Array.isArray(value)) {
    return value;
  }

  if (typeof value === "object") {
    return [value];
  }

  return [];
}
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
export default function AuditsPage() {
  const [audits, setAudits] = useState<Audit[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [indicatorToEdit, setIndicatorToEdit] =
  useState<Audit | null>(null);
  const [createFormOpen, setCreateFormOpen] =
  useState(false);
  const [filialeFilter, setFilialeFilter] = useState("");
const [typeAuditFilter, setTypeAuditFilter] = useState("");

  useEffect(() => {
    async function loadAudits() {
      try {
        const response = await fetch("/api/audits");

        if (!response.ok) {
          throw new Error("Impossible de charger les audits");
        }

        const data = await response.json();
        setAudits(data);
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : "Erreur lors du chargement des audits",
        );
      } finally {
        setLoading(false);
      }
    }

    loadAudits();
  }, []);

  const filiales = [
  "Groupe QUALIJURIS",
  "QJ 58 Nevers",
  "QJ 89 Auxerre",
  "QJ 31 Toulouse",
  "QJ 31 Villefranche",
  "QJ 06 Aix-en-Provence",
];

const typesAudit = [
  "Audit interne",
  "Audit externe",
  "Audit de certification",
  "Audit fournisseur",
  "Audit environnemental",
  "Audit réglementaire",
];

const visibleAudits = useMemo(
  () =>
    audits.filter(
      (audit) =>
        (!filialeFilter ||
          audit.QJ_Filiale === filialeFilter) &&
        (!typeAuditFilter ||
          audit.QJ_TypeAudit === typeAuditFilter),
    ),
  [audits, filialeFilter, typeAuditFilter],
);
const auditeurs = useMemo(() => {
  const utilisateurs = new Map<
    number,
    { id: number; nom: string }
  >();

  audits.forEach((audit) => {
    normalizeAuditeurs(audit.QJ_Auditeur).forEach((auditeur) => {
      if (auditeur.LookupId && auditeur.LookupValue) {
        utilisateurs.set(auditeur.LookupId, {
          id: auditeur.LookupId,
          nom: auditeur.LookupValue,
        });
      }
    });
  });

  if (utilisateurs.size === 0) {
    utilisateurs.set(29, {
      id: 29,
      nom: "MANGA, Patrick",
    });
  }

  return Array.from(utilisateurs.values());
}, [audits]);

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
        Audits QSE
      </h1>

      <p style={{ marginBottom: "24px", color: "#596579" }}>
        Audits enregistrés dans la liste SharePoint QJ_Audits.
      </p>
      <div
  style={{
    display: "flex",
    justifyContent: "flex-end",
    marginBottom: "20px",
  }}
>
  <button
    type="button"
    onClick={() => {
      setIndicatorToEdit(null);
      setCreateFormOpen(true);
    }}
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
    + Créer un audit
  </button>
</div>

{!loading && !error && audits.length > 0 && (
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
      value={typeAuditFilter}
      onChange={(event) => setTypeAuditFilter(event.target.value)}
      style={{
        padding: "10px 12px",
        border: "1px solid #d8e2eb",
        borderRadius: "8px",
        minWidth: "220px",
      }}
    >
      <option value="">Tous les types d’audit</option>

      {typesAudit.map((typeAudit) => (
        <option key={typeAudit} value={typeAudit}>
          {typeAudit}
        </option>
      ))}
    </select>

    <button
      type="button"
      onClick={() => {
        setFilialeFilter("");
        setTypeAuditFilter("");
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
{!loading &&
  !error &&
  (createFormOpen || indicatorToEdit) && (
    <form
    key={indicatorToEdit?.id ?? "new"}
    onSubmit={async (event) => {
      event.preventDefault();

      const formData = new FormData(event.currentTarget);
      const payload = Object.fromEntries(formData.entries());
const isEditing = Boolean(indicatorToEdit);

const response = await fetch("/api/audits", {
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
  [data.error, data.details]
    .filter(Boolean)
    .join("\n\n"),
);
        return;
      }

      window.alert(
  isEditing
    ? "Audit modifié avec succès."
    : "Audit créé avec succès.",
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
      <span>Nom de l’audit</span>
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
        defaultValue={
  Array.isArray(indicatorToEdit?.QJ_Filiale)
    ? indicatorToEdit.QJ_Filiale[0] ?? ""
    : indicatorToEdit?.QJ_Filiale ?? ""
}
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
  <span>Type d’audit</span>

  <select
    name="typeAudit"
    defaultValue={indicatorToEdit?.QJ_TypeAudit ?? ""}
    required
    style={inputStyle}
  >
    <option value="">Sélectionner...</option>

    {typesAudit.map((typeAudit) => (
      <option key={typeAudit} value={typeAudit}>
        {typeAudit}
      </option>
    ))}
  </select>
<label style={fieldStyle}>
  <span>Date de l’audit</span>

  <input
    type="date"
    name="dateAudit"
    defaultValue={
      indicatorToEdit?.QJ_DateAudit
        ? indicatorToEdit.QJ_DateAudit.slice(0, 10)
        : ""
    }
    required
    style={inputStyle}
  />
</label>
    </label>

    <label style={fieldStyle}>
  <span>Résultat de l’audit</span>

  <select
    name="resultatAudit"
    defaultValue={indicatorToEdit?.QJ_ResultatAudit ?? ""}
    required
    style={inputStyle}
  >
    <option value="">Sélectionner...</option>
    <option value="Satisfaisant">Satisfaisant</option>
    <option value="Partiellement satisfaisant">
      Partiellement satisfaisant
    </option>
    <option value="Non satisfaisant">Non satisfaisant</option>
    <option value="Avec observations">Avec observations</option>
    <option value="Non applicable">Non applicable</option>
  </select>
</label>

    <label style={fieldStyle}>
  <span>Nombre de non-conformités</span>

  <input
    type="number"
    name="nbNC"
    defaultValue={indicatorToEdit?.QJ_NbNC ?? ""}
    min="0"
    step="1"
    required
    placeholder="Ex. 1"
    style={inputStyle}
  />
</label>
<label style={fieldStyle}>
  <span>Constats et points sensibles</span>
  <textarea
    name="constatsPointsSensibles"
    defaultValue={indicatorToEdit?.QJ_ConstatsPointsSensibles ?? ""}
    rows={4}
    placeholder="Saisir les constats et points sensibles"
    style={inputStyle}
  />
</label>

<label style={fieldStyle}>
  <span>Pistes de progrès</span>
  <textarea
    name="pistesProgres"
    defaultValue={indicatorToEdit?.QJ_PistesProgres ?? ""}
    rows={4}
    placeholder="Saisir les pistes de progrès"
    style={inputStyle}
  />
</label>

<label style={fieldStyle}>
  <span>Non-conformités</span>
  <textarea
    name="nonConformites"
    defaultValue={indicatorToEdit?.QJ_NonConformites ?? ""}
    rows={4}
    placeholder="Saisir les non-conformités"
    style={inputStyle}
  />
</label>
    <label style={fieldStyle}>
  <span>Nom de l’auditeur</span>

  <input
    name="auditeurNom"
    defaultValue={
      indicatorToEdit?.QJ_AuditeurNom ??
      (typeof indicatorToEdit?.QJ_Auditeur === "string"
        ? indicatorToEdit.QJ_Auditeur
        : normalizeAuditeurs(
            indicatorToEdit?.QJ_Auditeur,
          )[0]?.LookupValue ?? "")
    }
    required
    placeholder="Saisir le nom de l’auditeur"
    style={inputStyle}
  />
</label>


    <div
  style={{
    gridColumn: "1 / -1",
    display: "flex",
    justifyContent: "flex-end",
    gap: "10px",
  }}
>
  <button
    type="button"
    onClick={() => {
      setCreateFormOpen(false);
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
    {indicatorToEdit
      ? "Enregistrer les modifications"
      : "Créer l’audit"}
  </button>
</div>
  </form>
)}
      {loading && <p>Chargement des audits...</p>}

      {error && (
        <p style={{ color: "#b42318" }}>
          {error}
        </p>
      )}

      {!loading && !error && audits.length === 0 && (
        <p>Aucun audit trouvé.</p>
      )}

      {!loading && !error && audits.length > 0 && (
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
                <th style={cellStyle}>Audit</th>
                <th style={cellStyle}>Type d’audit</th>
                <th style={cellStyle}>Filiale</th>
                <th style={cellStyle}>Date de l’audit</th>
                <th style={cellStyle}>Résultat</th>
                <th style={cellStyle}>Nombre de NC</th>
                <th style={cellStyle}>Auditeur</th>
                <th style={cellStyle}>Actions</th>
              </tr>
            </thead>

            <tbody>
              {visibleAudits.map((audit) => (
                <tr key={audit.id}>
                  <td style={cellStyle}>
                    <strong>
                      {audit.Title || "Audit sans titre"}
                    </strong>
                  </td>

                  <td style={cellStyle}>
  {audit.QJ_TypeAudit || ""}
</td>

<td style={cellStyle}>
  {audit.QJ_Filiale || ""}
</td>

<td style={cellStyle}>
  {formatDate(audit.QJ_DateAudit)}
</td>

<td style={cellStyle}>
  {audit.QJ_ResultatAudit || ""}
</td>

<td style={cellStyle}>
  {audit.QJ_NbNC ?? ""}
</td>

<td style={cellStyle}>
{typeof audit.QJ_Auditeur === "object"
  ? normalizeAuditeurs(audit.QJ_Auditeur)[0]?.LookupValue ?? ""
  : audit.QJ_Auditeur ?? ""}
</td>

                  <td style={cellStyle}>
  <button
  type="button"
  onClick={async () => {
    const confirmed = window.confirm(
      `Supprimer l’audit "${audit.Title}" ?`,
    );

    if (!confirmed) {
      return;
    }

    const response = await fetch(
      `/api/audits?id=${encodeURIComponent(audit.id)}`,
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

    window.alert("Audit supprimé avec succès.");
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
  setIndicatorToEdit(audit);
  setCreateFormOpen(true);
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
                    {stripHtml(audit.QJ_Commentaire)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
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


