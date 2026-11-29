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

    const documents = (data.value ?? []).map(
  (item: {
    id: string;
    fields?: Record<string, unknown>;
    driveItem?: {
      webUrl?: string;
    };
  }) => ({
    id: item.id,
    webUrl: item.driveItem?.webUrl ?? "",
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

    const file = formData.get("file");

    if (!(file instanceof File) || file.size === 0) {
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

    const fileName = file.name.replace(/[\\/:*?"<>|]/g, "-");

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

    const uploadResponse = await fetch(
      `${GRAPH_API}/drives/${drive.id}/root:/${encodeURIComponent(fileName)}:/content?@microsoft.graph.conflictBehavior=rename`,
      {
        method: "PUT",
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": file.type || "application/octet-stream",
        },
        body: await file.arrayBuffer(),
      },
    );

    if (!uploadResponse.ok) {
      return NextResponse.json(
        {
          error: "Impossible de téléverser le fichier",
          details: await uploadResponse.text(),
        },
        { status: uploadResponse.status },
      );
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
      QJ_Rubrique: formValue("rubrique", "Documentation"),
      QJ_Filiale: formValue("filiale", "Groupe QUALIJURIS"),
      QJ_TypeDocument: formValue("typeDocument", "Autre"),
      QJ_ResponsableLookupId: 29,
      QJ_DateDocument: (() => {
  const rawDate = formValue(
    "dateDocument",
    new Date().toISOString(),
  );

  return rawDate.length === 10
    ? `${rawDate}T00:00:00Z`
    : rawDate;
})(),
      QJ_Statut: formValue("statut", "Brouillon"),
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
      return NextResponse.json(
        {
          error: "Fichier téléversé, mais métadonnées non enregistrées",
          details: await metadataResponse.text(),
        },
        { status: metadataResponse.status },
      );
    }

    return NextResponse.json(
      {
        message: "Document téléversé avec succès",
        file: uploadedFile,
        metadata,
      },
      { status: 201 },
    );
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Erreur lors de l’envoi du document",
      },
      { status: 500 },
    );
  }
}