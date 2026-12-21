import { NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";

import { authOptions } from "@/auth";

const GRAPH_API = "https://graph.microsoft.com/v1.0";
const LIBRARY_NAME = "QJ_DocumentsTravail";
const ROOT_FOLDER_NAME = "Documents de travail";

type DriveItem = {
  id: string;
  name: string;
  size?: number;
  webUrl?: string;
  lastModifiedDateTime?: string;
  file?: Record<string, unknown>;
  folder?: Record<string, unknown>;
};

async function getAccessToken() {
  const session = await getServerSession(authOptions);

  if (!session) {
    throw new Error("Utilisateur non authentifié");
  }

  const accessToken = (session as { accessToken?: string }).accessToken;

  if (!accessToken) {
    throw new Error("Jeton Microsoft absent");
  }

  return accessToken;
}

async function getDrive(accessToken: string) {
  const filter = encodeURIComponent(
    `displayName eq '${LIBRARY_NAME}'`,
  );

  const listResponse = await fetch(
    `${GRAPH_API}/sites/root/lists?$filter=${filter}&$select=id,displayName`,
    {
      headers: {
        Authorization: `Bearer ${accessToken}`,
        Accept: "application/json",
      },
      cache: "no-store",
    },
  );

  if (!listResponse.ok) {
    throw new Error(await listResponse.text());
  }

  const listData = await listResponse.json();
  const listId = listData.value?.[0]?.id;

  if (!listId) {
    throw new Error(`Bibliothèque introuvable : ${LIBRARY_NAME}`);
  }

  const driveResponse = await fetch(
    `${GRAPH_API}/sites/root/lists/${listId}/drive`,
    {
      headers: {
        Authorization: `Bearer ${accessToken}`,
        Accept: "application/json",
      },
      cache: "no-store",
    },
  );

  if (!driveResponse.ok) {
    throw new Error(await driveResponse.text());
  }

  const drive = await driveResponse.json();

  if (!drive.id) {
    throw new Error("Lecteur SharePoint introuvable");
  }

  return {
    listId: String(listId),
    driveId: String(drive.id),
  };
}

async function getChildren(
  accessToken: string,
  driveId: string,
  parentId: string,
): Promise<DriveItem[]> {
  const endpoint =
    parentId === "root"
      ? `${GRAPH_API}/drives/${driveId}/root/children`
      : `${GRAPH_API}/drives/${driveId}/items/${parentId}/children`;

  const response = await fetch(
    `${endpoint}?$select=id,name,size,webUrl,lastModifiedDateTime,file,folder&$top=200`,
    {
      headers: {
        Authorization: `Bearer ${accessToken}`,
        Accept: "application/json",
      },
      cache: "no-store",
    },
  );

  if (!response.ok) {
    throw new Error(await response.text());
  }

  const data = await response.json();
  return (data.value ?? []) as DriveItem[];
}

async function ensureFolder(
  accessToken: string,
  driveId: string,
  parentId: string,
  name: string,
) {
  const children = await getChildren(
    accessToken,
    driveId,
    parentId,
  );

  const existing = children.find(
    (item) => item.name === name && item.folder,
  );

  if (existing) {
    return existing.id;
  }

  const endpoint =
    parentId === "root"
      ? `${GRAPH_API}/drives/${driveId}/root/children`
      : `${GRAPH_API}/drives/${driveId}/items/${parentId}/children`;

  const response = await fetch(endpoint, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      Accept: "application/json",
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      name,
      folder: {},
      "@microsoft.graph.conflictBehavior": "fail",
    }),
  });

  if (response.ok) {
    const folder = await response.json();
    return String(folder.id);
  }

  const refreshed = await getChildren(
    accessToken,
    driveId,
    parentId,
  );

  const created = refreshed.find(
    (item) => item.name === name && item.folder,
  );

  if (!created) {
    throw new Error(`Impossible de créer le dossier ${name}`);
  }

  return created.id;
}

