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

async function getEquipeListId(accessToken: string) {
  const response = await fetch(
    `${GRAPH_API}/sites/root/lists?$filter=displayName eq 'QJ_Equipe'&$select=id,displayName`,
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
    throw new Error("La liste QJ_Equipe est introuvable");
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

export async function GET(request: Request) {
  try {
    const accessToken = await getAccessToken();
    const listId = await getEquipeListId(accessToken);

    const url = new URL(request.url);
    const requestedFiliale = String(
      url.searchParams.get("filiale") ?? "",
    )
      .trim()
      .toLowerCase();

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

    const collaborateurs = equipe
      .filter((item: Record<string, unknown>) => {
        if (!requestedFiliale) {
          return true;
        }

        const itemFiliale = String(
          item.QJ_Filiale ?? "",
        )
          .trim()
          .toLowerCase();

        return itemFiliale === requestedFiliale;
      })
      .sort(
  (
    first: Record<string, unknown>,
    second: Record<string, unknown>,
  ) => {
    const firstOrder = Number(
      first.QJ_Ordre ?? 0,
    );

    const secondOrder = Number(
      second.QJ_Ordre ?? 0,
    );

    return firstOrder - secondOrder;
  },
);

    return NextResponse.json(collaborateurs);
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
    const listId = await getEquipeListId(accessToken);
    const body = await request.json();

    const title = String(body.title ?? "").trim();
    const filiale = String(body.filiale ?? "").trim();
    const fonction = String(body.fonction ?? "").trim();
    const responsabilites = String(
      body.responsabilites ?? "",
    ).trim();
    const ordre = Number(body.ordre);
    const actif = body.actif !== false;
    const dateEmbauche = String(
      body.dateEmbauche ?? "",
    ).trim();
    const niveauHabilitation = String(
      body.niveauHabilitation ?? "",
    ).trim();

    if (
      !title ||
      !filiale ||
      !fonction ||
      !Number.isInteger(ordre)
    ) {
      return NextResponse.json(
        {
          error:
            "Veuillez renseigner le nom, la filiale, la fonction et l'ordre.",
        },
        { status: 400 },
      );
    }

    const fields = {
      Title: title,
      QJ_Filiale: filiale,
      QJ_Fonction: fonction,
      QJ_Responsabilites: responsabilites,
      QJ_Ordre: ordre,
      QJ_Actif: actif,
      QJ_DateEmbauche: normalizeDate(dateEmbauche),
      QJ_NiveauHabilitation: niveauHabilitation,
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
    const listId = await getEquipeListId(accessToken);
    const body = await request.json();

    const id = String(body.id ?? "").trim();
    const title = String(body.title ?? "").trim();
    const filiale = String(body.filiale ?? "").trim();
    const fonction = String(body.fonction ?? "").trim();
    const responsabilites = String(
      body.responsabilites ?? "",
    ).trim();
    const ordre = Number(body.ordre);
    const actif = body.actif !== false;
    const dateEmbauche = String(
      body.dateEmbauche ?? "",
    ).trim();
    const niveauHabilitation = String(
      body.niveauHabilitation ?? "",
    ).trim();

    if (!id) {
      return NextResponse.json(
        {
          error: "Identifiant du collaborateur manquant",
        },
        { status: 400 },
      );
    }

    if (
      !title ||
      !filiale ||
      !fonction ||
      !Number.isInteger(ordre)
    ) {
      return NextResponse.json(
        {
          error:
            "Veuillez renseigner le nom, la filiale, la fonction et l'ordre.",
        },
        { status: 400 },
      );
    }

    const fields = {
      Title: title,
      QJ_Filiale: filiale,
      QJ_Fonction: fonction,
      QJ_Responsabilites: responsabilites,
      QJ_Ordre: ordre,
      QJ_Actif: actif,
      QJ_DateEmbauche: normalizeDate(dateEmbauche),
      QJ_NiveauHabilitation: niveauHabilitation,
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
    const listId = await getEquipeListId(accessToken);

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