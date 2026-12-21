"use client";

import MoveDocumentDialog from "@/app/components/MoveDocumentDialog";
import { useEffect, useState } from "react";
import type { FormEvent } from "react";

type WorkDocument = {
  id: string;
  name: string;
  webUrl: string;
  lastModifiedDateTime: string;
  size: number;
};

const currentYear = new Date().getFullYear();

const years = Array.from(
  { length: 11 },
  (_, index) => String(currentYear - 5 + index),
);

function formatDate(value: string) {
  if (!value) {
    return "Non renseignée";
  }

  return new Date(value).toLocaleString("fr-FR");
}

function formatSize(size: number) {
  if (!size) {
    return "";
  }

  if (size < 1024 * 1024) {
    return `${Math.round(size / 1024)} Ko`;
  }

  return `${(size / (1024 * 1024)).toFixed(1)} Mo`;
}

export default function DocumentsTravailPage() {
  const [year, setYear] = useState(String(currentYear));
  const [documents, setDocuments] = useState<WorkDocument[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const [movingDocument, setMovingDocument] =
  useState<WorkDocument | null>(null);

  async function loadDocuments(selectedYear = year) {
    setLoading(true);
    setError("");

    try {
      const response = await fetch(
        `/api/documents-travail?year=${selectedYear}`,
        {
          cache: "no-store",
        },
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.error ||
            "Impossible de charger les documents de travail",
        );
      }

      setDocuments(
        Array.isArray(data.documents)
          ? data.documents
          : [],
      );
    } catch (loadError) {
      setError(
        loadError instanceof Error
          ? loadError.message
          : "Erreur de chargement",
      );
      setDocuments([]);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadDocuments(year);
  }, [year]);

  async function handleUpload(
    event: FormEvent<HTMLFormElement>,
  ) {
    event.preventDefault();

    const form = event.currentTarget;
    const input = form.elements.namedItem(
      "files",
    ) as HTMLInputElement | null;

    const files = input?.files;

    if (!files || files.length === 0) {
      window.alert(
        "Sélectionnez au moins un document.",
      );
      return;
    }

    const formData = new FormData();
    formData.append("year", year);

    Array.from(files).forEach((file) => {
      formData.append("file", file);
    });

    setUploading(true);

    try {
      const response = await fetch(
        "/api/documents-travail",
        {
          method: "POST",
          body: formData,
        },
      );

      const data = await response.json();

      if (!response.ok && response.status !== 207) {
        throw new Error(
          data.error || "Téléversement impossible",
        );
      }

      const uploadedCount = Array.isArray(
        data.uploaded,
      )
        ? data.uploaded.length
        : 0;

      const failedCount = Array.isArray(data.failed)
        ? data.failed.length
        : 0;

      if (failedCount > 0) {
        window.alert(
          `${uploadedCount} document(s) ajouté(s). ${failedCount} document(s) n’ont pas pu être ajouté(s).`,
        );
      } else {
        window.alert(
          `${uploadedCount} document(s) ajouté(s) avec succès.`,
        );
      }

      form.reset();
      await loadDocuments(year);
    } catch (uploadError) {
      window.alert(
        uploadError instanceof Error
          ? uploadError.message
          : "Erreur de téléversement",
      );
    } finally {
      setUploading(false);
    }
  }

  async function handleDelete(document: WorkDocument) {
    const confirmed = window.confirm(
      `Voulez-vous supprimer "${document.name}" ?`,
    );

    if (!confirmed) {
      return;
    }

    try {
      const response = await fetch(
        `/api/documents-travail?id=${encodeURIComponent(
          document.id,
        )}`,
        {
          method: "DELETE",
        },
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.error || "Suppression impossible",
        );
      }

      setDocuments((currentDocuments) =>
        currentDocuments.filter(
          (item) => item.id !== document.id,
        ),
      );

      window.alert(
        "Document supprimé avec succès.",
      );
    } catch (deleteError) {
      window.alert(
        deleteError instanceof Error
          ? deleteError.message
          : "Erreur de suppression",
      );
    }
  }
  async function handleRename(
  document: WorkDocument,
) {
  const newName = window.prompt(
    "Nouveau nom du fichier :",
    document.name,
  )?.trim();

  if (!newName || newName === document.name) {
    return;
  }

  try {
    const response = await fetch(
      "/api/documents-travail",
      {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          id: document.id,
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
              name: data.name,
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
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          gap: 16,
          marginBottom: 24,
          flexWrap: "wrap",
        }}
      >
        <div>
          <div
            style={{
              color: "#596579",
              fontSize: 13,
            }}
          >
            QUALIJURIS SMQE
          </div>

          <h1
            style={{
              margin: "6px 0",
              color: "#123b66",
            }}
          >
            Documents de travail
          </h1>

          <p
            style={{
              color: "#596579",
              margin: 0,
            }}
          >
            Documents organisés par année dans
            SharePoint.
          </p>
        </div>

        <a
          href="/"
          style={{
            color: "#1d4ed8",
            textDecoration: "none",
            fontWeight: 600,
          }}
        >
          Retour à l’accueil
        </a>
      </div>

      <section
        style={{
          background: "#ffffff",
          borderRadius: 12,
          padding: 20,
          marginBottom: 20,
          boxShadow:
            "0 4px 16px rgba(15, 23, 42, 0.08)",
        }}
      >
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "flex-end",
            gap: 20,
            flexWrap: "wrap",
          }}
        >
          <label
            style={{
              display: "flex",
              flexDirection: "column",
              gap: 6,
              fontWeight: 600,
            }}
          >
            Année

            <select
  value={year}
  onChange={(event) =>
    setYear(event.target.value)
  }
  style={{
    minWidth: 180,
    padding: "10px 12px",
    border: "1px solid #d8e2eb",
    borderRadius: 8,
    backgroundColor: "#ffffff",
    color: "#172033",
    WebkitTextFillColor: "#172033",
    fontSize: 14,
    fontWeight: 500,
  }}
