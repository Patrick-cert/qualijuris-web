"use client";

import {
  useEffect,
  useMemo,
  useState,
} from "react";
import type { FormEvent } from "react";
import type { CSSProperties } from "react";

type DocumentItem = {
  id: string;
  driveItemId?: string;
  webUrl?: string;
  lastModifiedDateTime?: string;
  FileLeafRef?: string;
  QJ_Rubrique?: string;
  QJ_Filiale?: string;
  QJ_TypeDocument?: string;
  QJ_DateDocument?: string;
  QJ_Statut?: string;
  FileSizeDisplay?: string;
};
type DocumentOptions = {
  QJ_Rubrique: string[];
  QJ_Filiale: string[];
  QJ_TypeDocument: string[];
  QJ_Statut: string[];
};

function formatFileSize(value?: string) {
  const bytes = Number(value);

  if (!Number.isFinite(bytes) || bytes <= 0) {
    return value || "";
  }

  if (bytes < 1024) {
    return `${bytes} o`;
  }

  if (bytes < 1024 * 1024) {
    return `${(bytes / 1024).toFixed(1).replace(".", ",")} Ko`;
  }

  return `${(bytes / (1024 * 1024)).toFixed(1).replace(".", ",")} Mo`;
}
const cellStyle: CSSProperties = {
  padding: "14px 16px",
  borderBottom: "1px solid #e1e6ef",
  textAlign: "left",
  verticalAlign: "top",
};
function formatDateTime(value?: string) {
  if (!value) {
    return "";
  }
  

  return new Date(value).toLocaleString("fr-FR", {
    dateStyle: "short",
    timeStyle: "short",
  });
}

