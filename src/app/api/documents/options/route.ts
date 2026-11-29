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
      `${GRAPH_API}/sites/root/lists/${libraryId}/columns?$select=name,displayName,choice`,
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

    const wantedColumns = [
      "QJ_Rubrique",
      "QJ_Filiale",
      "QJ_TypeDocument",
      "QJ_Statut",
    ];

    const options = Object.fromEntries(
      wantedColumns.map((columnName) => {
        const column = data.value?.find(
          (item: { name?: string }) => item.name === columnName,
        );

        return [
          columnName,
          column?.choice?.choices ?? [],
        ];
      }),
    );

    return NextResponse.json(options);
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Erreur lors de la lecture des options SharePoint",
      },
      { status: 500 },
    );
  }
}