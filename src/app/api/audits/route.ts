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
    `${GRAPH_API}/sites/root/lists?$filter=displayName eq 'QJ_Audits'&$select=id,displayName`,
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
    throw new Error("La liste QJ_Audits est introuvable");
  }

  return listId;
}

export async function GET() {
  try {
    const accessToken = await getAccessToken();
    const listId = await getIndicateursListId(accessToken);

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
    const typeAudit = String(body.typeAudit ?? "").trim();
    const filiale = String(body.filiale ?? "").trim();
    const dateAudit = String(body.dateAudit ?? "").trim();
    const resultatAudit = String(body.resultatAudit ?? "").trim();
    const commentaires = String(body.commentaires ?? "").trim();
    const constatsPointsSensibles = String(
  body.constatsPointsSensibles ?? "",
).trim();

const pistesProgres = String(body.pistesProgres ?? "").trim();

const nonConformites = String(body.nonConformites ?? "").trim();

    const nbNC = Number(body.nbNC);
    const auditeurId = Number(body.auditeurId);

    if (
      !title ||
      !typeAudit ||
      !filiale ||
      !dateAudit ||
      !resultatAudit
    ) {
      return NextResponse.json(
        {
          error:
            "Le nom, le type, la filiale, la date et le résultat sont obligatoires",
        },
        { status: 400 },
      );
    }

    if (!Number.isFinite(nbNC) || nbNC < 0) {
      return NextResponse.json(
        {
          error:
            "Le nombre de non-conformités doit être un nombre positif ou nul",
        },
        { status: 400 },
      );
    }

    if (!Number.isInteger(auditeurId) || auditeurId <= 0) {
      return NextResponse.json(
        {
          error: "Veuillez sélectionner un auditeur SharePoint",
        },
        { status: 400 },
      );
    }

    const dateISO = new Date(
      `${dateAudit}T00:00:00.000Z`,
    ).toISOString();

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
            QJ_TypeAudit: typeAudit,
            "QJ_Filiale@odata.type": "Collection(Edm.String)",
            QJ_Filiale: [filiale],
            QJ_DateAudit: dateISO,
            QJ_ResultatAudit: resultatAudit,
            QJ_NbNC: nbNC,
            "QJ_AuditeurLookupId@odata.type": "Collection(Edm.Int32)",
            QJ_AuditeurLookupId: [auditeurId],
            QJ_Commentaires: commentaires,
            QJ_ConstatsPointsSensibles: constatsPointsSensibles,
            QJ_PistesProgres: pistesProgres,
            QJ_NonConformites: nonConformites,
          },
        }),
        cache: "no-store",
      },
    );

    if (!response.ok) {
      return NextResponse.json(
        {
          error: "Impossible de créer l’audit dans SharePoint",
          details: await response.text(),
        },
        { status: response.status },
      );
    }

    return NextResponse.json(
      {
        message: "Audit créé avec succès",
      },
      { status: 201 },
    );
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Erreur lors de la création de l’audit",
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
const typeAudit = String(body.typeAudit ?? "").trim();
const filiale = String(body.filiale ?? "").trim();
const dateAudit = String(body.dateAudit ?? "").trim();
const resultatAudit = String(body.resultatAudit ?? "").trim();
const commentaires = String(body.commentaires ?? "").trim();
const constatsPointsSensibles = String(
  body.constatsPointsSensibles ?? "",
).trim();

const pistesProgres = String(body.pistesProgres ?? "").trim();

const nonConformites = String(body.nonConformites ?? "").trim();

const nbNC = Number(body.nbNC);
const auditeurId = Number(body.auditeurId);

const dateISO = dateAudit
  ? new Date(`${dateAudit}T00:00:00`).toISOString()
  : null;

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

    if (!Number.isFinite(nbNC) || !Number.isFinite(auditeurId)) {
      return NextResponse.json(
        {
          error: "Le nombre de non-conformités et l'identifiant de l'auditeur doivent être numériques",
        },
        { status: 400 },
      );
    }

    if (!dateAudit || !dateISO) {
  return NextResponse.json(
    {
      error: "La date de l'audit est obligatoire",
    },
    { status: 400 },
  );
}

    const fields = {
  Title: title,
  QJ_TypeAudit: typeAudit,
  "QJ_Filiale@odata.type": "Collection(Edm.String)",
  QJ_Filiale: [filiale],
  QJ_DateAudit: dateISO,
  QJ_ResultatAudit: resultatAudit,
  QJ_NbNC: nbNC,
  "QJ_AuditeurLookupId@odata.type": "Collection(Edm.Int32)",
  QJ_AuditeurLookupId: [auditeurId],
  QJ_Commentaires: commentaires,
  QJ_ConstatsPointsSensibles: constatsPointsSensibles,
  QJ_PistesProgres: pistesProgres,
  QJ_NonConformites: nonConformites,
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
