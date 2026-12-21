"use client";

import {
  useEffect,
  useMemo,
  useState,
} from "react";

import type { FormEvent } from "react";

type Collaborator = {
  id: string;
  Title?: unknown;
  QJ_Filiale?: unknown;
  Filiale?: unknown;
  fields?: Record<string, unknown>;
};

type MoveDocumentDialogProps = {
  documentName: string;
  sourceLibrary: string;
  sourceDriveItemId: string;
  fields?: Record<string, unknown>;
  onClose: () => void;
  onMoved: () => void;
};

const filiales = [
  "QJ 58 – Nevers",
  "QJ 89 – Auxerre",
  "QJ 31 – Toulouse",
  "QJ 06 – Aix-en-Provence",
];

function textValue(value: unknown): string {
  if (typeof value === "string") {
    return value;
  }

  if (typeof value === "number") {
    return String(value);
  }

  if (value && typeof value === "object") {
    const objectValue = value as Record<
      string,
      unknown
    >;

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

function normalizeFiliale(value: unknown): string {
  return textValue(value)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[–—-]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

export default function MoveDocumentDialog({
  documentName,
  sourceLibrary,
  sourceDriveItemId,
  fields = {},
  onClose,
  onMoved,
}: MoveDocumentDialogProps) {
  const [
    destinationLibrary,
    setDestinationLibrary,
  ] = useState("QJ_DocumentsTravail");

  const [year, setYear] = useState(
    String(new Date().getFullYear()),
  );

  const [
    documentationFolder,
    setDocumentationFolder,
  ] = useState("");

  const [filiale, setFiliale] = useState(
    filiales[0],
  );

  const [
    collaborators,
    setCollaborators,
  ] = useState<Collaborator[]>([]);

  const [
    collaborateur,
    setCollaborateur,
  ] = useState("");

  const [
    loadingCollaborators,
    setLoadingCollaborators,
  ] = useState(false);

  const [moving, setMoving] = useState(false);

  const years = useMemo(
    () =>
      Array.from(
        { length: 11 },
        (_, index) =>
          String(
            new Date().getFullYear() - 5 + index,
          ),
      ),
    [],
  );

  useEffect(() => {
    if (
      destinationLibrary !== "QJ_DocumentsRH"
    ) {
      setCollaborators([]);
      setCollaborateur("");
      setLoadingCollaborators(false);
      return;
    }

    let cancelled = false;

    async function loadCollaborators() {
      setLoadingCollaborators(true);

      try {
        const response = await fetch(
          "/api/equipe",
          {
            cache: "no-store",
          },
        );

        const data = await response.json();

        if (!response.ok) {
          throw new Error(
            data?.error ||
              "Impossible de charger les collaborateurs",
          );
        }

        const values = (
          Array.isArray(data)
            ? data
            : data?.collaborateurs ??
              data?.items ??
              data?.value ??
              []
        ) as Collaborator[];

        const selectedFiliale =
          normalizeFiliale(filiale);

        const filteredValues = values.filter(
          (item) => {
            const itemFiliale =
              normalizeFiliale(
                item.QJ_Filiale ??
                  item.Filiale ??
                  item.fields?.QJ_Filiale ??
                  item.fields?.Filiale ??
                  "",
              );

            return (
              itemFiliale === selectedFiliale
            );
          },
        );

        filteredValues.sort((first, second) =>
          textValue(first.Title).localeCompare(
            textValue(second.Title),
            "fr",
          ),
        );

        if (!cancelled) {
          setCollaborators(filteredValues);
        }
      } catch (error) {
        if (!cancelled) {
          setCollaborators([]);

          window.alert(
            error instanceof Error
              ? error.message
              : "Impossible de charger les collaborateurs",
          );
        }
      } finally {
        if (!cancelled) {
          setLoadingCollaborators(false);
        }
      }
    }

    void loadCollaborators();

    return () => {
      cancelled = true;
    };
  }, [destinationLibrary, filiale]);

  const destinationPath =
    destinationLibrary ===
    "QJ_DocumentsTravail"
      ? ["Documents de travail", year]
      : destinationLibrary ===
          "QJ_DocumentsRH"
        ? [
            "Formation RH",
            filiale,
            collaborateur,
          ].filter(Boolean)
        : documentationFolder
            .split("/")
            .map((item) => item.trim())
            .filter(Boolean);

  async function handleSubmit(
    event: FormEvent<HTMLFormElement>,
  ) {
    event.preventDefault();

    if (sourceLibrary === destinationLibrary) {
      window.alert(
        "La bibliothèque source et la bibliothèque cible doivent être différentes.",
      );
      return;
    }

    if (destinationPath.length === 0) {
      window.alert(
        "Sélectionnez une destination.",
      );
      return;
    }

    if (
      destinationLibrary === "QJ_DocumentsRH" &&
      !collaborateur
    ) {
      window.alert(
        "Sélectionnez un collaborateur.",
      );
      return;
    }

    setMoving(true);

    try {
      const response = await fetch(
        "/api/documents-move",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            sourceLibrary,
            sourceDriveItemId,
            destinationLibrary,
            destinationPath,
            name: documentName,
            fields,
          }),
        },
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data?.error ||
            "Déplacement impossible",
        );
      }

      window.alert(
        "Document déplacé avec succès.",
      );

      onMoved();
    } catch (error) {
      window.alert(
        error instanceof Error
          ? error.message
          : "Erreur de déplacement",
      );
    } finally {
      setMoving(false);
    }
  }

  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 1000,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: 20,
        background:
          "rgba(15, 23, 42, 0.55)",
      }}
    >
      <form
        onSubmit={handleSubmit}
        style={{
          width: "min(560px, 100%)",
          padding: 24,
          borderRadius: 12,
          background: "#ffffff",
          color: "#172033",
          boxShadow:
            "0 12px 40px rgba(15, 23, 42, 0.25)",
        }}
      >
        <h2
          style={{
            marginTop: 0,
            color: "#123b66",
          }}
        >
          Déplacer le document
        </h2>

        <p style={{ color: "#596579" }}>
          {documentName}
        </p>

        <label
          style={{
            display: "grid",
            gap: 6,
            marginTop: 14,
          }}
        >
          Bibliothèque de destination

          <select
            value={destinationLibrary}
            onChange={(event) =>
              setDestinationLibrary(
                event.target.value,
              )
            }
            style={{
              padding: "10px 12px",
              borderRadius: 8,
              border: "1px solid #d8e2eb",
            }}
          >
            <option value="QJ_Documents">
              Documentation
            </option>

            <option value="QJ_DocumentsTravail">
              Documents de travail
            </option>

            <option value="QJ_DocumentsRH">
              Formation &amp; RH
            </option>
          </select>
        </label>

        {destinationLibrary ===
          "QJ_DocumentsTravail" && (
          <label
            style={{
              display: "grid",
              gap: 6,
              marginTop: 14,
            }}
          >
            Année

            <select
              value={year}
              onChange={(event) =>
                setYear(event.target.value)
              }
              style={{
                padding: "10px 12px",
                borderRadius: 8,
                border: "1px solid #d8e2eb",
              }}
            >
              {years.map((item) => (
                <option
                  key={item}
                  value={item}
                >
                  {item}
                </option>
              ))}
            </select>
          </label>
        )}

        {destinationLibrary ===
          "QJ_DocumentsRH" && (
          <>
            <label
              style={{
                display: "grid",
                gap: 6,
                marginTop: 14,
              }}
            >
              Filiale

              <select
                value={filiale}
                onChange={(event) => {
                  setFiliale(
                    event.target.value,
                  );
                  setCollaborateur("");
                }}
                style={{
                  padding: "10px 12px",
                  borderRadius: 8,
                  border: "1px solid #d8e2eb",
                }}
              >
                {filiales.map((item) => (
                  <option
                    key={item}
                    value={item}
                  >
                    {item}
                  </option>
                ))}
              </select>
            </label>

            <label
              style={{
                display: "grid",
                gap: 6,
                marginTop: 14,
              }}
            >
              Collaborateur

              <select
                value={collaborateur}
                onChange={(event) =>
                  setCollaborateur(
                    event.target.value,
                  )
                }
                disabled={
                  loadingCollaborators
                }
                style={{
                  padding: "10px 12px",
                  borderRadius: 8,
                  border: "1px solid #d8e2eb",
                }}
              >
                <option value="">
                  {loadingCollaborators
                    ? "Chargement..."
                    : collaborators.length === 0
                      ? "Aucun collaborateur trouvé"
                      : "Sélectionner un collaborateur"}
                </option>

                {collaborators.map((item) => {
                  const name = textValue(
                    item.Title,
                  );

                  return (
                    <option
                      key={item.id}
                      value={name}
                    >
                      {name}
                    </option>
                  );
                })}
              </select>
            </label>
          </>
        )}

        {destinationLibrary ===
          "QJ_Documents" && (
          <label
            style={{
              display: "grid",
              gap: 6,
              marginTop: 14,
            }}
          >
            Dossier cible

            <input
              value={documentationFolder}
              onChange={(event) =>
                setDocumentationFolder(
                  event.target.value,
                )
              }
              placeholder="Exemple : Procédures"
              required
              style={{
                padding: "10px 12px",
                borderRadius: 8,
                border: "1px solid #d8e2eb",
              }}
            />
          </label>
        )}

        <div
          style={{
            display: "flex",
            justifyContent: "flex-end",
            gap: 10,
            marginTop: 24,
          }}
        >
          <button
            type="button"
            onClick={onClose}
            style={{
              padding: "10px 16px",
              border: "none",
              borderRadius: 8,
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
            disabled={
              moving ||
              (destinationLibrary ===
                "QJ_DocumentsRH" &&
                !collaborateur)
            }
            style={{
              padding: "10px 16px",
              border: "none",
              borderRadius: 8,
              background:
                moving ||
                (destinationLibrary ===
                  "QJ_DocumentsRH" &&
                  !collaborateur)
                  ? "#94a3b8"
                  : "#1d4ed8",
              color: "#ffffff",
              cursor:
                moving ||
                (destinationLibrary ===
                  "QJ_DocumentsRH" &&
                  !collaborateur)
                  ? "not-allowed"
                  : "pointer",
              fontWeight: 600,
            }}
          >
            {moving
              ? "Déplacement..."
              : "Déplacer le document"}
          </button>
        </div>
      </form>
    </div>
  );
}