export default function DocumentsPage() {
  const [documents, setDocuments] = useState<DocumentItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [options, setOptions] = useState<DocumentOptions>({
  QJ_Rubrique: [],
  QJ_Filiale: [],
  QJ_TypeDocument: [],
  QJ_Statut: [],
});
  const [rubriqueFilter, setRubriqueFilter] = useState("");
const [filialeFilter, setFilialeFilter] = useState("");
const [statutFilter, setStatutFilter] = useState("");
const [searchTerm, setSearchTerm] = useState("");
const [editingDocument, setEditingDocument] =
  useState<DocumentItem | null>(null);

const [savingDocument, setSavingDocument] =
  useState(false);

const rubriques = useMemo(
  () =>
    Array.from(
      new Set(
        documents
          .map((document) => document.QJ_Rubrique)
          .filter(Boolean),
      ),
    ).sort(),
  [documents],
);

const filiales = useMemo(
  () =>
    Array.from(
      new Set(
        documents
          .map((document) => document.QJ_Filiale)
          .filter(Boolean),
      ),
    ).sort(),
  [documents],
);

const statuts = useMemo(
  () =>
    Array.from(
      new Set(
        documents
          .map((document) => document.QJ_Statut)
          .filter(Boolean),
      ),
    ).sort(),
  [documents],
);

const visibleDocuments = useMemo(
  () => {
    const normalizedSearch = searchTerm.toLowerCase().trim();

    return documents.filter((document) => {
      const searchableText = [
        document.FileLeafRef,
        document.QJ_Rubrique,
        document.QJ_Filiale,
        document.QJ_TypeDocument,
        document.QJ_Statut,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();

      return (
        (!normalizedSearch ||
          searchableText.includes(normalizedSearch)) &&
        (!rubriqueFilter ||
          document.QJ_Rubrique === rubriqueFilter) &&
        (!filialeFilter ||
          document.QJ_Filiale === filialeFilter) &&
        (!statutFilter ||
          document.QJ_Statut === statutFilter)
      );
    });
  },
  [
    documents,
    searchTerm,
    rubriqueFilter,
    filialeFilter,
    statutFilter,
  ],
);

useEffect(() => {
  async function loadOptions() {
    try {
      const response = await fetch("/api/documents/options");

      if (!response.ok) {
        throw new Error("Impossible de charger les choix SharePoint");
      }

      const data = await response.json();
      setOptions(data);
    } catch (err) {
      console.error(err);
    }
  }

  loadOptions();
}, []);
  useEffect(() => {
    async function loadDocuments() {
      try {
        const response = await fetch("/api/documents");

        if (!response.ok) {
          throw new Error("Impossible de charger les documents");
        }

        const data = await response.json();
        setDocuments(data);
      } catch (err) {
        setError(
          err instanceof Error ? err.message : "Erreur inconnue",
        );
      } finally {
        setLoading(false);
      }
    }

    loadDocuments();
  }, []);

  function formatDate(value?: string) {
    if (!value) {
      return "";
    }

    return new Date(value).toLocaleDateString("fr-FR");
  }


async function handleDelete(document: DocumentItem) {
  const confirmed = window.confirm(
    `Voulez-vous vraiment supprimer le document « ${
      document.FileLeafRef || "sans nom"
    } » ?`,
  );

  if (!confirmed) {
    return;
  }
async function handleRename(
  document: DocumentItem,
) {
  const newName = window.prompt(
    "Nouveau nom du fichier :",
    document.FileLeafRef || "",
  )?.trim();

  if (
    !newName ||
    newName === document.FileLeafRef
  ) {
    return;
  }

  if (!document.driveItemId) {
    window.alert(
      "Identifiant SharePoint du fichier manquant.",
    );
    return;
  }

  try {
    const response = await fetch(
      "/api/documents",
      {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          driveItemId: document.driveItemId,
          name: newName,
        }),
      },
    );

    const data = await response.json();

    if (!response.ok) {
      throw new Error(
        data.error || "Renommage impossible",
      );
    }

    setDocuments((currentDocuments) =>
      currentDocuments.map((item) =>
        item.id === document.id
          ? {
              ...item,
              FileLeafRef: data.name,
            }
          : item,
      ),
    );

    window.alert(
      "Document renommé avec succès.",
    );
  } catch (renameError) {
    window.alert(
      renameError instanceof Error
        ? renameError.message
        : "Erreur de renommage",
    );
  }
}
  const response = await fetch(
    `/api/documents?id=${encodeURIComponent(document.id)}`,
    {
      method: "DELETE",
    },
  );

  if (!response.ok) {
    const data = await response.json().catch(() => null);

    window.alert(
      data?.error || "Impossible de supprimer le document",
    );

    return;
  }

  setDocuments((currentDocuments) =>
    currentDocuments.filter(
      (item) => item.id !== document.id,
    ),
  );

  window.alert("Document supprimé avec succès.");
} 
async function handleRename(
  document: DocumentItem,
) {
  const newName = window.prompt(
    "Nouveau nom du fichier :",
    document.FileLeafRef || "",
  )?.trim();

  if (
    !newName ||
    newName === document.FileLeafRef
  ) {
    return;
  }

  if (!document.driveItemId) {
    window.alert(
      "Identifiant SharePoint du fichier manquant.",
    );
    return;
  }

  try {
    const response = await fetch(
      "/api/documents",
      {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          driveItemId: document.driveItemId,
          name: newName,
        }),
      },
    );

    const data = await response.json();

    if (!response.ok) {
      throw new Error(
        data.error || "Renommage impossible",
      );
    }

    setDocuments((currentDocuments) =>
      currentDocuments.map((item) =>
        item.id === document.id
          ? {
              ...item,
              FileLeafRef: data.name,
            }
          : item,
      ),
    );

    window.alert(
      "Document renommé avec succès.",
    );
  } catch (renameError) {
    window.alert(
      renameError instanceof Error
        ? renameError.message
        : "Erreur de renommage",
    );
  }
} 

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
        Documents QSE
      </h1>

      <p style={{ marginBottom: "24px", color: "#596579" }}>
        Documents enregistrés dans la bibliothèque SharePoint QJ_Documents.
      </p>
      <form
  onSubmit={async (event) => {
    event.preventDefault();

    const formData = new FormData(event.currentTarget);
    const response = await fetch("/api/documents", {
      method: "POST",
      body: formData,
    });

    const data = await response.json();

    if (!response.ok) {
      window.alert(
        data.error || "Erreur lors de l’envoi du document",
      );
      return;
    }

    window.alert("Document téléversé avec succès.");
    window.location.reload();
  }}
  style={{
    display: "flex",
    alignItems: "center",
    gap: "12px",
    flexWrap: "wrap",
    marginBottom: "20px",
    padding: "16px",
    background: "#ffffff",
    borderRadius: "12px",
    boxShadow: "0 4px 16px rgba(15, 23, 42, 0.08)",
  }}
