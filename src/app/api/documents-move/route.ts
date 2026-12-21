import { NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";

import { authOptions } from "@/auth";

const GRAPH_API = "https://graph.microsoft.com/v1.0";

const ALLOWED_LIBRARIES = new Set([
  "QJ_Documents",
  "QJ_DocumentsTravail",
  "QJ_DocumentsRH",
]);

type GraphItem = {
  id: string;
  name: string;
  file?: Record<string, unknown>;
  folder?: Record<string, unknown>;
  listItem?: {
    id?: string;
  };
};

type CopyMonitorResponse = {
  resourceId?: string;
  resourceLocation?: string;
  status?: string;
  statusDescription?: string;
  percentageComplete?: number;
  error?: {
    code?: string;
    message?: string;
  };
};

function cleanSegment(value: unknown, label: string) {
  const result = String(value ?? "").trim();

  if (!result) {
    throw new Error(`${label} est obligatoire`);
  }

  if (result.includes("..")) {
    throw new Error(`${label} contient une valeur interdite`);
  }

  return result.replace(/[\/\\:*?"<>|]/g, "-");
}

function cleanLibrary(value: unknown) {
  const library = String(value ?? "").trim();

  if (!ALLOWED_LIBRARIES.has(library)) {
    throw new Error("Bibliothèque non autorisée");
  }

  return library;
}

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

async function getLibrary(
  accessToken: string,
  displayName: string,
) {
  const filter = encodeURIComponent(
    `displayName eq '${displayName}'`,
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
    throw new Error(
      `Bibliothèque introuvable : ${displayName}`,
    );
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
    throw new Error(
      `Lecteur introuvable pour ${displayName}`,
    );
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
) {
  const endpoint =
    parentId === "root"
      ? `${GRAPH_API}/drives/${driveId}/root/children`
      : `${GRAPH_API}/drives/${driveId}/items/${parentId}/children`;

  const response = await fetch(
    `${endpoint}?$select=id,name,file,folder,listItem&$top=200`,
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

  return (data.value ?? []) as GraphItem[];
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
      (item) =>
        item.name === segment &&
        Boolean(item.folder),
    );

    if (!folder) {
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
          name: segment,
          folder: {},
          "@microsoft.graph.conflictBehavior": "fail",
        }),
      });

      if (response.ok) {
        folder = (await response.json()) as GraphItem;
      } else {
        const refreshed = await getChildren(
          accessToken,
          driveId,
          parentId,
        );

        folder = refreshed.find(
          (item) =>
            item.name === segment &&
            Boolean(item.folder),
        );
      }
    }

    if (!folder) {
      throw new Error(
        `Impossible de créer ou de trouver le dossier ${segment}`,
      );
    }

    parentId = folder.id;
  }

  return parentId;
}

async function wait(milliseconds: number) {
  await new Promise((resolve) =>
    setTimeout(resolve, milliseconds),
  );
}

async function copyFile(
  accessToken: string,
  sourceDriveId: string,
  sourceItemId: string,
  targetDriveId: string,
  targetFolderId: string,
  name: string,
) {
  const response = await fetch(
    `${GRAPH_API}/drives/${sourceDriveId}/items/${encodeURIComponent(sourceItemId)}/copy`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        Accept: "application/json",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        parentReference: {
          driveId: targetDriveId,
          id: targetFolderId,
        },
        name,
      }),
    },
  );

  if (response.status !== 202) {
    throw new Error(await response.text());
  }

  const monitorUrl = response.headers.get("Location");

  if (!monitorUrl) {
    throw new Error(
      "URL de suivi de la copie manquante",
    );
  }

  for (let attempt = 0; attempt < 30; attempt += 1) {
    await wait(1000);

    const monitorResponse = await fetch(
      monitorUrl,
      {
        cache: "no-store",
        signal: AbortSignal.timeout(5000),
      },
    );

    const monitorText = await monitorResponse.text();

    console.log("Suivi copie Graph :", {
      tentative: attempt + 1,
      httpStatus: monitorResponse.status,
      contenu: monitorText.slice(0, 1000),
    });

    if (!monitorResponse.ok && monitorResponse.status !== 202) {
      throw new Error(monitorText);
    }

    let copied: CopyMonitorResponse;

    try {
      copied = JSON.parse(monitorText) as CopyMonitorResponse;
    } catch {
      throw new Error(
        `Réponse invalide du suivi Graph : ${monitorText.slice(0, 500)}`,
      );
    }

    const copyStatus = String(
      copied.status ?? "",
    ).toLowerCase();

    if (copyStatus === "failed") {
      throw new Error(
        copied.error?.message ||
          copied.statusDescription ||
          "La copie SharePoint a échoué.",
      );
    }

    if (copyStatus === "completed") {
      if (!copied.resourceId) {
        throw new Error(
          "La copie est terminée, mais l'identifiant du fichier copié est absent.",
        );
      }

      return String(copied.resourceId);
    }

    console.log("Copie encore en cours :", {
      statut: copied.status,
      progression: copied.percentageComplete,
    });
  }

  throw new Error(
    "Délai dépassé pendant la copie",
  );
}

