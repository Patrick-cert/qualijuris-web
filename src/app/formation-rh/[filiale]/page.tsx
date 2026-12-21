"use client";

import { useEffect, useMemo, useState } from "react";
import type { FormEvent } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";

import MoveDocumentDialog from "@/app/components/MoveDocumentDialog";

type Collaborator = {
  id: string;
  Title?: unknown;
  QJ_Filiale?: unknown;
  QJ_Fonction?: unknown;
  QJ_Responsabilites?: unknown;
  QJ_DateEmbauche?: unknown;
  QJ_NiveauHabilitation?: unknown;
  QJ_Ordre?: unknown;
  QJ_Actif?: unknown;
};

type RhDocument = {
  id: string;
  name: string;
  webUrl?: string;
  lastModifiedDateTime?: string;
  size?: number;
};

type FormValues = Record<string, FormDataEntryValue>;

const FILIALES: Record<string, string> = {
  "qj-58-nevers": "QJ 58 – Nevers",
  "qj-89-auxerre": "QJ 89 – Auxerre",
  "qj-31-toulouse": "QJ 31 – Toulouse",
  "qj-06-aix-en-provence": "QJ 06 – Aix-en-Provence",
};

function textValue(value: unknown): string {
  if (typeof value === "string") return value;
  if (typeof value === "number") return String(value);

  if (value && typeof value === "object") {
    const objectValue = value as Record<string, unknown>;
    return textValue(
      objectValue.title ??
        objectValue.Title ??
        objectValue.displayName ??
        objectValue.Label ??
        objectValue.value ??
        objectValue.Value ??
        "",
    );
  }

  return "";
}

