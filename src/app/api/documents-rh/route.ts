import { NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/auth";

const GRAPH_API = "https://graph.microsoft.com/v1.0";
const ROOT_FOLDER = "Formation RH";

type GraphItem = {
  id: string;
  name: string;
  webUrl?: string;
  lastModifiedDateTime?: string;
  size?: number;
  folder?: Record<string, unknown>;
  file?: Record<string, unknown>;
};

async function getAccessToken() {
  const session = await getServerSession(authOptions);
  if (!session) throw new Error("Utilisateur non authentifié");

  const accessToken = (session as { accessToken?: string }).accessToken;
  if (!accessToken) throw new Error("Jeton Microsoft absent");
  return accessToken;
}

async function getDocumentsDriveId(accessToken: string) {
  const listResponse = await fetch(
    `${GRAPH_API}/sites/root/lists?$filter=displayName eq 'QJ_DocumentsRH'&$select=id,displayName`,
    {
      headers: {
        Authorization: `Bearer ${accessToken}`,
        Accept: "application/json",
      },
      cache: "no-store",
    },
  );

  if (!listResponse.ok) throw new Error(await listResponse.text());
  const listData = await listResponse.json();
  const libraryId = listData.value?.[0]?.id;
  if (!libraryId) throw new Error("Bibliothèque QJ_Documents introuvable");

  const driveResponse = await fetch(
    `${GRAPH_API}/sites/root/lists/${libraryId}/drive`,
    {
      headers: {
        Authorization: `Bearer ${accessToken}`,
        Accept: "application/json",
      },
      cache: "no-store",
    },
  );

  if (!driveResponse.ok) throw new Error(await driveResponse.text());
  const drive = await driveResponse.json();
  if (!drive.id) throw new Error("Lecteur SharePoint introuvable");
  return String(drive.id);
}

function required(value: unknown, label: string) {
  const result = String(value ?? "").trim();
  if (!result) throw new Error(`${label} est obligatoire`);
  return result;
}

function folderSegment(value: string) {
  return value.replace(/[\\/:*?"<>|]/g, "-").trim();
}

async function getChildren(
  accessToken: string,
  driveId: string,
  parentId: string,
) {
  const endpoint =
    parentId === "root"
      ? `${GRAPH_API}/drives/${driveId}/root/children`
      : `${GRAPH_API}/drives/${driveId}/items/${parentId}/children`;

  const response = await fetch(
    `${endpoint}?$select=id,name,webUrl,lastModifiedDateTime,size,folder,file&$top=200`,
    {
      headers: {
        Authorization: `Bearer ${accessToken}`,
        Accept: "application/json",
      },
      cache: "no-store",
    },
  );

  if (!response.ok) throw new Error(await response.text());
  const data = await response.json();
  return (data.value ?? []) as GraphItem[];
}

async function createFolder(
  accessToken: string,
  driveId: string,
  parentId: string,
  name: string,
) {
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

  if (!response.ok) throw new Error(await response.text());
  return (await response.json()) as GraphItem;
}

async function ensureFolderPath(
  accessToken: string,
  driveId: string,
  segments: string[],
) {
  let parentId = "root";

  for (const segment of segments) {
    const children = await getChildren(
      accessToken,
      driveId,
      parentId,
    );

    let folder = children.find(
      (item) => item.name === segment && Boolean(item.folder),
    );

    if (!folder) {
      try {
        folder = await createFolder(
          accessToken,
          driveId,
          parentId,
          segment,
        );
      } catch {
        const refreshed = await getChildren(
          accessToken,
          driveId,
          parentId,
        );
        folder = refreshed.find(
          (item) => item.name === segment && Boolean(item.folder),
        );
        if (!folder) {
          throw new Error(`Impossible de créer le dossier ${segment}`);
        }
      }
    }

    parentId = folder.id;
  }

  return parentId;
}

function getPath(request: Request) {
  const url = new URL(request.url);
  const filiale = folderSegment(
    required(url.searchParams.get("filiale"), "La filiale"),
  );
  const collaborateur = folderSegment(
    required(
      url.searchParams.get("collaborateur"),
      "Le collaborateur",
    ),
  );
  return { filiale, collaborateur };
}

export async function GET(request: Request) {
  try {
    const accessToken = await getAccessToken();
    const driveId = await getDocumentsDriveId(accessToken);
    const { filiale, collaborateur } = getPath(request);

    const folderId = await ensureFolderPath(
      accessToken,
      driveId,
      [ROOT_FOLDER, filiale, collaborateur],
    );

    const children = await getChildren(
      accessToken,
      driveId,
      folderId,
    );

    return NextResponse.json({
      documents: children
        .filter((item) => Boolean(item.file))
        .map((item) => ({
          id: item.id,
          name: item.name,
          webUrl: item.webUrl ?? "",
          lastModifiedDateTime: item.lastModifiedDateTime ?? "",
          size: item.size ?? 0,
        })),
    });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Erreur de chargement des documents RH",
      },
      { status: 500 },
    );
  }
}

export async function POST(request: Request) {
  try {
    const accessToken = await getAccessToken();
    const driveId = await getDocumentsDriveId(accessToken);
    const formData = await request.formData();

    const filiale = folderSegment(
      required(formData.get("filiale"), "La filiale"),
    );
    const collaborateur = folderSegment(
      required(
        formData.get("collaborateur"),
        "Le collaborateur",
      ),
    );

    const files = formData
      .getAll("file")
      .filter(
        (value): value is File =>
          value instanceof File && value.size > 0,
      );

    if (files.length === 0) {
      return NextResponse.json(
        { error: "Aucun fichier sélectionné" },
        { status: 400 },
      );
    }

    const folderId = await ensureFolderPath(
      accessToken,
      driveId,
      [ROOT_FOLDER, filiale, collaborateur],
    );

    const uploaded: string[] = [];
    const failed: Array<{ name: string; error: string }> = [];

    for (const file of files) {
      const fileName = file.name.replace(/[\\/:*?"<>|]/g, "-");

      try {
        const response = await fetch(
          `${GRAPH_API}/drives/${driveId}/items/${folderId}:/${encodeURIComponent(fileName)}:/content?@microsoft.graph.conflictBehavior=rename`,
          {
            method: "PUT",
            headers: {
              Authorization: `Bearer ${accessToken}`,
              "Content-Type": file.type || "application/octet-stream",
            },
            body: await file.arrayBuffer(),
          },
        );

        if (!response.ok) throw new Error(await response.text());
        uploaded.push(fileName);
      } catch (error) {
        failed.push({
          name: fileName,
          error:
            error instanceof Error ? error.message : "Erreur inconnue",
        });
      }
    }

    return NextResponse.json(
      { uploaded, failed },
      { status: failed.length > 0 ? 207 : 201 },
    );
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Erreur de téléversement RH",
      },
      { status: 500 },
    );
  }
}

export async function PATCH(request: Request) {
  try {
    const accessToken = await getAccessToken();
    const driveId = await getDocumentsDriveId(accessToken);
    const body = await request.json();

    const id = String(body.id ?? "").trim();
    const name = String(body.name ?? "").trim();

    if (!id) {
      return NextResponse.json(
        { error: "Identifiant du document manquant" },
        { status: 400 },
      );
    }

    if (!name) {
      return NextResponse.json(
        { error: "Le nouveau nom est obligatoire" },
        { status: 400 },
      );
    }

    const safeName = name.replace(/[\\/:*?"<>|]/g, "-");

    const response = await fetch(
      `${GRAPH_API}/drives/${driveId}/items/${encodeURIComponent(id)}`,
      {
        method: "PATCH",
        headers: {
          Authorization: `Bearer ${accessToken}`,
          Accept: "application/json",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ name: safeName }),
      },
    );

    if (!response.ok) {
      return NextResponse.json(
        {
          error: "Impossible de renommer le document RH",
          details: await response.text(),
        },
        { status: response.status },
      );
    }

    return NextResponse.json({
      message: "Document RH renommé avec succès",
      name: safeName,
    });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Erreur de renommage RH",
      },
      { status: 500 },
    );
  }
}

export async function DELETE(request: Request) {
  try {
    const accessToken = await getAccessToken();
    const driveId = await getDocumentsDriveId(accessToken);
    const id = new URL(request.url).searchParams.get("id");

    if (!id) {
      return NextResponse.json(
        { error: "Identifiant du document manquant" },
        { status: 400 },
      );
    }

    const response = await fetch(
      `${GRAPH_API}/drives/${driveId}/items/${id}`,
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
        {
          error: "Impossible de supprimer le document RH",
          details: await response.text(),
        },
        { status: response.status },
      );
    }

    return NextResponse.json({
      message: "Document RH supprimé avec succès",
    });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Erreur de suppression RH",
      },
      { status: 500 },
    );
  }
}