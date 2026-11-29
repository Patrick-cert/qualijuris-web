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

async function getRisquesListId(accessToken: string) {
  const response = await fetch(
    `${GRAPH_API}/sites/root/lists?$filter=displayName eq 'QJ_Reglementaire'&$select=id,displayName`,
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
    throw new Error("La liste QJ_Reglementaire est introuvable");
  }

  return listId;
}

export async function GET() {
  try {
    const accessToken = await getAccessToken();
    const listId = await getRisquesListId(accessToken);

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
          error: "Impossible de lire les indicateurs SharePoint",
          details: await response.text(),
        },
        { status: response.status },
      );
    }

    const data = await response.json();

    const indicateurs = (data.value ?? []).map(
      (item: {
        id: string;
        fields?: Record<string, unknown>;
      }) => ({
        id: item.id,
        ...(item.fields ?? {}),
      }),
    );

    return NextResponse.json(indicateurs);
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Erreur lors de la lecture des indicateurs",
      },
      { status: 500 },
    );
  }
}
export async function POST(request: Request) {
  try {
    const accessToken = await getAccessToken();
    const listId = await getRisquesListId(accessToken);
    const body = await request.json();

    const title = String(body.title ?? "").trim();
    const domaine = String(body.domaine ?? "").trim();
    const filiale = String(body.filiale ?? "").trim();
    const dateVerification = String(body.dateVerification ?? "").trim();
    const statutConformite = String(body.statutConformite ?? "").trim();
    const ecart = String(body.ecart ?? "").trim();
    const actionCorrective = String(body.actionCorrective ?? "").trim();

    if (
  !title ||
  !domaine ||
  !filiale ||
  !statutConformite ||
  !dateVerification ||
  !ecart
) {
      return NextResponse.json(
        {
          error:
            "Le nom, le type, la filiale, la date et le résultat sont obligatoires",
        },
        { status: 400 },
      );
    }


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
         fields: {
  Title: title,
  QJ_Domaine: domaine,
  QJ_Filiale: filiale,
  QJ_StatutConformite: statutConformite,
  QJ_DateVerification: dateVerification,
  QJ_Ecart: ecart,
  QJ_ActionCorrective: actionCorrective,
},
        }),
        cache: "no-store",
      },
    );

    if (!response.ok) {
      return NextResponse.json(
        {
          error: "Impossible de créer le risque dans SharePoint",
          details: await response.text(),
        },
        { status: response.status },
      );
    }

    return NextResponse.json(
      {
        message: "Risque créé avec succès",
      },
      { status: 201 },
    );
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Erreur lors de la création du risque",
      },
      { status: 500 },
    );
  }
}
export async function PATCH(request: Request) {
  try {
    const accessToken = await getAccessToken();
    const listId = await getRisquesListId(accessToken);
    const body = await request.json();

    const id = String(body.id ?? "").trim();
const title = String(body.title ?? "").trim();
const domaine = String(body.domaine ?? "").trim();
const filiale = String(body.filiale ?? "").trim();
const dateVerification = String(body.dateVerification ?? "").trim();
const statutConformite = String(body.statutConformite ?? "").trim();
const ecart = String(body.ecart ?? "").trim();
const actionCorrective = String(body.actionCorrective ?? "").trim();


    if (!id) {
      return NextResponse.json(
        { error: "Identifiant de l’indicateur manquant" },
        { status: 400 },
      );
    }

    if (!title || !filiale) {
      return NextResponse.json(
        {
          error: "Le titre et la filiale sont obligatoires",
        },
        { status: 400 },
      );
    }
   
    const fields = {
  Title: title,
  QJ_Domaine: domaine,
  QJ_Filiale: filiale,
  QJ_StatutConformite: statutConformite,
  QJ_DateVerification: dateVerification,
  QJ_Ecart: ecart,
  QJ_ActionCorrective: actionCorrective,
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
          error: "Impossible de modifier le risque",
          details: await response.text(),
        },
        { status: response.status },
      );
    }

    return NextResponse.json({
      message: "Risque modifié avec succès",
    });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Erreur lors de la modification du risque",
      },
      { status: 500 },
    );
  }
}
export async function DELETE(request: Request) {
  try {
    const accessToken = await getAccessToken();
    const listId = await getRisquesListId(accessToken);
    const url = new URL(request.url);
    const id = url.searchParams.get("id");

    if (!id) {
      return NextResponse.json(
        {
          error: "Identifiant de l’indicateur manquant",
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
          error: "Impossible de supprimer le risque",
          details: await response.text(),
        },
        { status: response.status },
      );
    }

    return NextResponse.json({
      message: "Risque supprimé avec succès",
    });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Erreur lors de la suppression de l’indicateur",
      },
      { status: 500 },
    );
  }
}
