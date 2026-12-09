"use client";

import { useEffect, useMemo, useState } from "react";

type Risque = {
  id: string;
  Title?: string;

  QJ_Type?: string;
  QJ_Description?: string;
  QJ_Processus?: string;
  QJ_Probabilite?: string;
  QJ_Impact?: string;
  QJ_Niveau?: string;
  QJ_Mesures?: string;
  QJ_Filiale?: string | string[];

  QJ_Pilote?:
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

  QJ_StatutRisque?: string;
  QJ_Commentaires?: string;
};

type SharePointPilote = {
  LookupId?: number;
  LookupValue?: string;
  Email?: string;
};

function normalizePilotes(
  value: Risque["QJ_Pilote"],
): SharePointPilote[] {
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
  const [risques, setRisques] = useState<Risque[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [indicatorToEdit, setIndicatorToEdit] =
  useState<Risque | null>(null)
  const [createFormOpen, setCreateFormOpen] =
  useState(false);
  const [filialeFilter, setFilialeFilter] = useState("");
const [typeAuditFilter, setTypeAuditFilter] = useState("");

  useEffect(() => {
    async function loadAudits() {
      try {
        const response = await fetch("/api/risques");

        if (!response.ok) {
          throw new Error("Impossible de charger les risques");
        }

        const data = await response.json();
        setRisques(data);
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : "Erreur lors du chargement des risques",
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
    risques.filter(
      (audit) =>
        (!filialeFilter ||
          audit.QJ_Filiale === filialeFilter) &&
        (!typeAuditFilter ||
          audit.QJ_Type === typeAuditFilter),
    ),
  [risques, filialeFilter, typeAuditFilter],
);
const auditeurs = useMemo(() => {
  const utilisateurs = new Map<
    number,
    { id: number; nom: string }
  >();

  risques.forEach((audit) => {
    normalizePilotes(audit.QJ_Pilote).forEach((auditeur) => {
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
}, [risques]);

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
        Risques QSE
      </h1>

      <p style={{ marginBottom: "24px", color: "#596579" }}>
        Risques enregistrés dans la liste SharePoint QJ_Risques.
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
    + Créer un risque
  </button>
</div>

{!loading && !error && risques.length > 0 && (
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
      <option value="">Tous les types de risque</option>

      <option value="Forces">Forces</option>
<option value="Faiblesses">Faiblesses</option>
<option value="Risques">Risques</option>
<option value="Opportunités">Opportunités</option>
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

const response = await fetch("/api/risques", {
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
    ? "Risque modifié avec succès."
    : "Risque créé avec succès.",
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
      <span>Nom du risque</span>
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
  <span>Processus</span>
  <select
    name="processus"
    defaultValue={
  Array.isArray(indicatorToEdit?.QJ_Processus)
    ? indicatorToEdit.QJ_Processus[0] ?? ""
    : indicatorToEdit?.QJ_Processus ?? ""
}
    required
    style={inputStyle}
  >
    <option value="">Sélectionner...</option>
    <option value="Pilotage et Management (Lignes directrices)">
      Pilotage et Management (Lignes directrices)
    </option>
    <option value="Système de Management & Amélioration Continue">
      Système de Management & Amélioration Continue
    </option>
    <option value="RECOUVRER JUDICIAIRE">RECOUVRER JUDICIAIRE</option>
    <option value="RECOUVRER AMIABLE">RECOUVRER AMIABLE</option>
    <option value="CONSTATER">CONSTATER</option>
    <option value="ACTER">ACTER</option>
    <option value="Ressources humaines">Ressources humaines</option>
    <option value="Matériel, immobilier">Matériel, immobilier</option>
    <option value="Système d’informations">
      Système d’informations
    </option>
  </select>
</label>
    <label style={fieldStyle}>
  <span>Type de risque</span>

  <select
    name="type"
    defaultValue={indicatorToEdit?.QJ_Type ?? ""}
    required
    style={inputStyle}
  >
    <option value="">Sélectionner...</option>

    <option value="Forces">Forces</option>
<option value="Faiblesses">Faiblesses</option>
<option value="Risques">Risques</option>
<option value="Opportunités">Opportunités</option>
  </select>
  
  <label style={fieldStyle}>
  <span>Probabilité</span>
  <select
    name="probabilite"
    defaultValue={indicatorToEdit?.QJ_Probabilite ?? ""}
    required
    style={inputStyle}
  >
    <option value="">Sélectionner...</option>
    <option value="Faible">Faible</option>
    <option value="Moyenne">Moyenne</option>
    <option value="Forte">Forte</option>
  </select>
</label>
<label style={fieldStyle}>
  <span>Impact</span>
  <select
    name="impact"
    defaultValue={indicatorToEdit?.QJ_Impact ?? ""}
    required
    style={inputStyle}
  >
    <option value="">Sélectionner...</option>
    <option value="Faible">Faible</option>
    <option value="Moyen">Moyen</option>
    <option value="Fort">Fort</option>
    <option value="Critique">Critique</option>
  </select>
</label>
<label style={fieldStyle}>
  <span>Niveau</span>
  <select
    name="niveau"
    defaultValue={indicatorToEdit?.QJ_Niveau ?? ""}
    required
    style={inputStyle}
  >
    <option value="">Sélectionner...</option>
    <option value="Faible">Faible</option>
    <option value="Modéré">Modéré</option>
    <option value="Élevé">Élevé</option>
    <option value="Critique">Critique</option>
  </select>
</label>
  <span>Statut du risque</span>

  <select
    name="statutRisque"
    defaultValue={indicatorToEdit?.QJ_StatutRisque ?? ""}
    required
    style={inputStyle}
  >
    <option value="">Sélectionner...</option>
    <option value="À traiter">À traiter</option>
<option value="En cours de traitement">
  En cours de traitement
</option>
<option value="Accepté">Accepté</option>
<option value="Traité">Traité</option>
<option value="Clôturé">Clôturé</option>
  </select>
</label>

<label style={fieldStyle}>
  <span>Description</span>
  <textarea
    name="description"
    defaultValue={indicatorToEdit?.QJ_Description ?? ""}
    rows={4}
    placeholder="Décrire le risque identifié"
    style={inputStyle}
  />
</label>

<label style={fieldStyle}>
  <span>Mesures</span>
  <textarea
    name="mesures"
    defaultValue={indicatorToEdit?.QJ_Mesures ?? ""}
    rows={4}
    placeholder="Décrire les mesures de prévention ou de traitement"
    style={inputStyle}
  />
</label>

<label style={fieldStyle}>
  <span>Commentaires</span>
  <textarea
    name="commentaires"
    defaultValue={indicatorToEdit?.QJ_Commentaires ?? ""}
    rows={4}
    placeholder="Ajouter un commentaire ou une précision"
    style={inputStyle}
  />
</label>
    <label style={fieldStyle}>
  <span>Pilote</span>

  <select
    name="auditeurId"
    defaultValue={String(
  normalizePilotes(indicatorToEdit?.QJ_Pilote)[0]?.LookupId ?? "",
)}
    required
    style={inputStyle}
  >
    <option value="">Sélectionner un pilote...</option>

    {auditeurs.map((auditeur) => (
      <option key={auditeur.id} value={auditeur.id}>
        {auditeur.nom}
      </option>
    ))}
  </select>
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
      : "Créer le risque"}
  </button>
</div>
  </form>
)}
      {loading && <p>Chargement des risques...</p>}

      {error && (
        <p style={{ color: "#b42318" }}>
          {error}
        </p>
      )}

      {!loading && !error && risques.length === 0 && (
        <p>Aucun risque trouvé.</p>
      )}

      {!loading && !error && risques.length > 0 && (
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
                <th style={cellStyle}>Risque</th>
                <th style={cellStyle}>Type de risque</th>
                <th style={cellStyle}>Filiale</th>
                <th style={cellStyle}>Niveau</th>
                <th style={cellStyle}>Statut</th>
                <th style={cellStyle}>Probabilité</th>
                <th style={cellStyle}>Pilote</th>
                <th style={cellStyle}>Actions</th>
              </tr>
            </thead>

            <tbody>
              {visibleAudits.map((audit) => (
                <tr key={audit.id}>
                  <td style={cellStyle}>
                    <strong>
                      {audit.Title || "Risque sans titre"}
                    </strong>
                  </td>

                  <td style={cellStyle}>
  {audit.QJ_Type || ""}
</td>

<td style={cellStyle}>
  {audit.QJ_Filiale || ""}
</td>

<td style={cellStyle}>
  {audit.QJ_Niveau ?? ""}
</td>

<td style={cellStyle}>
  {audit.QJ_StatutRisque || ""}
</td>

<td style={cellStyle}>
  {audit.QJ_Probabilite ?? ""}
</td>

<td style={cellStyle}>
{typeof audit.QJ_Pilote === "object"
  ? normalizePilotes(audit.QJ_Pilote)[0]?.LookupValue ?? ""
  : audit.QJ_Pilote ?? ""}
</td>

                  <td style={cellStyle}>
  <button
  type="button"
  onClick={async () => {
    const confirmed = window.confirm(
      `Supprimer le risque "${audit.Title}" ?`,
    );

    if (!confirmed) {
      return;
    }

    const response = await fetch(
  `/api/risques?id=${encodeURIComponent(audit.id)}`,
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
  onClick={() => setIndicatorToEdit(audit)}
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
                    {stripHtml(audit.QJ_Commentaires)}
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