>
    <label
  style={{
    display: "flex",
    flexDirection: "column",
    gap: "4px",
    minWidth: "220px",
  }}
>
  <span>Rubrique</span>
  <select
    name="rubrique"
    defaultValue="Documentation"
    required
    style={{
      padding: "10px",
      border: "1px solid #d8e2eb",
      borderRadius: "8px",
    }}
  >
    {options.QJ_Rubrique.map((rubrique) => (
      <option key={rubrique} value={rubrique}>
        {rubrique}
      </option>
    ))}
  </select>
</label>

<label
  style={{
    display: "flex",
    flexDirection: "column",
    gap: "4px",
    minWidth: "220px",
  }}
>
  <span>Filiale</span>
  <select
    name="filiale"
    defaultValue="Groupe QUALIJURIS"
    required
    style={{
      padding: "10px",
      border: "1px solid #d8e2eb",
      borderRadius: "8px",
    }}
  >
    {options.QJ_Filiale.map((filiale) => (
  <option key={filiale} value={filiale}>
    {filiale}
  </option>
))}
  </select>
</label>

<label
  style={{
    display: "flex",
    flexDirection: "column",
    gap: "4px",
    minWidth: "180px",
  }}
>
  <span>Type de document</span>
  <select
    name="typeDocument"
    defaultValue="Autre"
    required
    style={{
      padding: "10px",
      border: "1px solid #d8e2eb",
      borderRadius: "8px",
    }}
  >
    {options.QJ_TypeDocument.map((typeDocument) => (
  <option key={typeDocument} value={typeDocument}>
    {typeDocument}
  </option>
))}
  </select>
</label>

<label
  style={{
    display: "flex",
    flexDirection: "column",
    gap: "4px",
    minWidth: "170px",
  }}
>
  <span>Date du document</span>
  <input
    type="date"
    name="dateDocument"
    defaultValue=""
    required
    style={{
      padding: "10px",
      border: "1px solid #d8e2eb",
      borderRadius: "8px",
    }}
  />
</label>

<label
  style={{
    display: "flex",
    flexDirection: "column",
    gap: "4px",
    minWidth: "160px",
  }}
>
  <span>Statut</span>
  <select
    name="statut"
    defaultValue="Brouillon"
    required
    style={{
      padding: "10px",
      border: "1px solid #d8e2eb",
      borderRadius: "8px",
    }}
  >
    {options.QJ_Statut.map((statut) => (
  <option key={statut} value={statut}>
    {statut}
  </option>
))}
  </select>
</label>
  <input
    type="file"
    name="file"
    multiple
    required
    style={{
      flex: 1,
      minWidth: "280px",
      padding: "10px",
      border: "1px solid #d8e2eb",
      borderRadius: "8px",
    }}
  />

  <button
    type="submit"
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
    Téléverser le document
  </button>