async function getYearFolder(
  accessToken: string,
  driveId: string,
  year: string,
) {
  const rootFolderId = await ensureFolder(
    accessToken,
    driveId,
    "root",
    ROOT_FOLDER_NAME,
  );

  return ensureFolder(
    accessToken,
    driveId,
    rootFolderId,
    year,
  );
}

function formValue(
  formData: FormData,
  name: string,
  fallback: string,
) {
  const value = formData.get(name);

  return typeof value === "string" && value.trim()
    ? value.trim()
    : fallback;
}

async function getListItemFields(
  accessToken: string,
  driveId: string,
  itemId: string,
) {
  const response = await fetch(
    `${GRAPH_API}/drives/${driveId}/items/${encodeURIComponent(itemId)}/listItem?$expand=fields`,
    {
      headers: {
        Authorization: `Bearer ${accessToken}`,
        Accept: "application/json",
      },
      cache: "no-store",
    },
  );

  if (!response.ok) {
    return {};
  }

  const data = await response.json();
  return data.fields ?? data.listItem?.fields ?? {};
}

export async function GET(request: Request) {
  try {
    const accessToken = await getAccessToken();
    const { driveId } = await getDrive(accessToken);
    const url = new URL(request.url);
    const year = url.searchParams.get("year") || String(new Date().getFullYear());
    const yearFolderId = await getYearFolder(
      accessToken,
      driveId,
      year,
    );
    const items = await getChildren(
      accessToken,
      driveId,
      yearFolderId,
    );

    const documents = await Promise.all(
      items
        .filter((item) => Boolean(item.file))
        .map(async (item) => {
          const fields = await getListItemFields(
            accessToken,
            driveId,
            item.id,
          );

          return {
            // Les champs SharePoint peuvent contenir un champ `id` ou
            // `name`. Les propriétés du drive doivent rester prioritaires,
            // car les boutons Ouvrir, Déplacer, Renommer et Supprimer
            // utilisent l’identifiant du drive item.
            ...fields,
            id: String(item.id),
            name: item.name,
            size: item.size ?? 0,
            webUrl: item.webUrl ?? "",
            lastModifiedDateTime:
              item.lastModifiedDateTime ?? "",
          };
        }),
    );

    return NextResponse.json({ documents });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Erreur de lecture des documents de travail",
      },
      { status: 500 },
    );
  }
}

