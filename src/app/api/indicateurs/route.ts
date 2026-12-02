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

async function getIndicateursListId(accessToken: string) {
  const response = await fetch(
    `${GRAPH_API}/sites/root/lists?$filter=displayName eq 'QJ_Indicateurs'&$select=id,displayName`,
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
    throw new Error("La liste QJ_Indicateurs est introuvable");
  }

  return listId;
}

export async function GET(request: Request) {
  try {
    const accessToken = await getAccessToken();
    const listId = await getIndicateursListId(accessToken);
    const url = new URL(request.url);

    if (
      url.searchParams.get("options") ===
      "filiales"
    ) {
      const columnsResponse = await fetch(
        `${GRAPH_API}/sites/root/lists/${listId}/columns`,
        {
          headers: {
            Authorization: `Bearer ${accessToken}`,
            Accept: "application/json",
          },
          cache: "no-store",
        },
      );

      if (!columnsResponse.ok) {
        return NextResponse.json(
          {
            error:
              "Impossible de lire les choix de la colonne QJ_Filiale",
            details: await columnsResponse.text(),
          },
          { status: columnsResponse.status },
        );
      }

      const columnsData =
        await columnsResponse.json();

      const filialeColumn =
        columnsData.value?.find(
          (column: {
            name?: string;
            displayName?: string;
            choice?: {
              choices?: string[];
            };
          }) =>
            column.name === "QJ_Filiale" ||
            column.displayName === "QJ_Filiale",
        );

      return NextResponse.json(
        filialeColumn?.choice?.choices ?? [],
      );
    }
    if (
      url.searchParams.get("options") ===
      "processus"
    ) {
      const columnsResponse = await fetch(
        `${GRAPH_API}/sites/root/lists/${listId}/columns`,
        {
          headers: {
            Authorization: `Bearer ${accessToken}`,
            Accept: "application/json",
          },
          cache: "no-store",
        },
      );

      if (!columnsResponse.ok) {
        return NextResponse.json(
          {
            error:
              "Impossible de lire les choix de la colonne QJ_Processus",
            details: await columnsResponse.text(),
          },
          { status: columnsResponse.status },
        );
      }

      const columnsData =
        await columnsResponse.json();

      const processusColumn =
        columnsData.value?.find(
          (column: {
            name?: string;
            displayName?: string;
            choice?: {
              choices?: string[];
            };
          }) =>
            column.name === "QJ_Processus" ||
            column.displayName === "QJ_Processus",
        );

      return NextResponse.json(
        processusColumn?.choice?.choices ?? [],
      );
    }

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
    const listId = await getIndicateursListId(accessToken);
    const body = await request.json();

    const title = String(body.title ?? "").trim();
    const filiale = String(body.filiale ?? "").trim();
    const unite = String(body.unite ?? "%").trim();
    const tendance = String(body.tendance ?? "").trim();
    const commentaire = String(body.commentaire ?? "").trim();

    const valeur = Number(body.valeur);
    const objectif = Number(body.objectif);

    if (!title || !filiale) {
      return NextResponse.json(
        {
          error: "Le titre et la filiale sont obligatoires",
        },
        { status: 400 },
      );
    }

    if (!Number.isFinite(valeur) || !Number.isFinite(objectif)) {
      return NextResponse.json(
        {
          error: "La valeur et l’objectif doivent être numériques",
        },
        { status: 400 },
      );
    }

    const rawDate = String(body.dateMesure ?? "").trim();

    if (!rawDate) {
      return NextResponse.json(
        {
          error: "La date de mesure est obligatoire",
        },
        { status: 400 },
      );
    }

    const dateMesure =
      rawDate.length === 10
        ? `${rawDate}T00:00:00Z`
        : rawDate;

    const fields = {
      Title: title,
      QJ_Filiale: filiale,
      QJ_Valeur: valeur,
      QJ_Unite: unite,
      QJ_Objectif: objectif,
      QJ_DateMesure: dateMesure,
      QJ_Tendance: tendance,
      QJ_Commentaire: commentaire,
      QJ_Processus: String(
        body.processus ?? "",
      ).trim(),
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
      return NextResponse.json(
        {
          error: "Impossible de créer l’indicateur",
          details: await response.text(),
        },
        { status: response.status },
      );
    }

    const data = await response.json();

    return NextResponse.json(
      {
        message: "Indicateur créé avec succès",
        indicator: data,
      },
      { status: 201 },
    );
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Erreur lors de la création de l’indicateur",
      },
      { status: 500 },
    );
  }
}
export async function PATCH(request: Request) {
  try {
    const accessToken = await getAccessToken();
    const listId = await getIndicateursListId(accessToken);
    const body = await request.json();

    const id = String(body.id ?? "").trim();
    const title = String(body.title ?? "").trim();
    const filiale = String(body.filiale ?? "").trim();
    const unite = String(body.unite ?? "%").trim();
    const tendance = String(body.tendance ?? "").trim();
    const commentaire = String(body.commentaire ?? "").trim();

    const valeur = Number(body.valeur);
    const objectif = Number(body.objectif);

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

    if (!Number.isFinite(valeur) || !Number.isFinite(objectif)) {
      return NextResponse.json(
        {
          error: "La valeur et l’objectif doivent être numériques",
        },
        { status: 400 },
      );
    }

    const rawDate = String(body.dateMesure ?? "").trim();

    if (!rawDate) {
      return NextResponse.json(
        {
          error: "La date de mesure est obligatoire",
        },
        { status: 400 },
      );
    }

    const dateMesure =
      rawDate.length === 10
        ? `${rawDate}T00:00:00Z`
        : rawDate;

    const fields = {
      Title: title,
      QJ_Filiale: filiale,
      QJ_Valeur: valeur,
      QJ_Unite: unite,
      QJ_Objectif: objectif,
      QJ_DateMesure: dateMesure,
      QJ_Tendance: tendance,
      QJ_Commentaire: commentaire,
      QJ_Processus: String(
        body.processus ?? "",
      ).trim(),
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
          error: "Impossible de modifier l’indicateur",
          details: await response.text(),
        },
        { status: response.status },
      );
    }

    return NextResponse.json({
      message: "Indicateur modifié avec succès",
    });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Erreur lors de la modification de l’indicateur",
      },
      { status: 500 },
    );
  }
}
export async function DELETE(request: Request) {
  try {
    const accessToken = await getAccessToken();
    const listId = await getIndicateursListId(accessToken);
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
          error: "Impossible de supprimer l’indicateur",
          details: await response.text(),
        },
        { status: response.status },
      );
    }

    return NextResponse.json({
      message: "Indicateur supprimé avec succès",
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