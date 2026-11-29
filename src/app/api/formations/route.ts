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

async function getFormationsListId(accessToken: string) {
  const response = await fetch(
    `${GRAPH_API}/sites/root/lists?$filter=displayName eq 'QJ_Formations'&$select=id,displayName`,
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
    throw new Error("La liste QJ_Formations est introuvable");
  }

  return listId;
}

export async function GET() {
  try {
    const accessToken = await getAccessToken();
    const listId = await getFormationsListId(accessToken);

    const response = await fetch(
      `${GRAPH_API}/sites/root/lists/${listId}/items?$expand=fields&$top=200`,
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
          error: "Impossible de lire les formations SharePoint",
          details: await response.text(),
        },
        { status: response.status },
      );
    }

    const data = await response.json();

    const formations = (data.value ?? []).map(
      (item: {
        id: string;
        fields?: Record<string, unknown>;
      }) => ({
        id: item.id,
        ...(item.fields ?? {}),
      }),
    );

    return NextResponse.json(formations);
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Erreur lors de la lecture des formations",
      },
      { status: 500 },
    );
  }
}
export async function POST(request: Request) {
  try {
    const accessToken = await getAccessToken();
    const listId = await getFormationsListId(accessToken);
    const body = await request.json();

    const title = String(body.title ?? "").trim();
    const filiale = String(body.filiale ?? "").trim();
    const dateFormation = String(body.dateFormation ?? "").trim();
    const dateEcheance = String(body.dateEcheance ?? "").trim();
    const organisme = String(body.organisme ?? "").trim();
    const statut = String(body.statut ?? "").trim();
    const commentaires = String(body.commentaires ?? "").trim();
    const collaborateur = String(body.collaborateur ?? "").trim();
    const collaborateurId = 26;

    if (
  !title ||
  !collaborateur ||
  !filiale ||
  !dateFormation ||
  !statut
) {
      return NextResponse.json(
        {
          error:
            "Veuillez renseigner le nom, le collaborateur, la filiale, la date de formation et le statut.",
        },
        { status: 400 },
      );
    }

    const dateFormationValue = /^\d{4}-\d{2}-\d{2}$/.test(dateFormation)
      ? `${dateFormation}T00:00:00Z`
      : dateFormation;

    const dateEcheanceValue = dateEcheance
      ? /^\d{4}-\d{2}-\d{2}$/.test(dateEcheance)
        ? `${dateEcheance}T00:00:00Z`
        : dateEcheance
      : null;

    const fields = {
      Title: title,
      QJ_CollaborateurLookupId: collaborateurId,
      QJ_CollaborateurTexte: collaborateur,
      QJ_Filiale: filiale,
      QJ_DateFormation: dateFormationValue,
      ...(dateEcheanceValue
        ? { QJ_DateEcheance: dateEcheanceValue }
        : {}),
      QJ_Organisme: organisme,
      QJ_StatutFormation: statut,
      QJ_Commentaires: commentaires,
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
        body: JSON.stringify({
          fields,
        }),
        cache: "no-store",
      },
    );

    if (!response.ok) {
      return NextResponse.json(
        {
          error: "Impossible de créer la formation dans SharePoint",
          details: await response.text(),
        },
        { status: response.status },
      );
    }

    return NextResponse.json(
      {
        message: "Formation créée avec succès",
      },
      { status: 201 },
    );
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Erreur lors de la création de la formation",
      },
      { status: 500 },
    );
  }
}
export async function PATCH(request: Request) 
{
  try {
    const accessToken = await getAccessToken();
    const listId = await getFormationsListId(accessToken);
    const body = await request.json();

    const id = String(body.id ?? "").trim();
    const title = String(body.title ?? "").trim();
    const filiale = String(body.filiale ?? "").trim();
    const dateFormation = String(body.dateFormation ?? "").trim();
    const dateEcheance = String(body.dateEcheance ?? "").trim();
    const organisme = String(body.organisme ?? "").trim();
    const statut = String(body.statut ?? "").trim();
    const commentaires = String(body.commentaires ?? "").trim();
    const collaborateur = String(body.collaborateur ?? "").trim();
    const collaborateurId = 26;

    if (!id) {
      return NextResponse.json(
        {
          error: "Identifiant de la formation manquant",
        },
        { status: 400 },
      );
    }

    if (!title || !filiale || !dateFormation || !statut) {
      return NextResponse.json(
        {
          error:
            "Veuillez renseigner le nom, la filiale, la date de formation et le statut.",
        },
        { status: 400 },
      );
    }

    const dateFormationValue = /^\d{4}-\d{2}-\d{2}$/.test(dateFormation)
      ? `${dateFormation}T00:00:00Z`
      : dateFormation;

    const dateEcheanceValue = dateEcheance
      ? /^\d{4}-\d{2}-\d{2}$/.test(dateEcheance)
        ? `${dateEcheance}T00:00:00Z`
        : dateEcheance
      : null;

    const fields = {
      Title: title,
      QJ_CollaborateurLookupId: collaborateurId,
      QJ_CollaborateurTexte: collaborateur,
      QJ_Filiale: filiale,
      QJ_DateFormation: dateFormationValue,
      QJ_DateEcheance: dateEcheanceValue,
      QJ_Organisme: organisme,
      QJ_StatutFormation: statut,
      QJ_Commentaires: commentaires,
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
          error: "Impossible de modifier la formation",
          details: await response.text(),
        },
        { status: response.status },
      );
    }

    return NextResponse.json({
      message: "Formation modifiée avec succès",
    });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Erreur lors de la modification de la formation",
      },
      { status: 500 },
    );
  }
}
export async function DELETE(request: Request) {
  try {
    const accessToken = await getAccessToken();
    const listId = await getFormationsListId(accessToken);
    const url = new URL(request.url);
    const id = url.searchParams.get("id");

    if (!id) {
      return NextResponse.json(
        {
          error: "Impossible de supprimer la formation",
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
          error: "Impossible de supprimer la Formation",
          details: await response.text(),
        },
        { status: response.status },
      );
    }

    return NextResponse.json({
      message: "Formation supprimée avec succès",
    });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Erreur lors de la suppression de la Formation",
      },
      { status: 500 },
    );
  }
}