async function updateFields(
  accessToken: string,
  targetListId: string,
  targetDriveId: string,
  targetItemId: string,
  fields: Record<string, unknown>,
) {
  if (Object.keys(fields).length === 0) {
    return;
  }

  const itemResponse = await fetch(
    `${GRAPH_API}/drives/${targetDriveId}/items/${encodeURIComponent(targetItemId)}?$expand=listItem`,
    {
      headers: {
        Authorization: `Bearer ${accessToken}`,
        Accept: "application/json",
      },
      cache: "no-store",
    },
  );

  if (!itemResponse.ok) {
    throw new Error(await itemResponse.text());
  }

  const item = await itemResponse.json();
  const listItemId = item.listItem?.id;

  if (!listItemId) {
    throw new Error(
      "Élément de liste cible introuvable",
    );
  }

  const fieldsResponse = await fetch(
    `${GRAPH_API}/sites/root/lists/${targetListId}/items/${listItemId}/fields`,
    {
      method: "PATCH",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        Accept: "application/json",
        "Content-Type": "application/json",
      },
      body: JSON.stringify(fields),
    },
  );

  if (!fieldsResponse.ok) {
    throw new Error(await fieldsResponse.text());
  }
}

export async function POST(request: Request) {
  try {
    const accessToken = await getAccessToken();
    const body = await request.json();

    const sourceLibrary = cleanLibrary(
      body.sourceLibrary,
    );

    const destinationLibrary = cleanLibrary(
      body.destinationLibrary,
    );

    const sourceDriveItemId = cleanSegment(
      body.sourceDriveItemId,
      "Le fichier source",
    );

    const name = cleanSegment(
      body.name,
      "Le nom du fichier",
    );

    const destinationPath = Array.isArray(
      body.destinationPath,
    )
      ? body.destinationPath.map(
          (segment: unknown) =>
            cleanSegment(
              segment,
              "Le dossier cible",
            ),
        )
      : [];

    if (destinationPath.length === 0) {
      throw new Error(
        "Le dossier cible est obligatoire",
      );
    }

    const source = await getLibrary(
      accessToken,
      sourceLibrary,
    );

    const destination = await getLibrary(
      accessToken,
      destinationLibrary,
    );

    const targetFolderId =
      await ensureFolderPath(
        accessToken,
        destination.driveId,
        destinationPath,
      );

    const copiedItemId = await copyFile(
      accessToken,
      source.driveId,
      sourceDriveItemId,
      destination.driveId,
      targetFolderId,
      name,
    );

    const fields =
      body.fields &&
      typeof body.fields === "object"
        ? (body.fields as Record<string, unknown>)
        : {};

    await updateFields(
      accessToken,
      destination.listId,
      destination.driveId,
      copiedItemId,
      fields,
    );

    const deleteResponse = await fetch(
      `${GRAPH_API}/drives/${source.driveId}/items/${encodeURIComponent(
        sourceDriveItemId,
      )}`,
      {
        method: "DELETE",
        headers: {
          Authorization: `Bearer ${accessToken}`,
          Accept: "application/json",
          "If-Match": "*",
        },
      },
    );

    if (!deleteResponse.ok) {
      throw new Error(
        "Le document a été copié, mais l’original n’a pas pu être supprimé",
      );
    }

    return NextResponse.json({
      message: "Document déplacé avec succès",
      copiedItemId,
    });
  } catch (error) {
    const errorMessage = error instanceof Error
      ? error.message
      : "Erreur de déplacement";

    return NextResponse.json(
      { error: errorMessage },
      { status: 500 },
    );
  }
}