function normalizeText(value: unknown): string {
  return textValue(value)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[–—-]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

function errorMessage(error: unknown, fallback: string): string {
  if (error instanceof Error) return error.message;
  return fallback;
}

function formatDate(value: unknown): string {
  const valueText = textValue(value);
  if (!valueText) return "Non renseignée";
  return new Date(valueText).toLocaleDateString("fr-FR");
}

function formatDateTime(value?: string): string {
  if (!value) return "Non renseignée";
  return new Date(value).toLocaleString("fr-FR");
}

function formatSize(value?: number): string {
  const size = Number(value ?? 0);
  if (!size) return "";
  if (size < 1024 * 1024) return `${Math.round(size / 1024)} Ko`;
  return `${(size / (1024 * 1024)).toFixed(1)} Mo`;
}

export default function FormationRhFilialePage() {
  const params = useParams<{ filiale: string }>();
  const rawSlug = params?.filiale;
  const slug = Array.isArray(rawSlug) ? rawSlug[0] : rawSlug;
  const filiale = FILIALES[slug ?? ""] ?? "";

  const [collaborators, setCollaborators] = useState<Collaborator[]>([]);
  const [selected, setSelected] = useState<Collaborator | null>(null);
  const [documents, setDocuments] = useState<RhDocument[]>([]);
  const [loading, setLoading] = useState(true);
  const [documentsLoading, setDocumentsLoading] = useState(false);
  const [error, setError] = useState("");
  const [uploading, setUploading] = useState(false);
  const [createFormOpen, setCreateFormOpen] = useState(false);
  const [savingCollaborator, setSavingCollaborator] = useState(false);
  const [editFormOpen, setEditFormOpen] = useState(false);
  const [savingEdit, setSavingEdit] = useState(false);
  const [movingDocument, setMovingDocument] = useState<RhDocument | null>(null);

  const visibleCollaborators = useMemo(() => {
    const wanted = normalizeText(filiale);

    return collaborators
      .filter((item) => normalizeText(item.QJ_Filiale) === wanted)
      .sort((a, b) =>
        textValue(a.Title).localeCompare(textValue(b.Title), "fr"),
      );
  }, [collaborators, filiale]);

  useEffect(() => {
    async function loadCollaborators() {
      setLoading(true);
      setError("");

      try {
        const response = await fetch("/api/equipe", {
          cache: "no-store",
        });
        const data = await response.json();

        if (!response.ok) {
          throw new Error(
            data?.error || "Impossible de charger les collaborateurs",
          );
        }

        setCollaborators(Array.isArray(data) ? data : []);
      } catch (error) {
        setError(
          errorMessage(error, "Erreur de chargement des collaborateurs"),
        );
      } finally {
        setLoading(false);
      }
    }

    if (filiale) {
      void loadCollaborators();
    } else {
      setLoading(false);
      setError("Filiale inconnue");
    }
  }, [filiale]);

  async function loadDocuments(collaborator: Collaborator) {
    setDocumentsLoading(true);
    setDocuments([]);

    try {
      const query = new URLSearchParams({
        filiale,
        collaborateur: textValue(collaborator.Title),
      });

      const response = await fetch(`/api/documents-rh?${query.toString()}`, {
        cache: "no-store",
      });
      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data?.error || "Impossible de charger les documents RH",
        );
      }

      setDocuments(
        Array.isArray(data.documents)
          ? data.documents
          : Array.isArray(data)
            ? data
            : [],
      );
    } catch (error) {
      window.alert(errorMessage(error, "Erreur de chargement des documents"));
    } finally {
      setDocumentsLoading(false);
    }
  }

  async function selectCollaborator(collaborator: Collaborator) {
    setSelected(collaborator);
    setEditFormOpen(false);
    await loadDocuments(collaborator);
  }

  async function handleCreateCollaborator(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const values = Object.fromEntries(
      new FormData(form).entries(),
    ) as FormValues;

    setSavingCollaborator(true);

    try {
      const response = await fetch("/api/equipe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: String(values.title ?? "").trim(),
          filiale,
          fonction: String(values.fonction ?? "").trim(),
          responsabilites: String(values.responsabilites ?? "").trim(),
          ordre: Number(values.ordre ?? 0),
          actif: true,
          dateEmbauche: String(values.dateEmbauche ?? "").trim(),
          niveauHabilitation: String(
            values.niveauHabilitation ?? "",
          ).trim(),
        }),
      });
      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data?.error || "Impossible de créer le collaborateur",
        );
      }

      window.alert("Collaborateur ajouté avec succès.");
      form.reset();
      setCreateFormOpen(false);
      window.location.reload();
    } catch (error) {
      window.alert(errorMessage(error, "Erreur de création du collaborateur"));
    } finally {
      setSavingCollaborator(false);
    }
  }

  async function handleEditCollaborator(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selected?.id) return;

    const values = Object.fromEntries(
      new FormData(event.currentTarget).entries(),
    ) as FormValues;

    setSavingEdit(true);

    try {
      const response = await fetch("/api/equipe", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: selected.id,
          title: String(values.title ?? "").trim(),
          filiale,
          fonction: String(values.fonction ?? "").trim(),
          responsabilites: String(values.responsabilites ?? "").trim(),
          ordre: Number(values.ordre ?? 0),
          actif: values.actif === "on",
          dateEmbauche: String(values.dateEmbauche ?? "").trim(),
          niveauHabilitation: String(
            values.niveauHabilitation ?? "",
          ).trim(),
        }),
      });
      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data?.error || "Impossible de modifier le collaborateur",
        );
      }

      window.alert("Fiche du collaborateur modifiée avec succès.");
      setEditFormOpen(false);
      window.location.reload();
    } catch (error) {
      window.alert(errorMessage(error, "Erreur de modification"));
    } finally {
      setSavingEdit(false);
    }
  }

  async function handleDeleteCollaborator() {
    if (!selected?.id) return;

    const confirmed = window.confirm(
      `Voulez-vous supprimer le collaborateur "${textValue(selected.Title)}" ?\n\nLes documents existants ne seront pas supprimés automatiquement.`,
    );

    if (!confirmed) return;

    try {
      const response = await fetch(
        `/api/equipe?id=${encodeURIComponent(selected.id)}`,
        { method: "DELETE" },
      );
      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data?.error || "Impossible de supprimer le collaborateur",
        );
      }

      window.alert("Collaborateur supprimé avec succès.");
      window.location.reload();
    } catch (error) {
      window.alert(errorMessage(error, "Erreur de suppression"));
    }
  }

  async function handleUpload(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selected) return;

    const form = event.currentTarget;
    const input = form.elements.namedItem("file") as HTMLInputElement | null;

    if (!input?.files || input.files.length === 0) {
      window.alert("Sélectionnez au moins un document.");
      return;
    }

    const formData = new FormData();
    formData.append("filiale", filiale);
    formData.append("collaborateur", textValue(selected.Title));

    Array.from(input.files).forEach((file) => {
      formData.append("file", file);
    });

    setUploading(true);

    try {
      const response = await fetch("/api/documents-rh", {
        method: "POST",
        body: formData,
      });
      const data = await response.json();

      if (!response.ok && response.status !== 207) {
        throw new Error(
          data?.error || "Téléversement impossible",
        );
      }

      form.reset();
      await loadDocuments(selected);
      window.alert("Document(s) ajouté(s) avec succès.");
    } catch (error) {
      window.alert(errorMessage(error, "Erreur de téléversement"));
    } finally {
      setUploading(false);
    }
  }

  async function handleRenameDocument(document: RhDocument) {
    const newName = window.prompt(
      "Nouveau nom du fichier :",
      document.name,
    )?.trim();

    if (!newName || newName === document.name) return;

    try {
      const response = await fetch("/api/documents-rh", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: document.id,
          name: newName,
        }),
      });
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data?.error || "Renommage impossible");
      }

      setDocuments((current) =>
        current.map((item) =>
          item.id === document.id
            ? { ...item, name: data?.name || newName }
            : item,
        ),
      );

      window.alert("Document renommé avec succès.");
    } catch (error) {
      window.alert(errorMessage(error, "Erreur de renommage"));
    }
  }

  async function handleDeleteDocument(document: RhDocument) {
    const confirmed = window.confirm(
      `Voulez-vous supprimer "${document.name}" ?`,
    );

    if (!confirmed) return;

    try {
      const response = await fetch(
        `/api/documents-rh?id=${encodeURIComponent(document.id)}`,
        { method: "DELETE" },
      );
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data?.error || "Suppression impossible");
      }

      setDocuments((current) =>
        current.filter((item) => item.id !== document.id),
      );

      window.alert("Document supprimé avec succès.");
    } catch (error) {
      window.alert(errorMessage(error, "Erreur de suppression"));
    }
  }

  function handleMoved() {
    setMovingDocument(null);
    if (selected) void loadDocuments(selected);
  }

  return (
    <main
      style={{
        minHeight: "100vh",
        padding: 32,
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
          flexWrap: "wrap",
          marginBottom: 24,
        }}
      >
        <div>
          <div style={{ color: "#596579", fontSize: 13 }}>
            QUALIJURIS SMQE / Formation & RH
          </div>
          <h1 style={{ margin: "6px 0", color: "#123b66" }}>
            {filiale}
          </h1>
          <p style={{ margin: 0, color: "#596579" }}>
            Collaborateurs et documents RH de la filiale.
          </p>
        </div>

        <div style={{ display: "flex", gap: 12 }}>
          <Link
            href="/formation-rh"
            style={{
              color: "#1d4ed8",
              textDecoration: "none",
              fontWeight: 600,
            }}
          >
            Choisir une autre filiale
          </Link>
          <Link
            href="/"
            style={{
              color: "#1d4ed8",
              textDecoration: "none",
              fontWeight: 600,
            }}
          >
            Accueil
          </Link>
        </div>
      </div>

      <section
        style={{
          padding: 20,
          background: "#ffffff",
          borderRadius: 12,
          boxShadow: "0 4px 16px rgba(15, 23, 42, 0.08)",
        }}
      >
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            gap: 16,
            flexWrap: "wrap",
          }}
        >
          <h2 style={{ marginTop: 0, color: "#123b66" }}>
            Collaborateurs
          </h2>
          <button
            type="button"
            onClick={() => setCreateFormOpen((current) => !current)}
            style={{
              padding: "10px 16px",
              border: "none",
              borderRadius: 8,
              background: "#1d4ed8",
              color: "#ffffff",
              cursor: "pointer",
              fontWeight: 600,
            }}
          >
            {createFormOpen
              ? "Fermer le formulaire"
              : "+ Ajouter un collaborateur"}
          </button>
        </div>

        {createFormOpen && (
          <form
            onSubmit={handleCreateCollaborator}
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
              gap: 14,
              padding: 16,
              marginBottom: 18,
              background: "#f4f8fb",
              borderRadius: 10,
            }}
          >
            <label style={{ display: "grid", gap: 6 }}>
              <span>Nom et prénom</span>
              <input name="title" required style={inputStyle} />
            </label>
            <label style={{ display: "grid", gap: 6 }}>
              <span>Fonction</span>
              <input name="fonction" required style={inputStyle} />
            </label>
            <label style={{ display: "grid", gap: 6 }}>
              <span>Date d’embauche</span>
              <input type="date" name="dateEmbauche" style={inputStyle} />
            </label>
            <label style={{ display: "grid", gap: 6 }}>
              <span>Niveau d’habilitation</span>
              <input name="niveauHabilitation" style={inputStyle} />
            </label>
            <label style={{ display: "grid", gap: 6 }}>
              <span>Ordre</span>
              <input
                type="number"
                name="ordre"
                min="0"
                defaultValue={visibleCollaborators.length + 1}
                required
                style={inputStyle}
              />
            </label>
            <label style={{ display: "grid", gap: 6, gridColumn: "1 / -1" }}>
              <span>Responsabilités</span>
              <textarea name="responsabilites" rows={3} style={inputStyle} />
            </label>
            <div style={{ gridColumn: "1 / -1", textAlign: "right" }}>
              <button
                type="submit"
                disabled={savingCollaborator}
                style={primaryButtonStyle}
              >
                {savingCollaborator ? "Enregistrement..." : "Créer le collaborateur"}
              </button>
            </div>
          </form>
        )}

        {loading && <p>Chargement...</p>}
        {!loading && error && <p style={{ color: "#b42318" }}>{error}</p>}

        {!loading && !error && visibleCollaborators.length === 0 && (
          <p style={{ color: "#596579" }}>
            Aucun collaborateur trouvé pour cette filiale.
          </p>
        )}

        {!loading && !error && visibleCollaborators.length > 0 && (
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))",
              gap: 14,
            }}
          >
            {visibleCollaborators.map((collaborator) => (
              <button
                key={collaborator.id}
                type="button"
                onClick={() => void selectCollaborator(collaborator)}
                style={{
                  padding: 16,
                  textAlign: "left",
                  border: "1px solid #d8e2eb",
                  borderRadius: 10,
                  background:
                    selected?.id === collaborator.id ? "#eef4ff" : "#ffffff",
                  cursor: "pointer",
                }}
              >
                <strong style={{ color: "#123b66" }}>
                  {textValue(collaborator.Title)}
                </strong>
                <div style={{ marginTop: 6, color: "#596579" }}>
                  {textValue(collaborator.QJ_Fonction) || "Fonction non renseignée"}
                </div>
              </button>
            ))}
          </div>
        )}
      </section>

      {selected && (
        <section
          style={{
            marginTop: 20,
            padding: 20,
            background: "#ffffff",
            borderRadius: 12,
            boxShadow: "0 4px 16px rgba(15, 23, 42, 0.08)",
          }}
        >
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              gap: 16,
              flexWrap: "wrap",
            }}
          >
            <div>
              <h2 style={{ marginTop: 0, color: "#123b66" }}>
                {textValue(selected.Title)}
              </h2>
              <p style={{ color: "#596579" }}>
                {textValue(selected.QJ_Fonction) || "Fonction non renseignée"}
              </p>
            </div>

            <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
              <button
                type="button"
                onClick={() => setEditFormOpen((current) => !current)}
                style={warningButtonStyle}
              >
                {editFormOpen ? "Fermer la modification" : "Modifier la fiche"}
              </button>
              <button
                type="button"
                onClick={() => void handleDeleteCollaborator()}
                style={dangerButtonStyle}
              >
                Supprimer
              </button>
              <button
                type="button"
                onClick={() => setSelected(null)}
                style={secondaryButtonStyle}
              >
                Fermer
              </button>
            </div>
          </div>

          {editFormOpen && (
            <form
              onSubmit={handleEditCollaborator}
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
                gap: 14,
                padding: 16,
                marginBottom: 20,
                background: "#fff7ed",
                borderRadius: 10,
              }}
            >
              <label style={{ display: "grid", gap: 6 }}>
                <span>Nom et prénom</span>
                <input
                  name="title"
                  defaultValue={textValue(selected.Title)}
                  required
                  style={inputStyle}
                />
              </label>
              <label style={{ display: "grid", gap: 6 }}>
                <span>Fonction</span>
                <input
                  name="fonction"
                  defaultValue={textValue(selected.QJ_Fonction)}
                  required
                  style={inputStyle}
                />
              </label>
              <label style={{ display: "grid", gap: 6 }}>
                <span>Date d’embauche</span>
                <input
                  type="date"
                  name="dateEmbauche"
                  defaultValue={textValue(selected.QJ_DateEmbauche).slice(0, 10)}
                  style={inputStyle}
                />
              </label>
              <label style={{ display: "grid", gap: 6 }}>
                <span>Niveau d’habilitation</span>
                <input
                  name="niveauHabilitation"
                  defaultValue={textValue(selected.QJ_NiveauHabilitation)}
                  style={inputStyle}
                />
              </label>
              <label style={{ display: "grid", gap: 6 }}>
                <span>Ordre</span>
                <input
                  type="number"
                  name="ordre"
                  min="0"
                  defaultValue={textValue(selected.QJ_Ordre) || "0"}
                  required
                  style={inputStyle}
                />
              </label>
              <label style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <input
                  type="checkbox"
                  name="actif"
                  defaultChecked={
                    textValue(selected.QJ_Actif).toLowerCase() !== "false"
                  }
                />
                Collaborateur actif
              </label>
              <label style={{ display: "grid", gap: 6, gridColumn: "1 / -1" }}>
                <span>Responsabilités</span>
                <textarea
                  name="responsabilites"
                  rows={3}
                  defaultValue={textValue(selected.QJ_Responsabilites)}
                  style={inputStyle}
                />
              </label>
              <div style={{ gridColumn: "1 / -1", textAlign: "right" }}>
                <button
                  type="submit"
                  disabled={savingEdit}
                  style={warningButtonStyle}
                >
                  {savingEdit ? "Enregistrement..." : "Enregistrer"}
                </button>
              </div>
            </form>
          )}

          <form
            onSubmit={handleUpload}
            style={{
              display: "flex",
              alignItems: "center",
              gap: 10,
              flexWrap: "wrap",
              padding: 14,
              marginBottom: 20,
              background: "#f4f8fb",
              borderRadius: 8,
            }}
          >
            <input type="file" name="file" multiple required />
            <button type="submit" disabled={uploading} style={primaryButtonStyle}>
              {uploading ? "Téléversement..." : "+ Ajouter un document"}
            </button>
          </form>

          <h3 style={{ color: "#123b66" }}>Documents du collaborateur</h3>

          {documentsLoading && <p>Chargement des documents...</p>}
          {!documentsLoading && documents.length === 0 && (
            <p style={{ color: "#596579" }}>Aucun document enregistré.</p>
          )}

          {!documentsLoading && documents.length > 0 && (
            <div style={{ overflowX: "auto" }}>
              <table
                style={{
                  width: "100%",
                  borderCollapse: "separate",
                  borderSpacing: "0 8px",
                }}
              >
                <thead>
                  <tr>
                    <th style={tableHeaderStyle}>Document</th>
                    <th style={tableHeaderStyle}>Taille</th>
                    <th style={tableHeaderStyle}>Dernière modification</th>
                    <th style={tableHeaderStyle}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {documents.map((document) => (
                    <tr key={document.id}>
                      <td style={tableCellStyle}>{document.name}</td>
                      <td style={tableCellStyle}>{formatSize(document.size)}</td>
                      <td style={tableCellStyle}>
                        {formatDateTime(document.lastModifiedDateTime)}
                      </td>
                      <td style={{ ...tableCellStyle, whiteSpace: "nowrap" }}>
                        {document.webUrl && (
                          <a
                            href={document.webUrl}
                            target="_blank"
                            rel="noreferrer"
                            style={{
                              marginRight: 8,
                              color: "#1d4ed8",
                              fontWeight: 600,
                            }}
                          >
                            Ouvrir
                          </a>
                        )}

                        <button
                          type="button"
                          onClick={() => setMovingDocument(document)}
                          style={{
                            marginRight: 8,
                            padding: "7px 10px",
                            border: "none",
                            borderRadius: 6,
                            background: "#16a34a",
                            color: "#ffffff",
                            cursor: "pointer",
                            fontWeight: 600,
                          }}
                        >
                          Déplacer
                        </button>

                        <button
                          type="button"
                          onClick={() => void handleRenameDocument(document)}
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
                          onClick={() => void handleDeleteDocument(document)}
                          style={dangerButtonStyle}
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
      )}

      {movingDocument && (
        <MoveDocumentDialog
          documentName={movingDocument.name}
          sourceLibrary="QJ_DocumentsRH"
          sourceDriveItemId={movingDocument.id}
          fields={{ QJ_Filiale: filiale }}
          onClose={() => setMovingDocument(null)}
          onMoved={handleMoved}
        />
      )}
    </main>
  );
}

const inputStyle = {
  padding: "10px 12px",
  borderRadius: 8,
  border: "1px solid #d8e2eb",
};

const primaryButtonStyle = {
  padding: "10px 16px",
  border: "none",
  borderRadius: 8,
  background: "#1d4ed8",
  color: "#ffffff",
  cursor: "pointer",
  fontWeight: 600,
};

const secondaryButtonStyle = {
  padding: "10px 14px",
  border: "none",
  borderRadius: 8,
  background: "#e8edf5",
  color: "#172033",
  cursor: "pointer",
  fontWeight: 600,
};

const warningButtonStyle = {
  padding: "10px 14px",
  border: "none",
  borderRadius: 8,
  background: "#d97706",
  color: "#ffffff",
  cursor: "pointer",
  fontWeight: 600,
};

const dangerButtonStyle = {
  padding: "7px 10px",
  border: "none",
  borderRadius: 6,
  background: "#b42318",
  color: "#ffffff",
  cursor: "pointer",
  fontWeight: 600,
};

const tableHeaderStyle = {
  padding: 8,
  textAlign: "left" as const,
};

const tableCellStyle = {
  padding: 8,
};