>
  {years.map((item) => (
    <option
      key={item}
      value={item}
      style={{
        backgroundColor: "#ffffff",
        color: "#172033",
      }}
    >
      {item}
    </option>
  ))}
</select>
          </label>

          <form
            onSubmit={handleUpload}
            style={{
              display: "flex",
              alignItems: "center",
              gap: 10,
              flexWrap: "wrap",
            }}
          >
            <input
              type="file"
              name="files"
              multiple
              required
            />

            <button
              type="submit"
              disabled={uploading}
              style={{
                padding: "11px 18px",
                border: "none",
                borderRadius: 8,
                background: uploading
                  ? "#94a3b8"
                  : "#1d4ed8",
                color: "#ffffff",
                cursor: uploading
                  ? "not-allowed"
                  : "pointer",
                fontWeight: 600,
              }}
            >
              {uploading
                ? "Téléversement..."
                : "+ Ajouter un document"}
            </button>
          </form>
        </div>
      </section>

      <section
        style={{
          background: "#ffffff",
          borderRadius: 12,
          padding: 20,
          boxShadow:
            "0 4px 16px rgba(15, 23, 42, 0.08)",
        }}
      >
        <h2
          style={{
            marginTop: 0,
            color: "#123b66",
          }}
        >
          Documents de travail - {year}
        </h2>

        {loading && (
          <p style={{ color: "#596579" }}>
            Chargement des documents...
          </p>
        )}

        {!loading && error && (
          <p style={{ color: "#b42318" }}>
            {error}
          </p>
        )}

        {!loading &&
          !error &&
          documents.length === 0 && (
            <p style={{ color: "#596579" }}>
              Aucun document de travail pour cette
              année.
            </p>
          )}

        {!loading &&
          !error &&
          documents.length > 0 && (
            <div style={{ overflowX: "auto" }}>
              <table
                style={{
                  width: "100%",
                  borderCollapse: "separate",
                  borderSpacing: "0 10px",
                }}
              >
                <thead>
                  <tr>
                    <th
                      style={{
                        padding: "0 8px 8px",
                        textAlign: "left",
                      }}
                    >
                      Document
                    </th>

                    <th
                      style={{
                        padding: "0 8px 8px",
                        textAlign: "left",
                      }}
                    >
                      Taille
                    </th>

                    <th
                      style={{
                        padding: "0 8px 8px",
                        textAlign: "left",
                      }}
                    >
                      Dernière modification
                    </th>

                    <th
                      style={{
                        padding: "0 8px 8px",
                        textAlign: "left",
                      }}
                    >
                      Actions
                    </th>
                  </tr>
                </thead>

                <tbody>
                  {documents.map((document) => (
                    <tr key={document.id}>
                      <td
                        style={{
                          padding: "12px 8px",
                          verticalAlign: "middle",
                        }}
                      >
                        {document.name}
                      </td>

                      <td
                        style={{
                          padding: "12px 8px",
                          verticalAlign: "middle",
                        }}
                      >
                        {formatSize(document.size)}
                      </td>

                      <td
                        style={{
                          padding: "12px 8px",
                          verticalAlign: "middle",
                        }}
                      >
                        {formatDate(
                          document.lastModifiedDateTime,
                        )}
                      </td>

                      <td
                        style={{
                          padding: "12px 8px",
                          verticalAlign: "middle",
                          whiteSpace: "nowrap",
                        }}
                      >
                        {document.webUrl && (
                          <a
                            href={document.webUrl}
                            target="_blank"
                            rel="noreferrer"
                            style={{
                              marginRight: 12,
                              color: "#1d4ed8",
                              textDecoration: "none",
                              fontWeight: 600,
                            }}
                          >
                            Ouvrir
                          </a>
                        )}
                        <button
  type="button"
  onClick={() =>
    setMovingDocument(document)
  }
  style={{
    marginRight: 8,
    padding: "7px 10px",
    border: "none",
    borderRadius: 6,
    background: "#7c3aed",
    color: "#ffffff",
    cursor: "pointer",
    fontWeight: 600,
  }}
>
  Déplacer
</button>
                        <button
  type="button"
  onClick={() =>
    void handleRename(document)
  }
  style={{
    marginRight: 8,
    padding: "7px 10px",
    border: "none",
    borderRadius: 6,
    background: "#d97706",
    color: "#ffffff",
    cursor: "pointer",
    fontWeight: 600,
  }}
>
  Renommer
</button>

                        <button
                          type="button"
                          onClick={() =>
                            void handleDelete(document)
                          }
                          style={{
                            border: "none",
                            borderRadius: 6,
                            padding: "7px 10px",
                            background: "#b42318",
                            color: "#ffffff",
                            cursor: "pointer",
                            fontWeight: 600,
                          }}
                        >
                          Supprimer
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
      </section>
      {movingDocument && (
  <MoveDocumentDialog
    documentName={movingDocument.name}
    sourceLibrary="QJ_DocumentsTravail"
    sourceDriveItemId={movingDocument.id}
    onClose={() =>
      setMovingDocument(null)
    }
    onMoved={() => {
      setMovingDocument(null);
      void loadDocuments(year);
    }}
  />
)}
    </main>
  );
}