</form>
      {!loading && !error && documents.length > 0 && (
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
    <input
  type="search"
  placeholder="Rechercher un document..."
  value={searchTerm}
  onChange={(event) => setSearchTerm(event.target.value)}
  style={{
    minWidth: "260px",
    padding: "10px 12px",
    border: "1px solid #d8e2eb",
    borderRadius: "8px",
  }}
/>
    <select
      value={rubriqueFilter}
      onChange={(event) => setRubriqueFilter(event.target.value)}
      style={{
        padding: "10px 12px",
        border: "1px solid #d8e2eb",
        borderRadius: "8px",
        minWidth: "220px",
      }}
    >
      <option value="">Toutes les rubriques</option>
      {options.QJ_Rubrique.map((rubrique) => (
        <option key={rubrique} value={rubrique}>
          {rubrique}
        </option>
      ))}
      
    </select>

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
      {options.QJ_Filiale.map((filiale) => (
        <option key={filiale} value={filiale}>
          {filiale}
        </option>
      ))}
    </select>

    <select
      value={statutFilter}
      onChange={(event) => setStatutFilter(event.target.value)}
      style={{
        padding: "10px 12px",
        border: "1px solid #d8e2eb",
        borderRadius: "8px",
        minWidth: "180px",
      }}
    >
      <option value="">Tous les statuts</option>
      {options.QJ_Statut.map((statut) => (
        <option key={statut} value={statut}>
          {statut}
        </option>
      ))}
    </select>

    <button
      type="button"
      onClick={() => {
        setRubriqueFilter("");
        setFilialeFilter("");
        setStatutFilter("");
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

      {loading && <p>Chargement des documents...</p>}

      {error && (
        <p style={{ color: "#b42318" }}>
          {error}
        </p>
      )}

      {!loading && !error && documents.length === 0 && (
        <p>Aucun document trouvé.</p>
      )}

      {!loading && !error && documents.length > 0 && (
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
              minWidth: "900px",
            }}
          >
            <thead>
              <tr style={{ background: "#e8edf5" }}>
                <th style={cellStyle}>Nom du document</th>
                <th style={cellStyle}>Rubrique</th>
                <th style={cellStyle}>Périmètre</th>
                <th style={cellStyle}>Type</th>
                <th style={cellStyle}>Date</th>
                <th style={cellStyle}>Statut</th>
                <th style={cellStyle}>Taille</th>
                <th style={cellStyle}>Dernière modification</th>
                <th style={cellStyle}>Actions</th>
              </tr>
            </thead>

            <tbody>
              {visibleDocuments.map((document) => (
                <tr key={document.id}>
                  <td style={cellStyle}>
  {document.webUrl ? (
    <a
      href={document.webUrl}
      target="_blank"
      rel="noreferrer"
      style={{
        color: "#1d4ed8",
        textDecoration: "none",
        fontWeight: 600,
      }}
    >
      {document.FileLeafRef || "Document sans nom"}
    </a>
  ) : (
    document.FileLeafRef || "Document sans nom"
  )}
</td>
                  <td style={cellStyle}>
                    {document.QJ_Rubrique || ""}
                  </td>
                  <td style={cellStyle}>
                    {document.QJ_Filiale || ""}
                  </td>
                  <td style={cellStyle}>
                    {document.QJ_TypeDocument || ""}
                  </td>
                  <td style={cellStyle}>
                    {formatDate(document.QJ_DateDocument)}
                  </td>
                  <td style={cellStyle}>
                    {document.QJ_Statut || ""}
                  </td>
                  <td style={cellStyle}>
                    {formatFileSize(document.FileSizeDisplay)}
                  </td>
                  <td style={cellStyle}>
  {formatDateTime(document.lastModifiedDateTime)}
</td>
<td style={cellStyle}>
  <div
    style={{
      display: "flex",
      gap: "8px",
      flexWrap: "wrap",
    }}
  >
    {document.webUrl && (
      <a
        href={document.webUrl}
        target="_blank"
        rel="noreferrer"
        style={{
          padding: "8px 10px",
          borderRadius: "6px",
          background: "#1d4ed8",
          color: "#ffffff",
          textDecoration: "none",
          fontWeight: 600,
          whiteSpace: "nowrap",
        }}
      >
        Ouvrir / modifier
      </a>
    )}

    <button
  type="button"
  onClick={() =>
    void handleRename(document)
  }
  style={{
    padding: "8px 10px",
    border: "none",
    borderRadius: "6px",
    background: "#d97706",
    color: "#ffffff",
    cursor: "pointer",
    fontWeight: 600,
    whiteSpace: "nowrap",
  }}
>
  Renommer
</button>
    

    <button
      type="button"
      onClick={() => void handleDelete(document)}
      style={{
        padding: "8px 10px",
        border: "none",
        borderRadius: "6px",
        background: "#c0392b",
        color: "#ffffff",
        cursor: "pointer",
        fontWeight: 600,
        whiteSpace: "nowrap",
      }}
    >
      Supprimer
    </button>
  </div>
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