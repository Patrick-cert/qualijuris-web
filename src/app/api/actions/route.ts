import { NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/auth";

const GRAPH_API = "https://graph.microsoft.com/v1.0";

type ActionInput = {
  title?: string;
  processus?: string;
  typeAction?: string;
  origine?: string;
  constat?: string;
  dateAction?: string;
  dateEcheance?: string;
  tauxRealisation?: number;
  statutAction?: string;
  priorite?: string;
  analyseCauses?: string;
  actionsCorrectives?: string;
  criteresEfficacite?: string;
  typePerimetre?: string;
  groupe?: string;
  filiale?: string;
  piloteNom?: string;
};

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

async function getActionsListId(accessToken: string) {
  const response = await fetch(
    `${GRAPH_API}/sites/root/lists?$filter=displayName eq 'QJ_Actions'&$select=id,displayName`,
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
    throw new Error("La liste QJ_Actions est introuvable");
  }

  return listId;
}

function dateValue(value?: string) {
  return value ? `${value}T00:00:00Z` : undefined;
}

export async function GET() {
  try {
    const accessToken = await getAccessToken();
    const listId = await getActionsListId(accessToken);

    const response = await fetch(
      `${GRAPH_API}/sites/root/lists/${listId}/items?$expand=fields&$top=100`,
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
        { error: "Impossible de lire les actions SharePoint" },
        { status: response.status },
      );
    }

    const data = await response.json();

    const actions = (data.value ?? []).map(
      (item: { id: string; fields?: Record<string, unknown> }) => ({
        id: item.id,
        ...(item.fields ?? {}),
      }),
    );

    return NextResponse.json(actions);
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
    const listId = await getActionsListId(accessToken);
    const body = (await request.json()) as ActionInput;

    const title = String(body.title ?? "").trim();

    if (!title) {
      return NextResponse.json(
        { error: "Le titre de l’action est obligatoire" },
        { status: 400 },
      );
    }

   const fields: Record<string, unknown> = {
  Title: title,
  QJ_Groupe: body.groupe || "QUALIJURIS",
  "QJ_TypePerimetre@odata.type": "Collection(Edm.String)",
  QJ_TypePerimetre: [body.typePerimetre || "Groupe"],
  ...(body.processus ? { QJ_Processus: body.processus } : {}),
  ...(body.typeAction ? { QJ_TypeAction: body.typeAction } : {}),
  ...(body.priorite ? { QJ_Priorite: body.priorite } : {}),
  ...(body.origine ? { QJ_Origine: body.origine } : {}), 
  ...(body.analyseCauses
  ? { QJ_AnalyseCauses: body.analyseCauses }
  : {}),
...(body.actionsCorrectives
  ? { QJ_ActionsCorrectives: body.actionsCorrectives }
  : {}),
...(body.criteresEfficacite
  ? { QJ_CriteresEfficacite: body.criteresEfficacite }
  : {}),
  ...(body.tauxRealisation
  ? { QJ_TauxRealisation: Number(body.tauxRealisation) }
  : {}),
...(body.dateEcheance  
  ? { QJ_DateEcheance: `${body.dateEcheance}T12:00:00Z` }
  : {}),
...(body.dateAction
  ? { QJ_DateAction: `${body.dateAction}T12:00:00Z` }
  : {}),
...(body.statutAction ? { QJ_StatutAction: body.statutAction } : {}),
...(body.filiale ? { QJ_Filiale: body.filiale } : {}),
...(body.piloteNom ? { QJ_PiloteNom: body.piloteNom } : {}),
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
          error: "Impossible de créer l’action dans SharePoint",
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
        error: error instanceof Error ? error.message : "Erreur inconnue",
      },
      { status: 500 },
    );
  }
}

export async function PATCH(request: Request) {
  try {
    const accessToken = await getAccessToken();
    const listId = await getActionsListId(accessToken);
    const body = (await request.json()) as ActionInput & { id?: string };

    const itemId = String(body.id ?? '').trim();

    if (!itemId) {
      return NextResponse.json(
        { error: "L'identifiant de l'action est obligatoire" },
        { status: 400 },
      );
    }

    const nullableText = (value: unknown) => {
  if (value === undefined) return undefined;

  const text = String(value).trim();
  return text === '' ? null : text;
};

const fields: Record<string, unknown> = {
  ...(body.title !== undefined
    ? { Title: nullableText(body.title) }
    : {}),
  ...(body.processus !== undefined
    ? { QJ_Processus: nullableText(body.processus) }
    : {}),
  ...(body.typeAction !== undefined
    ? { QJ_TypeAction: nullableText(body.typeAction) }
    : {}),
  ...(body.origine !== undefined
    ? { QJ_Origine: nullableText(body.origine) }
    : {}),
  ...(body.constat !== undefined
    ? { QJ_Constat: nullableText(body.constat) }
    : {}),
  ...(body.piloteNom !== undefined
    ? { QJ_PiloteNom: nullableText(body.piloteNom) }
    : {}),
  ...(body.dateAction !== undefined
    ? {
        QJ_DateAction: body.dateAction
          ? `${body.dateAction}T12:00:00Z`
          : null,
      }
    : {}),
  ...(body.dateEcheance !== undefined
    ? {
        QJ_DateEcheance: body.dateEcheance
          ? `${body.dateEcheance}T12:00:00Z`
          : null,
      }
    : {}),
  ...(body.tauxRealisation !== undefined
  ? {
      QJ_TauxRealisation:
        String(body.tauxRealisation).trim() === ''
          ? null
          : Number(body.tauxRealisation),
    }
  : {}),
};

    const response = await fetch(
      `${GRAPH_API}/sites/root/lists/${listId}/items/${itemId}/fields`,
      {
        method: 'PATCH',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          Accept: 'application/json',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(fields),
      },
    );

    if (!response.ok) {
      const details = await response.text();

      return NextResponse.json(
        {
          error: "Impossible de modifier l'action dans SharePoint",
          details,
        },
        { status: response.status },
      );
    }

    return NextResponse.json({ ok: true });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : 'Erreur inconnue',
      },
      { status: 500 },
    );
  }
}
export async function DELETE(request: Request) {
  try {
    const accessToken = await getAccessToken();
    const listId = await getActionsListId(accessToken);
    const body = (await request.json()) as { id?: string };

    const itemId = String(body.id ?? '').trim();

    if (!itemId) {
      return NextResponse.json(
        { error: "L'identifiant de l'action est obligatoire" },
        { status: 400 },
      );
    }

    const response = await fetch(
      `${GRAPH_API}/sites/root/lists/${listId}/items/${itemId}`,
      {
        method: 'DELETE',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          Accept: 'application/json',
        },
      },
    );

    if (!response.ok) {
      const details = await response.text();

      return NextResponse.json(
        {
          error: "Impossible de supprimer l'action dans SharePoint",
          details,
        },
        { status: response.status },
      );
    }

    return NextResponse.json({ ok: true });
  } catch (error) {
    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : 'Erreur inconnue',
      },
      { status: 500 },
    );
  }
}