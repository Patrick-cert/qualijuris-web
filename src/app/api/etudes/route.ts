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

async function getEtudesListId(accessToken: string) {
  const response = await fetch(
    `${GRAPH_API}/sites/root/lists?$filter=displayName eq 'QJ_Etudes'&$select=id,displayName`,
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
    throw new Error("La liste QJ_Etudes est introuvable");
  }

  return listId;
}

export async function GET() {
  try {
    const accessToken = await getAccessToken();
    const listId = await getEtudesListId(accessToken);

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
          error: "Impossible de lire les études SharePoint",
          details: await response.text(),
        },
        { status: response.status },
      );
    }

    const data = await response.json();

    const etudes = (data.value ?? []).map(
      (item: {
        id: string;
        fields?: Record<string, unknown>;
      }) => ({
        id: item.id,
        ...(item.fields ?? {}),
      }),
    );

    return NextResponse.json(etudes);
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Erreur lors de la lecture des études",
      },
      { status: 500 },
    );
  }
}

export async function POST(request: Request) {
  try {
    const accessToken = await getAccessToken();
    const listId = await getEtudesListId(accessToken);
    const body = await request.json();

    const title = String(body.title ?? "").trim();
    const typeBloc = String(body.typeBloc ?? "").trim();
    const ordreBloc = Number(body.ordreBloc);
    const titreBloc = String(body.titreBloc ?? "").trim();
    const contenuBloc = String(body.contenuBloc ?? "").trim();

    if (
      !title ||
      !typeBloc ||
      !Number.isInteger(ordreBloc) ||
      !titreBloc ||
      !contenuBloc
    ) {
      return NextResponse.json(
        {
          error:
            "Veuillez renseigner le titre, le type de bloc, l'ordre, le titre du bloc et son contenu.",
        },
        { status: 400 },
      );
    }

    const fields = {
      Title: title,
      QJ_TypeBloc: typeBloc,
      QJ_OrdreBloc: ordreBloc,
      QJ_TitreBloc: titreBloc,
      QJ_ContenuBloc: contenuBloc,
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
          error: "Impossible de créer le bloc d'étude dans SharePoint",
          details: await response.text(),
        },
        { status: response.status },
      );
    }

    return NextResponse.json(
      {
        message: "Bloc d'étude créé avec succès",
      },
      { status: 201 },
    );
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Erreur lors de la création du bloc d'étude",
      },
      { status: 500 },
    );
  }
}

export async function PATCH(request: Request) {
  try {
    const accessToken = await getAccessToken();
    const listId = await getEtudesListId(accessToken);
    const body = await request.json();

    const id = String(body.id ?? "").trim();
    const title = String(body.title ?? "").trim();
    const typeBloc = String(body.typeBloc ?? "").trim();
    const ordreBloc = Number(body.ordreBloc);
    const titreBloc = String(body.titreBloc ?? "").trim();
    const contenuBloc = String(body.contenuBloc ?? "").trim();

    if (!id) {
      return NextResponse.json(
        {
          error: "Identifiant du bloc d'étude manquant",
        },
        { status: 400 },
      );
    }

    if (
      !title ||
      !typeBloc ||
      !Number.isInteger(ordreBloc) ||
      !titreBloc ||
      !contenuBloc
    ) {
      return NextResponse.json(
        {
          error:
            "Veuillez renseigner le titre, le type de bloc, l'ordre, le titre du bloc et son contenu.",
        },
        { status: 400 },
      );
    }

    const fields = {
      Title: title,
      QJ_TypeBloc: typeBloc,
      QJ_OrdreBloc: ordreBloc,
      QJ_TitreBloc: titreBloc,
      QJ_ContenuBloc: contenuBloc,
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
          error: "Impossible de modifier le bloc d'étude",
          details: await response.text(),
        },
        { status: response.status },
      );
    }

    return NextResponse.json({
      message: "Bloc d'étude modifié avec succès",
    });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Erreur lors de la modification du bloc d'étude",
      },
      { status: 500 },
    );
  }
}

export async function DELETE(request: Request) {
  try {
    const accessToken = await getAccessToken();
    const listId = await getEtudesListId(accessToken);

    const url = new URL(request.url);
    const id = url.searchParams.get("id");

    if (!id) {
      return NextResponse.json(
        {
          error: "Identifiant du bloc d'étude manquant",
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
          error: "Impossible de supprimer le bloc d'étude",
          details: await response.text(),
        },
        { status: response.status },
      );
    }

    return NextResponse.json({
      message: "Bloc d'étude supprimé avec succès",
    });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Erreur lors de la suppression du bloc d'étude",
      },
      { status: 500 },
    );
  }
}