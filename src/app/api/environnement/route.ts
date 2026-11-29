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

async function getEnvironnementListId(accessToken: string) {
  const response = await fetch(
    `${GRAPH_API}/sites/root/lists?$filter=displayName eq 'QJ_Environnement'&$select=id,displayName`,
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
    throw new Error("La liste QJ_Environnement est introuvable");
  }

  return listId;
}

export async function GET() {
  try {
    const accessToken = await getAccessToken();
    const listId = await getEnvironnementListId(accessToken);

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
          error: "Impossible de lire les mesures environnementales SharePoint",
          details: await response.text(),
        },
        { status: response.status },
      );
    }

    const data = await response.json();

    const mesuresEnvironnementales = (data.value ?? []).map(
      (item: {
        id: string;
        fields?: Record<string, unknown>;
      }) => ({
        id: item.id,
        ...(item.fields ?? {}),
      }),
    );

    return NextResponse.json(mesuresEnvironnementales);
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Erreur lors de la lecture des mesures environnementales",
      },
      { status: 500 },
    );
  }
}
export async function POST(request: Request) {
  try {
    const accessToken = await getAccessToken();
    const listId = await getEnvironnementListId(accessToken);
    const body = await request.json();

    const title = String(body.title ?? "").trim();
    const filiale = String(body.filiale ?? "").trim();
    const typeMesure = String(body.typeMesure ?? "").trim();
    const valeur = Number(body.valeur);
    const unite = String(body.unite ?? "").trim();
    const dateMesure = String(body.dateMesure ?? "").trim();
    const commentaire = String(body.commentaire ?? "").trim();

    const objectif =
      body.objectif === "" ||
      body.objectif === null ||
      body.objectif === undefined
        ? null
        : Number(body.objectif);

    if (
      !title ||
      !filiale ||
      !typeMesure ||
      Number.isNaN(valeur) ||
      !unite ||
      !dateMesure
    ) {
      return NextResponse.json(
        {
          error:
            "Veuillez renseigner le nom, la filiale, le type de mesure, la valeur, l’unité et la date de mesure.",
        },
        { status: 400 },
      );
    }

    if (objectif !== null && Number.isNaN(objectif)) {
      return NextResponse.json(
        {
          error: "L’objectif doit être une valeur numérique.",
        },
        { status: 400 },
      );
    }

    const dateMesureValue = /^\d{4}-\d{2}-\d{2}$/.test(dateMesure)
      ? `${dateMesure}T00:00:00Z`
      : dateMesure;

    const fields = {
      Title: title,
      QJ_Filiale: filiale,
      QJ_TypeMesure: typeMesure,
      QJ_Valeur: valeur,
      QJ_Unite: unite,
      QJ_DateMesure: dateMesureValue,
      ...(objectif !== null ? { QJ_Objectif: objectif } : {}),
      QJ_Commentaire: commentaire,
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
          error: "Impossible de créer la mesure environnementale dans SharePoint",
          details: await response.text(),
        },
        { status: response.status },
      );
    }

    return NextResponse.json(
      {
        message: "Mesure environnementale créée avec succès",
      },
      { status: 201 },
    );
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Erreur lors de la création de la mesure environnementale",
      },
      { status: 500 },
    );
  }
}
export async function PATCH(request: Request) {
  try {
    const accessToken = await getAccessToken();
    const listId = await getEnvironnementListId(accessToken);
    const body = await request.json();

    const id = String(body.id ?? "").trim();
    const title = String(body.title ?? "").trim();
    const filiale = String(body.filiale ?? "").trim();
    const typeMesure = String(body.typeMesure ?? "").trim();
    const valeur = Number(body.valeur);
    const unite = String(body.unite ?? "").trim();
    const dateMesure = String(body.dateMesure ?? "").trim();
    const commentaire = String(body.commentaire ?? "").trim();

    const objectif =
      body.objectif === "" ||
      body.objectif === null ||
      body.objectif === undefined
        ? null
        : Number(body.objectif);

    if (!id) {
      return NextResponse.json(
        {
          error: "Identifiant de la mesure environnementale manquant",
        },
        { status: 400 },
      );
    }

    if (
      !title ||
      !filiale ||
      !typeMesure ||
      Number.isNaN(valeur) ||
      !unite ||
      !dateMesure
    ) {
      return NextResponse.json(
        {
          error:
            "Veuillez renseigner le nom, la filiale, le type de mesure, la valeur, l’unité et la date de mesure.",
        },
        { status: 400 },
      );
    }

    if (objectif !== null && Number.isNaN(objectif)) {
      return NextResponse.json(
        {
          error: "L’objectif doit être une valeur numérique.",
        },
        { status: 400 },
      );
    }

    const dateMesureValue = /^\d{4}-\d{2}-\d{2}$/.test(dateMesure)
      ? `${dateMesure}T00:00:00Z`
      : dateMesure;

    const fields = {
      Title: title,
      QJ_Filiale: filiale,
      QJ_TypeMesure: typeMesure,
      QJ_Valeur: valeur,
      QJ_Unite: unite,
      QJ_DateMesure: dateMesureValue,
      QJ_Objectif: objectif,
      QJ_Commentaire: commentaire,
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
          error: "Impossible de modifier la mesure environnementale",
          details: await response.text(),
        },
        { status: response.status },
      );
    }

    return NextResponse.json({
      message: "Mesure environnementale modifiée avec succès",
    });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Erreur lors de la modification de la mesure environnementale",
      },
      { status: 500 },
    );
  }
}
export async function DELETE(request: Request) {
  try {
    const accessToken = await getAccessToken();
    const listId = await getEnvironnementListId(accessToken);
    const url = new URL(request.url);
    const id = url.searchParams.get("id");

    if (!id) {
      return NextResponse.json(
        {
          error: "Identifiant de la mesure environnementale manquant",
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
          error: "Impossible de supprimer la mesure environnementale",
          details: await response.text(),
        },
        { status: response.status },
      );
    }

    return NextResponse.json({
      message: "Mesure environnementale supprimée avec succès",
    });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Erreur lors de la suppression de la mesure environnementale",
      },
      { status: 500 },
    );
  }
}