export async function POST(request: Request) {
  try {
    const accessToken = await getAccessToken();
    const { driveId, listId } = await getDrive(accessToken);
    const formData = await request.formData();
    const year = formValue(
      formData,
      "year",
      String(new Date().getFullYear()),
    );
    const files = formData
      .getAll("file")
      .filter(
        (value): value is File =>
          value instanceof File && value.size > 0,
      );

    if (files.length === 0) {
      return NextResponse.json(
        { error: "Aucun fichier reçu" },
        { status: 400 },
      );
    }

    const yearFolderId = await getYearFolder(
      accessToken,
      driveId,
      year,
    );

    const results: Array<{
      name: string;
      success: boolean;
      error?: string;
    }> = [];

    for (const file of files) {
      const fileName = file.name.replace(
        /[\\/:*?"<>|]/g,
        "-",
      );

      try {
        const uploadResponse = await fetch(
          `${GRAPH_API}/drives/${driveId}/items/${yearFolderId}:/${encodeURIComponent(fileName)}:/content?@microsoft.graph.conflictBehavior=rename`,
          {
            method: "PUT",
            headers: {
              Authorization: `Bearer ${accessToken}`,
              "Content-Type":
                file.type || "application/octet-stream",
            },
            body: await file.arrayBuffer(),
          },
        );

        if (!uploadResponse.ok) {
          throw new Error(await uploadResponse.text());
        }

        const uploadedFile = await uploadResponse.json();
        const listItemResponse = await fetch(
          `${GRAPH_API}/drives/${driveId}/items/${uploadedFile.id}/listItem`,
          {
            headers: {
              Authorization: `Bearer ${accessToken}`,
              Accept: "application/json",
            },
            cache: "no-store",
          },
        );

        if (!listItemResponse.ok) {
          throw new Error(await listItemResponse.text());
        }

        const listItem = await listItemResponse.json();
        const rawDate = formValue(
          formData,
          "dateDocument",
          new Date().toISOString(),
        );
        const documentDate =
          rawDate.length === 10
            ? `${rawDate}T00:00:00Z`
            : rawDate;

        const metadata = {
          Title: fileName,
          QJ_Rubrique: formValue(
            formData,
            "rubrique",
            "Fournisseurs",
          ),
          QJ_Filiale: formValue(
            formData,
            "filiale",
            "Groupe QUALIJURIS",
          ),
          QJ_TypeDocument: formValue(
            formData,
            "typeDocument",
            "Récapitulatif fournisseurs",
          ),
          QJ_DateDocument: documentDate,
          QJ_Statut: formValue(
            formData,
            "statut",
            "Validé",
          ),
        };

        const metadataResponse = await fetch(
          `${GRAPH_API}/sites/root/lists/${listId}/items/${listItem.id}/fields`,
          {
            method: "PATCH",
            headers: {
              Authorization: `Bearer ${accessToken}`,
              Accept: "application/json",
              "Content-Type": "application/json",
            },
            body: JSON.stringify(metadata),
          },
        );

        if (!metadataResponse.ok) {
          throw new Error(
            `Fichier téléversé, mais métadonnées non enregistrées : ${await metadataResponse.text()}`,
          );
        }

        results.push({
          name: fileName,
          success: true,
        });
      } catch (error) {
        results.push({
          name: fileName,
          success: false,
          error:
            error instanceof Error
              ? error.message
              : "Erreur inconnue",
        });
      }
    }

    const uploaded = results.filter(
      (result) => result.success,
    );
    const failed = results.filter(
      (result) => !result.success,
    );

    return NextResponse.json(
      {
        message:
          failed.length === 0
            ? `${uploaded.length} document(s) téléversé(s) avec succès`
            : "Téléversement terminé avec certaines erreurs",
        uploaded,
        failed,
      },
      {
        status: failed.length > 0 ? 207 : 201,
      },
    );
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Erreur lors de l’envoi des documents",
      },
      { status: 500 },
    );
  }
}

export async function PUT(request: Request) {
  try {
    const accessToken = await getAccessToken();
    const { driveId } = await getDrive(accessToken);
    const body = await request.json();
    const id = String(body.id ?? "").trim();
    const name = String(body.name ?? "").trim();

    if (!id || !name) {
      return NextResponse.json(
        { error: "Identifiant et nom du document obligatoires" },
        { status: 400 },
      );
    }

    const response = await fetch(
      `${GRAPH_API}/drives/${driveId}/items/${encodeURIComponent(id)}`,
      {
        method: "PATCH",
        headers: {
          Authorization: `Bearer ${accessToken}`,
          Accept: "application/json",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ name }),
      },
    );

    if (!response.ok) {
      return NextResponse.json(
        { error: await response.text() },
        { status: response.status },
      );
    }

    return NextResponse.json({
      message: "Document renommé avec succès",
      name,
    });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Erreur de renommage",
      },
      { status: 500 },
    );
  }
}

export async function PATCH(request: Request) {
  return PUT(request);
}

export async function DELETE(request: Request) {
  try {
    const accessToken = await getAccessToken();
    const { driveId } = await getDrive(accessToken);
    const url = new URL(request.url);
    const id = String(url.searchParams.get("id") ?? "").trim();

    if (!id) {
      return NextResponse.json(
        { error: "Identifiant du document manquant" },
        { status: 400 },
      );
    }

    const response = await fetch(
      `${GRAPH_API}/drives/${driveId}/items/${encodeURIComponent(id)}`,
      {
        method: "DELETE",
        headers: {
          Authorization: `Bearer ${accessToken}`,
          Accept: "application/json",
          "If-Match": "*",
        },
      },
    );

    if (!response.ok) {
      return NextResponse.json(
        { error: await response.text() },
        { status: response.status },
      );
    }

    return NextResponse.json({
      message: "Document supprimé avec succès",
      id,
    });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Erreur de suppression",
      },
      { status: 500 },
    );
  }
}