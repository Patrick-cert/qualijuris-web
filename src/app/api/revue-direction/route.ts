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

async function getRevueDirectionListId(accessToken: string) {
  const response = await fetch(
    `${GRAPH_API}/sites/root/lists?$filter=displayName eq 'QJ_RevueDirection'&$select=id,displayName`,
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
  const listId = data.value?.[0]?.id;

  if (!listId) {
    throw new Error("La liste QJ_RevueDirection est introuvable");
  }

  return listId;
}

export async function GET() {
  try {
    const accessToken = await getAccessToken();
    const listId = await getRevueDirectionListId(accessToken);

    const response = await fetch(
      `${GRAPH_API}/sites/root/lists/${listId}/items?$expand=fields&$top=500`,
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
          error:
            "Impossible de lire les données de la Revue de Direction dans SharePoint",
        },
        { status: response.status },
      );
    }

    const data = await response.json();

    const revues = (data.value ?? []).map(
      (item: { id: string; fields?: Record<string, unknown> }) => ({
        id: item.id,
        ...(item.fields ?? {}),
      }),
    );

    return NextResponse.json(revues);
  } catch (error) {
    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : "Erreur inconnue",
      },
      { status: 500 },
    );
  }
}

type RevueInput = {
  title?: string;
  sujetRevue?: string;
  rubrique?: string;
  contenu?: string;
  dateRevue?: string;
  filiale?: string;
  reference?: string;
  exercice?: number | string;
  lieu?: string;
  president?: string;
  animateurs?: string;
  duree?: string;
  echeanceAction?: string;
  prioriteAction?: string;
  statutAction?: string;
};

function dateValue(value?: string) {
  return value ? `${value}T12:00:00Z` : undefined;
}

export async function POST(request: Request) {
  try {
    const accessToken = await getAccessToken();
    const listId = await getRevueDirectionListId(accessToken);
    const body = (await request.json()) as RevueInput;

    const sujetRevue = String(
      body.sujetRevue || body.title || "",
    ).trim();

    const rubrique = String(body.rubrique || "").trim();

    if (!sujetRevue) {
      return NextResponse.json(
        {
          error: "Le sujet de la revue est obligatoire",
        },
        { status: 400 },
      );
    }

    if (!rubrique) {
      return NextResponse.json(
        {
          error: "La rubrique de la revue est obligatoire",
        },
        { status: 400 },
      );
    }

    const fields: Record<string, unknown> = {
      Title: sujetRevue,
      QJ_Rubrique: rubrique,

      ...(body.contenu
        ? { QJ_Contenu: body.contenu }
        : {}),

      ...(body.dateRevue
        ? { QJ_DateRevue: dateValue(body.dateRevue) }
        : {}),

      ...(body.filiale
        ? { QJ_Filiale: body.filiale }
        : {}),

      ...(body.reference
        ? { QJ_Reference: body.reference }
        : {}),

      ...(body.exercice !== undefined &&
      String(body.exercice).trim() !== ""
        ? { QJ_Exercice: Number(body.exercice) }
        : {}),

      ...(body.lieu
        ? { QJ_Lieu: body.lieu }
        : {}),

      ...(body.president
        ? { QJ_President: body.president }
        : {}),

      ...(body.animateurs
        ? { QJ_Animateurs: body.animateurs }
        : {}),

      ...(body.duree
        ? { QJ_Duree: body.duree }
        : {}),

      ...(body.echeanceAction
        ? {
            QJ_EcheanceAction: dateValue(
              body.echeanceAction,
            ),
          }
        : {}),

      ...(body.prioriteAction
        ? { QJ_PrioriteAction: body.prioriteAction }
        : {}),

      ...(body.statutAction
        ? { QJ_StatutAction: body.statutAction }
        : {}),
    };

    const response = await fetch(
      `${GRAPH_API}/sites/root/lists/${listId}/items`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${accessToken}`,
          Accept: "application/json",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ fields }),
      },
    );

    if (!response.ok) {
      const details = await response.text();

      return NextResponse.json(
        {
          error:
            "Impossible de créer la rubrique dans SharePoint",
          details,
        },
        { status: response.status },
      );
    }

    const createdItem = await response.json();

    return NextResponse.json(createdItem, { status: 201 });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Erreur inconnue",
      },
      { status: 500 },
    );
  }
}