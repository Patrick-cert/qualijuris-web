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

async function getCompetencesListId(accessToken: string) {
  const response = await fetch(
    `${GRAPH_API}/sites/root/lists?$filter=displayName eq 'QJ_Competences'&$select=id,displayName`,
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
    throw new Error("La liste QJ_Competences est introuvable");
  }

  return listId;
}

function normalizeDate(value: string) {
  if (!value) {
    return null;
  }

  return /^\d{4}-\d{2}-\d{2}$/.test(value)
    ? `${value}T00:00:00Z`
    : value;
}

export async function GET() {
  try {
    const accessToken = await getAccessToken();
    const listId = await getCompetencesListId(accessToken);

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
          error: "Impossible de lire l'équipe SharePoint",
          details: await response.text(),
        },
        { status: response.status },
      );
    }

    const data = await response.json();

    const equipe = (data.value ?? []).map(
      (item: {
        id: string;
        fields?: Record<string, unknown>;
      }) => ({
        id: item.id,
        ...(item.fields ?? {}),
      }),
    );

    return NextResponse.json(equipe);
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Erreur lors de la lecture de l'équipe",
      },
      { status: 500 },
    );
  }
}

export async function POST(request: Request) {
  try {
    const accessToken = await getAccessToken();
    const listId = await getCompetencesListId(accessToken);
const body = await request.json();

    const title = String(body.title ?? "").trim();

    const collaborateur = String(
      body.collaborateur ?? "",
    ).trim();

    const filiale = String(
      body.filiale ?? "",
    ).trim();

    const niveauHabilitation = String(
      body.niveauHabilitation ?? "",
    ).trim();

    const commentaires = String(
      body.commentaires ?? "",
    ).trim();

    const ordre = Number(body.ordre ?? 0);

    const actif = body.actif !== false;

    if (
      !title ||
      !collaborateur ||
      !filiale ||
      !niveauHabilitation ||
      !Number.isInteger(ordre)
    ) {
      return NextResponse.json(
        {
          error:
            "Veuillez renseigner la compétence, le collaborateur, la filiale et le niveau d'habilitation.",
        },
        { status: 400 },
      );
    }

    const fields = {
      Title: title,
      QJ_CollaborateurTexte: collaborateur,
      QJ_Filiale: filiale,
      QJ_NiveauHabilitation: niveauHabilitation,
      QJ_Commentaires: commentaires,
      QJ_Ordre: ordre,
      QJ_Actif: actif,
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
        cache: "no-store",
      },
    );

    if (!response.ok) {
      return NextResponse.json(
        {
          error: "Impossible de créer le collaborateur",
          details: await response.text(),
        },
        { status: response.status },
      );
    }

    return NextResponse.json(
      {
        message: "Collaborateur créé avec succès",
      },
      { status: 201 },
    );
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Erreur lors de la création du collaborateur",
      },
      { status: 500 },
    );
  }
}

export async function PATCH(request: Request) {
  try {
    const accessToken = await getAccessToken();
    const listId = await getCompetencesListId(accessToken);
   const body = await request.json();

    const id = String(body.id ?? "").trim();

    const title = String(body.title ?? "").trim();

    const collaborateur = String(
      body.collaborateur ?? "",
    ).trim();

    const filiale = String(
      body.filiale ?? "",
    ).trim();

    const niveauHabilitation = String(
      body.niveauHabilitation ?? "",
    ).trim();

    const commentaires = String(
      body.commentaires ?? "",
    ).trim();

    const ordre = Number(body.ordre ?? 0);

    const actif = body.actif !== false;

    if (!id) {
      return NextResponse.json(
        {
          error: "Identifiant de la compétence manquant",
        },
        { status: 400 },
      );
    }

    if (
      !title ||
      !collaborateur ||
      !filiale ||
      !niveauHabilitation ||
      !Number.isInteger(ordre)
    ) {
      return NextResponse.json(
        {
          error:
            "Veuillez renseigner la compétence, le collaborateur, la filiale et le niveau d'habilitation.",
        },
        { status: 400 },
      );
    }

    const fields = {
      Title: title,
      QJ_CollaborateurTexte: collaborateur,
      QJ_Filiale: filiale,
      QJ_NiveauHabilitation: niveauHabilitation,
      QJ_Commentaires: commentaires,
      QJ_Ordre: ordre,
      QJ_Actif: actif,
    };
    const response = await fetch(
      `${GRAPH_API}/sites/root/lists/${listId}/items/${id}/fields`,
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

    if (!response.ok) {
      return NextResponse.json(
        {
          error: "Impossible de modifier le collaborateur",
          details: await response.text(),
        },
        { status: response.status },
      );
    }

    return NextResponse.json({
      message: "Collaborateur modifié avec succès",
    });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Erreur lors de la modification du collaborateur",
      },
      { status: 500 },
    );
  }
}

export async function DELETE(request: Request) {
  try {
    const accessToken = await getAccessToken();
    const listId = await getCompetencesListId(accessToken);

    const url = new URL(request.url);
    const id = url.searchParams.get("id");

    if (!id) {
      return NextResponse.json(
        {
          error: "Identifiant du collaborateur manquant",
        },
        { status: 400 },
      );
    }

    const response = await fetch(
      `${GRAPH_API}/sites/root/lists/${listId}/items/${id}`,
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
          error: "Impossible de supprimer le collaborateur",
          details: await response.text(),
        },
        { status: response.status },
      );
    }

    return NextResponse.json({
      message: "Collaborateur supprimé avec succès",
    });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Erreur lors de la suppression du collaborateur",
      },
      { status: 500 },
    );
  }
}