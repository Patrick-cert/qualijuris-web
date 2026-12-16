 import { NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/auth";

const GRAPH_API = "https://graph.microsoft.com/v1.0";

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

async function getDocumentsLibraryId(accessToken: string) {
  const response = await fetch(
    `${GRAPH_API}/sites/root/lists?$filter=displayName eq 'QJ_Documents'&$select=id,displayName`,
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
  const libraryId = data.value?.[0]?.id;

  if (!libraryId) {
    throw new Error("La bibliothèque QJ_Documents est introuvable");
  }

  return libraryId;
}

export async function GET() {
  try {
    const accessToken = await getAccessToken();
    const libraryId = await getDocumentsLibraryId(accessToken);

    const response = await fetch(
      `${GRAPH_API}/sites/root/lists/${libraryId}/items?$expand=fields,driveItem&$top=100`,
      {
        headers: {
          Authorization: `Bearer ${accessToken}`,
          Accept: "application/json",
        },
        cache: "no-store",
      },
    );

    if (!response.ok) {
      return NextResponse.json(
        {
          error: "Impossible de lire les documents SharePoint",
          details: await response.text(),
        },
        { status: response.status },
      );
    }

    const data = await response.json();

    const documents = (data.value ?? [])
  .filter(
    (item: {
      driveItem?: {
        file?: unknown;
      };
    }) => Boolean(item.driveItem?.file),
  )
  .map(
    (item: {
      id: string;
      fields?: Record<string, unknown>;
      driveItem?: {
  id?: string;
  file?: unknown;
  webUrl?: string;
  lastModifiedDateTime?: string;
};
    }) => ({
      id: item.id,
      driveItemId: item.driveItem?.id ?? "",
      webUrl: item.driveItem?.webUrl ?? "",
      lastModifiedDateTime:
        item.driveItem?.lastModifiedDateTime ?? "",
      ...(item.fields ?? {}),
    }),
  );

    return NextResponse.json(documents);
  } catch (error) {
    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : "Erreur inconnue",
      },
      { status: 500 },
    );
  }
}
export async function POST(request: Request) {
  try {
    const accessToken = await getAccessToken();
    const libraryId = await getDocumentsLibraryId(accessToken);
    const formData = await request.formData();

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

    const formValue = (name: string, fallback: string) => {
      const value = formData.get(name);

      return typeof value === "string" && value.trim()
        ? value.trim()
        : fallback;
    };

    const rawDate = formValue(
      "dateDocument",
      new Date().toISOString(),
    );

    const documentDate =
      rawDate.length === 10
        ? `${rawDate}T00:00:00Z`
        : rawDate;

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

    if (!driveResponse.ok) {
      throw new Error(await driveResponse.text());
    }

    const drive = await driveResponse.json();

    const results: Array<{
      name: string;
      success: boolean;
      file?: unknown;
      error?: string;
    }> = [];

    for (const file of files) {
      const fileName = file.name.replace(/[\\/:*?"<>|]/g, "-");

      try {
        const uploadResponse = await fetch(
          `${GRAPH_API}/drives/${drive.id}/root:/${encodeURIComponent(
            fileName,
          )}:/content?@microsoft.graph.conflictBehavior=rename`,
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
          `${GRAPH_API}/drives/${drive.id}/items/${uploadedFile.id}/listItem`,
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

        const metadata = {
          Title: fileName,
          QJ_Rubrique: formValue(
            "rubrique",
            "Documentation",
          ),
          QJ_Filiale: formValue(
            "filiale",
            "Groupe QUALIJURIS",
          ),
          QJ_TypeDocument: formValue(
            "typeDocument",
            "Autre",
          ),
          QJ_ResponsableLookupId: 29,
          QJ_DateDocument: documentDate,
          QJ_Statut: formValue(
            "statut",
            "Brouillon",
          ),
        };

        const metadataResponse = await fetch(
          `${GRAPH_API}/sites/root/lists/${libraryId}/items/${listItem.id}/fields`,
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
          file: uploadedFile,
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
    const libraryId = await getDocumentsLibraryId(accessToken);
    const body = await request.json();

    const id =
      typeof body.id === "string"
        ? body.id.trim()
        : "";

    if (!id) {
      return NextResponse.json(
        { error: "Identifiant du document manquant" },
        { status: 400 },
      );
    }

    const rawDate =
      typeof body.dateDocument === "string" &&
      body.dateDocument.trim()
        ? body.dateDocument.trim()
        : new Date().toISOString();

    const documentDate =
      rawDate.length === 10
        ? `${rawDate}T00:00:00Z`
        : rawDate;

    const metadata = {
      QJ_Rubrique:
        typeof body.rubrique === "string"
          ? body.rubrique.trim()
          : "Documentation",
      QJ_Filiale:
        typeof body.filiale === "string"
          ? body.filiale.trim()
          : "Groupe QUALIJURIS",
      QJ_TypeDocument:
        typeof body.typeDocument === "string"
          ? body.typeDocument.trim()
          : "Autre",
      QJ_DateDocument: documentDate,
      QJ_Statut:
        typeof body.statut === "string"
          ? body.statut.trim()
          : "Brouillon",
    };

    const response = await fetch(
      `${GRAPH_API}/sites/root/lists/${libraryId}/items/${encodeURIComponent(id)}/fields`,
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

    if (!response.ok) {
      return NextResponse.json(
        {
          error: "Impossible d’enregistrer les modifications",
          details: await response.text(),
        },
        { status: response.status },
      );
    }

    return NextResponse.json({
      message: "Modifications enregistrées avec succès",
      metadata,
    });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Erreur lors de la modification du document",
      },
      { status: 500 },
    );
  }
}
export async function PATCH(request: Request) {
  try {
    const accessToken = await getAccessToken();
    const libraryId =
      await getDocumentsLibraryId(accessToken);

    const body = await request.json();

    const driveItemId = String(
      body.driveItemId ?? "",
    ).trim();

    const name = String(
      body.name ?? "",
    ).trim();

    if (!driveItemId) {
      return NextResponse.json(
        {
          error:
            "Identifiant SharePoint du fichier manquant",
        },
        { status: 400 },
      );
    }

    if (!name) {
      return NextResponse.json(
        {
          error: "Le nouveau nom est obligatoire",
        },
        { status: 400 },
      );
    }

    const safeName = name.replace(
      /[\\/:*?"<>|]/g,
      "-",
    );

    const response = await fetch(
      `${GRAPH_API}/sites/root/lists/${libraryId}/drive/items/${encodeURIComponent(
        driveItemId,
      )}`,
      {
        method: "PATCH",
        headers: {
          Authorization: `Bearer ${accessToken}`,
          Accept: "application/json",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          name: safeName,
        }),
      },
    );

    if (!response.ok) {
      return NextResponse.json(
        {
          error: "Impossible de renommer le document",
          details: await response.text(),
        },
        { status: response.status },
      );
    }

    return NextResponse.json({
      message: "Document renommé avec succès",
      name: safeName,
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

export async function DELETE(request: Request) {
  try {
    const accessToken = await getAccessToken();
    const libraryId = await getDocumentsLibraryId(accessToken);
    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id");

    if (!id) {
      return NextResponse.json(
        { error: "Identifiant du document manquant" },
        { status: 400 },
      );
    }

    const response = await fetch(
      `${GRAPH_API}/sites/root/lists/${libraryId}/items/${encodeURIComponent(id)}`,
      {
        method: "DELETE",
        headers: {
          Authorization: `Bearer ${accessToken}`,
          Accept: "application/json",
        },
      },
    );

    if (!response.ok) {
      return NextResponse.json(
        {
          error: "Impossible de supprimer le document",
          details: await response.text(),
        },
        { status: response.status },
      );
    }

    return new NextResponse(null, { status: 204 });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Erreur lors de la suppression du document",
      },
      { status: 500 },
    );
  }
}