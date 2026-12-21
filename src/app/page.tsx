'use client';
import type { CSSProperties, FormEvent } from "react";
import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import MoveDocumentDialog from "@/app/components/MoveDocumentDialog";

type View = 'Accueil' | 'Étude' | 'Équipe' | 'Politique QSE' | 'Processus' | 'Indicateurs' | 'Alertes' | 'Revue de Direction' | 'Documentation' | 'Audits & NC' | "Plan d'actions QSE" | 'Registre Réglementaire' | 'Risques Stratégiques' | 'Fournisseurs' | 'Environnement' | 'Formation & RH' | 'Documents de travail';

type Action = {
  id: string;
  title: string;
  entity: string;
  owner: string;
  progress: number;
  status: string;
  raw?: Record<string, any>;
};

type FournisseurDocument = {
  id: string;
  name: string;
  webUrl?: string;
  size?: number;
  lastModifiedDateTime?: string;
  QJ_Rubrique?: unknown;
  QJ_TypeDocument?: unknown;
};

function textValue(value: unknown): string {
  if (typeof value === 'string') return value;
  if (typeof value === 'number') return String(value);
  if (value && typeof value === 'object') {
    const objectValue = value as Record<string, unknown>;
    return textValue(objectValue.title ?? objectValue.displayName ?? objectValue.Label ?? objectValue.value);
  }
  return '';
}

function formatDocumentSize(value: unknown): string {
  const size = Number(value ?? 0);

  if (!Number.isFinite(size) || size <= 0) {
    return "Taille inconnue";
  }

  if (size < 1024 * 1024) {
    return `${Math.max(1, Math.round(size / 1024))} Ko`;
  }

  return `${(size / (1024 * 1024)).toFixed(1)} Mo`;
}

function formatDocumentDate(value: unknown): string {
  const rawValue = textValue(value);

  if (!rawValue) {
    return "Date inconnue";
  }

  const date = new Date(rawValue);

  return Number.isNaN(date.getTime())
    ? rawValue
    : date.toLocaleString("fr-FR");
}

function normalizeStatus(value: unknown, progress: number): string {
  const raw = textValue(value).toLowerCase();
  if (raw.includes('termin')) return 'Terminée';
  if (raw.includes('retard')) return 'En retard';
  if (raw.includes('cours')) return 'En cours';
  if (raw.includes('faire')) return 'À faire';
  if (progress >= 100) return 'Terminée';
  return textValue(value) || 'À faire';
}

function normalizeAction(item: Record<string, unknown>): Action {
  const progressValue = Number(item.QJ_TauxRealisation ?? 0);
  const progress = Number.isFinite(progressValue) ? Math.max(0, Math.min(100, progressValue)) : 0;
  const filiale = textValue(item.QJ_Filiale);
  const groupe = textValue(item.QJ_Groupe) || 'Groupe QUALIJURIS';
  const pilote = textValue(item.QJ_Pilote) || textValue(item.QJ_PiloteLookupId) || 'Non renseigné';

  return {
    id: String(item.id),
    raw: item,
    title: textValue(item.Title) || 'Action sans titre',
    entity: filiale || groupe,
    owner: pilote,
    progress,
    status: normalizeStatus(item.QJ_StatutAction, progress),
  };
}

const demoActions: Action[] = [
  { id: "fallback-1", title: 'Centraliser le suivi des actions QSE', entity: 'Groupe QUALIJURIS', owner: 'Patrick Manga', progress: 75, status: 'En cours' },
  { id: "fallback-2", title: 'Mettre à jour la procédure documentaire', entity: 'QJ 58 – Nevers', owner: 'Responsable qualité', progress: 100, status: 'Terminée' },
  { id: "fallback-3", title: "Réaliser l'audit interne annuel", entity: 'QJ 89 – Auxerre', owner: 'Auditeur interne', progress: 50, status: 'En retard' },
  { id: "fallback-4", title: 'Préparer la revue de direction', entity: 'QJ 31 – Toulouse', owner: 'Direction', progress: 30, status: 'En cours' },
];

const menu = [
  { group: 'ACCUEIL', items: ['Accueil'] },
  { group: 'PILOTAGE', items: ['Étude', 'Équipe', 'Politique QSE', 'Processus', 'Indicateurs', 'Alertes', 'Revue de Direction'] },
  { group: 'MODULES SMQE', items: ['Documentation', 'Documents de travail','Audits & NC', "Plan d'actions QSE", 'Registre Réglementaire', 'Risques Stratégiques', 'Fournisseurs', 'Environnement', 'Formation & RH'] },
];

const subsidiaires = ['Tous les périmètres', 'Groupe QUALIJURIS', 'QJ 58 – Nevers', 'QJ 89 – Auxerre', 'QJ 31 – Toulouse', 'QJ 06 – Aix-en-Provence'];

const statusColor: Record<string, { text: string; bg: string }> = {
  'À faire': { text: '#667784', bg: '#eef2f7' },
  'En cours': { text: '#b36b00', bg: '#fff0dc' },
  'Terminée': { text: '#188754', bg: '#dff3ea' },
  'En retard': { text: '#c0392b', bg: '#fae6e3' },
};

export default function Home() {
  const [view, setView] = useState<View>("Accueil");
  const [scope, setScope] = useState('Tous les périmètres');
  const [search, setSearch] = useState('');
  const [actions, setActions] = useState<Action[]>(demoActions);
  const [risquesStrategiques, setRisquesStrategiques] = useState<Record<string, unknown>[]>([]);
  const [registreReglementaire, setRegistreReglementaire] =
  useState<Record<string, unknown>[]>([]);
  const [fournisseurs, setFournisseurs] =
  useState<Record<string, unknown>[]>([]);

  const refreshFournisseurs = async () => {
    try {
      const response = await fetch("/api/fournisseurs", {
        cache: "no-store",
      });

      if (!response.ok) {
        throw new Error(
          "Erreur lors du chargement des fournisseurs",
        );
      }

      const data = await response.json();
      setFournisseurs(Array.isArray(data) ? data : []);
    } catch (error) {
      console.error("Erreur fournisseurs :", error);
      setFournisseurs([]);
    }
  };
  const [environnement, setEnvironnement] =
  useState<Record<string, unknown>[]>([]);
  const [formations, setFormations] =
  useState<Record<string, unknown>[]>([]);
  const [competences, setCompetences] =
    useState<Record<string, unknown>[]>([]);
    const [
    politiqueQse,
    setPolitiqueQse,
  ] = useState<Record<string, unknown> | null>(
    null,
  );
  const [actionsError, setActionsError] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [actionToEdit, setActionToEdit] = useState<Record<string, unknown> | null>(null);
  useEffect(() => {
  if (window.location.hash === "#reglementaire") {
    setView("Registre Réglementaire");
  }

  if (window.location.hash === "#fournisseurs") {
    setView("Fournisseurs");
  }
  if (window.location.hash === "#environnement") {
  setView("Environnement");
}
if (window.location.hash === "#formations") {
  setView("Formation & RH");
}
if (window.location.hash === "#etude") {
  setView("Étude");
}
}, []);
  
  useEffect(() => {
    let cancelled = false;

    fetch('/api/actions', { cache: 'no-store' })
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || 'Impossible de charger les actions');
        return data;
      })
      .then((data: unknown) => {
        if (!cancelled && Array.isArray(data)) {
          setActions(data.map((item) => normalizeAction(item as Record<string, unknown>)));
          setActionsError('');
        }
      })
      .catch((error: unknown) => {
        if (!cancelled) {
          setActionsError(error instanceof Error ? error.message : 'Erreur de chargement');
        }
      });

    return () => {
      cancelled = true;
    };
  }, []);
  useEffect(() => {
  let cancelled = false;

  fetch("/api/risques", { cache: "no-store" })
    .then(async (response) => {
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Impossible de charger les risques");
      }

      return data;
    })
    .then((data: unknown) => {
      if (!cancelled && Array.isArray(data)) {
        setRisquesStrategiques(data as Record<string, unknown>[]);
      }
    })
    .catch(() => {
      if (!cancelled) {
        setRisquesStrategiques([]);
      }
    });

  return () => {
    cancelled = true;
  };
}, []);
useEffect(() => {
  let cancelled = false;

  fetch("/api/reglementaire", { cache: "no-store" })
    .then(async (response) => {
      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.error || "Impossible de charger le registre réglementaire",
        );
      }

      return data;
    })
    .then((data: unknown) => {
      if (!cancelled && Array.isArray(data)) {
        setRegistreReglementaire(data as Record<string, unknown>[]);
      }
    })
    .catch(() => {
      if (!cancelled) {
        setRegistreReglementaire([]);
      }
    });

  return () => {
    cancelled = true;
  };
}, []);
useEffect(() => {
  void refreshFournisseurs();
}, []);
useEffect(() => {
  const loadEnvironnement = async () => {
    try {
      const response = await fetch("/api/environnement", {
        cache: "no-store",
      });

      if (!response.ok) {
        throw new Error(
          "Erreur lors du chargement des mesures environnementales",
        );
      }

      const data = await response.json();
      setEnvironnement(Array.isArray(data) ? data : []);
    } catch (error) {
      console.error("Erreur environnement :", error);
      setEnvironnement([]);
    }
  };

  void loadEnvironnement();
}, []);
const refreshEnvironnement = async () => {
  try {
    const response = await fetch("/api/environnement", {
      cache: "no-store",
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(
        data.error ||
          "Erreur lors de l’actualisation des mesures environnementales",
      );
    }

    setEnvironnement(Array.isArray(data) ? data : []);
  } catch (error) {
    console.error(
      "Erreur lors de l’actualisation de l’environnement :",
      error,
    );
  }
};
const refreshFormations = async () => {
  try {
    const response = await fetch("/api/formations", {
      cache: "no-store",
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(
        data.error || "Erreur lors de l’actualisation des formations",
      );
    }

    setFormations(Array.isArray(data) ? data : []);
  } catch (error) {
    console.error(
      "Erreur lors de l’actualisation des formations :",
      error,
    );
  }
};
const refreshCompetences = async () => {
  try {
    const response = await fetch("/api/competences", {
      cache: "no-store",
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(
        data.error ||
          "Erreur lors de l’actualisation des compétences",
      );
    }

    setCompetences(Array.isArray(data) ? data : []);
  } catch (error) {
    console.error(
      "Erreur lors de l’actualisation des compétences :",
      error,
    );
  }
};
const refreshPolitiqueQse = async () => {
  try {
    const response = await fetch(
      "/api/politique-qse",
      {
        cache: "no-store",
      },
    );

    const data = await response.json();

    if (!response.ok) {
      throw new Error(
        data.error ||
          "Erreur lors du chargement de la Politique QSE",
      );
    }

    setPolitiqueQse(
      Array.isArray(data) && data.length > 0
        ? data[0]
        : null,
    );
  } catch (error) {
    console.error(
      "Erreur lors du chargement de la Politique QSE :",
      error,
    );
  }
};
useEffect(() => {
  void refreshFormations();
  void refreshCompetences();
}, []);

const risquesStrategiquesFiltres = useMemo(() => {
  if (scope === "Tous les périmètres") {
    return risquesStrategiques;
  }

  return risquesStrategiques.filter((risque) => {
    const filiale = risque.QJ_Filiale;

    const valeursFiliale = Array.isArray(filiale)
      ? filiale.map((valeur) => textValue(valeur))
      : [textValue(filiale)];

    return valeursFiliale.includes(scope);
  });
}, [risquesStrategiques, scope]); 
const visibleActions = useMemo(() => {
  const normalizedSearch = search.toLowerCase().trim();

  return actions.filter((action) => {
    const matchesSearch =
      !normalizedSearch ||
      `${action.title} ${action.entity} ${action.owner}`
        .toLowerCase()
        .includes(normalizedSearch);

    const group = textValue(action.raw?.QJ_Groupe);
    const filiale = textValue(action.raw?.QJ_Filiale);

    const matchesScope =
      scope === 'Tous les périmètres' ||
      (scope === 'Groupe QUALIJURIS' && group === 'QUALIJURIS') ||
      filiale === scope;

    return matchesSearch && matchesScope;
  });
}, [actions, search, scope]);
const title = view === 'Accueil' ? 'Tableau de bord' : view;
const handleDelete = async (row: Action) => {
  const confirmed = window.confirm(
    `Voulez-vous supprimer l'action "${row.title}" ?`,
  );

  if (!confirmed) return;

  try {
    const response = await fetch('/api/actions', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: row.id }),
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || 'Suppression impossible');
    }

   setActions((currentActions) =>
  currentActions.filter(
    (action) => action.id !== row.id,
  ),
);

window.alert("Action supprimée avec succès.");
  } catch (error) {
    window.alert(
      error instanceof Error ? error.message : 'Erreur de suppression',
    );
  }
};
  return (
    <main style={styles.app}>
      <aside style={styles.sidebar}>
        <div style={styles.brand}><div style={styles.logo}>QJ</div><div><strong>QUALIJURIS</strong><small style={styles.sidebarMuted}>SMQE ÉDITABLE</small></div></div>
        {menu.map((section) => <div key={section.group} style={styles.menuGroup}><div style={styles.menuTitle}>{section.group}</div>{section.items.map((item) => <button key={item} onClick={() => {
  if (item === "Indicateurs") {
  window.location.href = "/indicateurs";
  return;
}

if (item === "Revue de Direction") {
  window.location.href = "/revue-direction";
  return;
}

if (item === "Documentation") {
  window.location.href = "/documents";
  return;
}
if (item === "Formation & RH") {
  window.location.href = "/formation-rh";
  return;
}
if (item === "Documents de travail") {
  window.location.href = "/documents-travail";
  return;
}
if (item === "Risques Stratégiques") {
  window.location.href = "/risques";
  return;
}
if (item === "Audits & NC") {
  window.location.href = "/audits";
  return;
}

setView(item as View);
}} style={view === item ? styles.menuActive : styles.menuItem}><span style={styles.menuBullet}>{view === item ? '●' : '○'}</span>{item}</button>)}</div>)}
        <div style={styles.menuGroup}><div style={styles.menuTitle}>FILIALES</div>{subsidiaires.map((item) => <button key={item} onClick={() => setScope(item)} style={styles.menuItem}><span style={styles.pinkBullet}>●</span>{item}</button>)}</div>
      
            </aside>

      <section style={styles.main}>
        <header style={styles.header}><div><div style={styles.breadcrumb}>QUALIJURIS / {scope}</div><h1 style={styles.h1}>{title}</h1></div><div style={styles.headerRight}><select value={scope} onChange={(e) => setScope(e.target.value)} style={styles.select}>{subsidiaires.map((item) => <option key={item}>{item}</option>)}</select><span style={styles.bell}>●</span><div style={styles.avatar}>PM</div><div><strong>Patrick Manga</strong><small style={styles.muted}>Administrateur</small></div></div></header>
        <div style={styles.content}>{actionsError && <div style={{ ...styles.panel, color: '#b45309' }}>Connexion SharePoint : {actionsError}</div>}{view === 'Accueil' ? (
  <Dashboard
    setView={setView}
    scope={scope}
    rows={visibleActions}
    onNewAction={() => setFormOpen(true)}
    onEdit={(row) => {
      setActionToEdit(row as Record<string, unknown>);
      setFormOpen(true);
    }}
    onDelete={handleDelete}
  />
) : view === "Plan d'actions QSE" ? (
  <Actions
  rows={visibleActions}
  search={search}
  setSearch={setSearch}
  onNewAction={() => setFormOpen(true)}
  onEdit={(row) => {
    setActionToEdit(row as Record<string, unknown>);
    setFormOpen(true);
  }}
  onDelete={handleDelete}
/>
) : (
  <>
    <Module
  title={view}
  scope={scope}
  onNavigate={setView}
  risquesStrategiques={risquesStrategiquesFiltres}
  registreReglementaire={registreReglementaire}
  onRegistreReglementaireChange={(updater) =>
    setRegistreReglementaire(updater)
  }
  fournisseurs={fournisseurs}
  onFournisseursRefresh={refreshFournisseurs}
environnement={environnement}
formations={formations}
competences={competences}
onCompetencesRefresh={refreshCompetences}
onEnvironnementRefresh={refreshEnvironnement}
onFormationsRefresh={refreshFormations}
/>

    {view === "Audits & NC" && (
  <Link
    href="/audits"
    style={{
      display: "inline-block",
      marginTop: "20px",
      padding: "12px 18px",
      borderRadius: "8px",
      background: "#1d4ed8",
      color: "#ffffff",
      textDecoration: "none",
      fontWeight: 600,
    }}
  >
    Accéder aux audits
  </Link>
)}

    {view === "Documentation" && (
      <Link
        href="/documents"
        style={{
          display: "inline-block",
          marginTop: "20px",
          padding: "12px 18px",
          borderRadius: "8px",
          background: "#1d4ed8",
          color: "#ffffff",
          textDecoration: "none",
          fontWeight: 600,
        }}
      >
        Ouvrir les documents QSE
      </Link>
    )}
    {view === "Indicateurs" && (
  <Link
    href="/indicateurs"
    style={{
      display: "inline-block",
      marginTop: "20px",
      padding: "12px 18px",
      borderRadius: "8px",
      background: "#1d4ed8",
      color: "#ffffff",
      textDecoration: "none",
      fontWeight: 600,
    }}
  >
    Ouvrir les indicateurs QSE
  </Link>
)}
  </>
)}
{formOpen && (
  <ActionForm
  onClose={() => {
    setFormOpen(false);
    setActionToEdit(null);
  }}
  actionToEdit={actionToEdit}
/>
)}
</div>
</section>
</main>
);
}

function Dashboard({
  setView,
  scope,
  rows,
  onNewAction,
  onEdit,
  onDelete,
}: {
  setView: (view: View) => void;
  scope: string;
  rows: Action[];
  onNewAction: () => void;
  onEdit: (row: Action) => void;
  onDelete: (row: Action) => void;
}) {
  const overdueCount = rows.filter((row) => row.status === 'En retard').length;
  const averageProgress = rows.length ? Math.round(rows.reduce((total, row) => total + row.progress, 0) / rows.length) : 0;

  return <><div style={styles.heading}><div><div style={styles.muted}>Vue active : {scope}</div><h2 style={styles.h2}>Bonjour Patrick,</h2><p style={styles.muted}>Voici la synthèse de votre activité SMQE.</p></div><button style={styles.primary} onClick={onNewAction}>+ Nouvelle action</button></div><div style={styles.cards}><Card label="Actions QSE" value={String(rows.length)} note={overdueCount + ' en retard'} color="#123b66" /><Card label="Risques critiques" value="3" note="2 plans urgents" color="#c0392b" /><Card label="Audits à venir" value="7" note="Prochain : 04 nov." color="#e98924" /><Card label="Conformité globale" value="86 %" note="+4 % ce mois" color="#188754" /></div><div style={styles.columns}><div style={styles.panel}><h3 style={styles.h3}>Pilotage consolidé</h3><p style={styles.muted}>Vue Groupe et Filiales</p><div style={styles.progressGrid}><Progress label="Actions" value={averageProgress} /><Progress label="Audits" value={65} /><Progress label="Documents" value={92} /></div><div style={styles.chart}>{[45, 58, 52, 70, 64, 80, 86].map((value, i) => <div key={i} style={styles.barColumn}><div style={{ ...styles.bar, height: `${value}%` }} /><small>{['Avr', 'Mai', 'Juin', 'Juil', 'Août', 'Sept', 'Oct'][i]}</small></div>)}</div></div><div style={styles.panel}><h3 style={styles.h3}>Alertes prioritaires</h3><p style={styles.muted}>À traiter cette semaine</p><Alert text="3 risques critiques" color="#c0392b" /><Alert text="4 actions en retard" color="#e98924" /><Alert text="2 audits à préparer" color="#123b66" /><Alert text="1 exigence réglementaire" color="#c0392b" /></div></div><div style={styles.panel}><div style={styles.panelTop}><div><h3 style={styles.h3}>Dernières actions QSE</h3><p style={styles.muted}>Données du périmètre courant</p></div><button style={styles.link} onClick={() => setView("Plan d'actions QSE")}>Ouvrir le plan d'actions ↗</button></div><ActionTable
  rows={rows}
  onEdit={onEdit}
  onDelete={onDelete}
/></div></>;
}



type ActionFormState = {
  title: string;
  processus: string;
  typeAction: string;
  origine: string;
  constat: string;
  dateEcheance: string;
  dateAction: string;
  piloteNom: string;
  analyseCauses: string;
  actionsCorrectives: string;
  criteresEfficacite: string;
  tauxRealisation: string;
  statutAction: string;
  priorite: string;
  typePerimetre: string;
  groupe: string;
  filiale: string;
};

function ActionForm({
  onClose,
  actionToEdit,
}: {
  onClose: () => void;
  actionToEdit: { raw?: Record<string, any> } | null;
}) {
  const [form, setForm] = useState<ActionFormState>({
    title: '', processus: '', typeAction: '', origine: '', constat: '',
    dateEcheance: '', statutAction: 'À faire', priorite: 'Normale',
    dateAction: '',
    typePerimetre: 'Groupe', groupe: 'QUALIJURIS', filiale: '',
    piloteNom: '',
    analyseCauses: '',
    actionsCorrectives: '',
    criteresEfficacite: '',
    tauxRealisation: '0',
  });
  useEffect(() => {
    const raw = actionToEdit?.raw;
    if (!raw) return;

    const value = (field: unknown) =>
      Array.isArray(field) ? field.join(', ') : textValue(field);

    const dateValue = (field: unknown) => value(field).slice(0, 10);

    setForm({
      title: value(raw.Title),
      processus: value(raw.QJ_Processus),
      typeAction: value(raw.QJ_TypeAction),
      origine: value(raw.QJ_Origine),
      constat: value(raw.QJ_Constat),
      dateEcheance: dateValue(raw.QJ_DateEcheance),
      statutAction: value(raw.QJ_StatutAction) || 'À faire',
      priorite: value(raw.QJ_Priorite) || 'Normale',
      dateAction: dateValue(raw.QJ_DateAction),
      typePerimetre: value(raw.QJ_TypePerimetre) || 'Groupe',
      groupe: value(raw.QJ_Groupe) || 'QUALIJURIS',
      filiale: value(raw.QJ_Filiale),
      piloteNom: value(raw.QJ_PiloteNom),
      analyseCauses: value(raw.QJ_AnalyseCauses),
      actionsCorrectives: value(raw.QJ_ActionsCorrectives),
      criteresEfficacite: value(raw.QJ_CriteresEfficacite),
      tauxRealisation: value(raw.QJ_TauxRealisation),
    });
  }, [actionToEdit]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const update = (field: keyof ActionFormState, value: string) => setForm((current) => ({ ...current, [field]: value }));

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError('');
    try {
      const response = await fetch('/api/actions', {
        method: actionToEdit ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(
  actionToEdit
    ? {
        id: actionToEdit.raw?.id ?? (actionToEdit as Record<string, any>).id,
        ...form,
      }
    : form
),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(
          [data.error, data.details].filter(Boolean).join(": ") ||
          "Création impossible",
        );
      }
      window.location.assign("/#fournisseurs");
    } catch (submissionError) {
      setError(submissionError instanceof Error ? submissionError.message : 'Erreur de création');
      setSaving(false);
    }
  }

  const fieldStyle: CSSProperties = { display: 'flex', flexDirection: 'column', gap: 5 };
  const inputStyle: CSSProperties = { border: '1px solid #d8e2eb', borderRadius: 6, padding: 10, fontSize: 13 };

  return <div style={{ position: 'fixed', inset: 0, background: 'rgba(18,59,102,.35)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 10, padding: 20 }}>
    <div style={{ background: '#fff', borderRadius: 10, width: 'min(760px, 100%)', maxHeight: '90vh', overflow: 'auto', padding: 24 }}>
      <div style={styles.panelTop}><div><h2 style={styles.h2}>
  {actionToEdit ? 'Modifier l’action QSE' : 'Nouvelle action QSE'}
</h2><p style={styles.muted}>
  {actionToEdit
    ? 'Modification dans la liste SharePoint QJ_Actions.'
    : 'Création dans la liste SharePoint QJ_Actions.'}
</p></div><button type="button" onClick={onClose} style={styles.link}>Fermer</button></div>
      <form onSubmit={submit} style={{ display: 'grid', gap: 14 }}>
        <label style={fieldStyle}>Titre de l’action *<input required value={form.title} onChange={(e) => update('title', e.target.value)} style={inputStyle} /></label>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
          <label style={fieldStyle}>
            Processus
            <select
              value={form.processus}
              onChange={(e) => update('processus', e.target.value)}
              style={inputStyle}
            >
              <option value="">Sélectionner...</option>
              <option value="Pilotage et Management (Lignes directrices)">
                Pilotage et Management (Lignes directrices)
              </option>
              <option value="Système de Management et Amélioration Continue">
                Système de Management et Amélioration Continue
              </option>
              <option value="RECOUVRER JUDICIAIRE">RECOUVRER JUDICIAIRE</option>
              <option value="RECOUVRER AMIABLE">RECOUVRER AMIABLE</option>
              <option value="CONSTATER">CONSTATER</option>
              <option value="ACTER">ACTER</option>
              <option value="Ressources humaines">Ressources humaines</option>
              <option value="Matériel, immobilier">Matériel, immobilier</option>
              <option value="Système d’informations">
                Système d’informations
              </option>
            </select>
          </label>
          <label style={fieldStyle}>
            Type d’action
            <select
              value={form.typeAction}
              onChange={(e) => update('typeAction', e.target.value)}
              style={inputStyle}
            >
              <option value="">Sélectionner...</option>
              <option value="Correction immédiate">Correction immédiate</option>
              <option value="Action corrective">Action corrective</option>
              <option value="Action préventive">Action préventive</option>
              <option value="Action d’amélioration">Action d’amélioration</option>
              <option value="Action réglementaire">Action réglementaire</option>
              <option value="Action environnementale">Action environnementale</option>
              <option value="Autre">Autre</option>
            </select>
          </label>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
          <label style={fieldStyle}>
            Origine
            <select
              value={form.origine}
              onChange={(e) => update('origine', e.target.value)}
              style={inputStyle}
            >
              <option value="">Sélectionner...</option>
              <option value="Revue de direction">Revue de direction</option>
              <option value="Audit interne">Audit interne</option>
              <option value="Audit externe">Audit externe</option>
              <option value="Non-conformité">Non-conformité</option>
              <option value="Réclamation client">Réclamation client</option>
              <option value="Analyse des risques">Analyse des risques</option>
              <option value="Exigence réglementaire">Exigence réglementaire</option>
              <option value="Environnement">Environnement</option>
              <option value="Amélioration continue">Amélioration continue</option>
            </select>
          </label>
          <label style={fieldStyle}>Date d’échéance<input type="date" value={form.dateEcheance} onChange={(e) => update('dateEcheance', e.target.value)} style={inputStyle} /></label><label style={fieldStyle}>
            Date de l’action
            <input
              type="date"
              value={form.dateAction}
              onChange={(e) => update('dateAction', e.target.value)}
              style={inputStyle}
            />
          </label>
          <label style={fieldStyle}>
            Pilote
            <input
              value={form.piloteNom}
              onChange={(e) => update('piloteNom', e.target.value)}
              placeholder="Nom du pilote"
              style={inputStyle}
            />
          </label>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 14 }}>
          <label style={fieldStyle}>Statut<select value={form.statutAction} onChange={(e) => update('statutAction', e.target.value)} style={inputStyle}><option>À faire</option><option>En cours</option><option>Terminée</option><option>En retard</option></select></label>
          <label style={fieldStyle}>
            Priorité
            <select
              value={form.priorite}
              onChange={(e) => update('priorite', e.target.value)}
              style={inputStyle}
            >
              <option value="Normale">Normale</option>
              <option value="Critique">Critique</option>
              <option value="Haute">Haute</option>
              <option value="Basse">Basse</option>
            </select>
          </label>
          <label style={fieldStyle}>Périmètre<select value={form.typePerimetre} onChange={(e) => update('typePerimetre', e.target.value)} style={inputStyle}><option>Groupe</option><option>Filiale</option></select></label>
          <label style={fieldStyle}>
            Filiale
            <select
              value={form.filiale}
              onChange={(e) => update('filiale', e.target.value)}
              style={inputStyle}
            >
              <option value="">Toutes les filiales</option>
              <option value="QJ 58 – Nevers">QJ 58 – Nevers</option>
              <option value="QJ 89 – Auxerre">QJ 89 – Auxerre</option>
              <option value="QJ 31 – Toulouse">QJ 31 – Toulouse</option>
              <option value="QJ 06 – Aix-en-Provence">
                QJ 06 – Aix-en-Provence
              </option>
            </select>
          </label>
        </div>
        <label style={fieldStyle}>Constat<textarea value={form.constat} onChange={(e) => update('constat', e.target.value)} style={{ ...inputStyle, minHeight: 80 }} /></label>
        <label style={fieldStyle}>
          Analyse des causes
          <textarea
            value={form.analyseCauses}
            onChange={(e) => update('analyseCauses', e.target.value)}
            style={{ ...inputStyle, minHeight: 80 }}
          />
        </label>
        <label style={fieldStyle}>
          Actions correctives
          <textarea
            value={form.actionsCorrectives}
            onChange={(e) => update('actionsCorrectives', e.target.value)}
            style={{ ...inputStyle, minHeight: 80 }}
          />
        </label>
        <label style={fieldStyle}>
          Critères d’efficacité
          <textarea
            value={form.criteresEfficacite}
            onChange={(e) => update('criteresEfficacite', e.target.value)}
            style={{ ...inputStyle, minHeight: 80 }}
          />
        </label>
        <label style={fieldStyle}>
          Taux de réalisation (%)
          <input
            type="number"
            min={0}
            max={100}
            value={form.tauxRealisation}
            onChange={(e) => update('tauxRealisation', e.target.value)}
            style={inputStyle}
          />
        </label>
        {error && <div style={{ color: '#c0392b', background: '#fae6e3', padding: 10, borderRadius: 6 }}>{error}</div>}
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}><button type="button" onClick={onClose} style={{ ...styles.link, padding: '10px 14px' }}>Annuler</button><button type="submit" disabled={saving} style={styles.primary}>{saving
  ? 'Enregistrement...'
  : actionToEdit
    ? 'Enregistrer les modifications'
    : 'Créer l’action'}</button></div>
      </form>
    </div>

  </div>;
  }

function Card({ label, value, note, color }: { label: string; value: string; note: string; color: string }) { return <div style={styles.card}><div style={styles.muted}>{label}</div><strong style={{ ...styles.cardValue, color }}>{value}</strong><small style={styles.muted}>{note}</small></div>; }
function Progress({ label, value }: { label: string; value: number }) { return <div><div style={styles.progressTop}><span>{label}</span><b>{value}%</b></div><div style={styles.track}><div style={{ ...styles.fill, width: `${value}%` }} /></div></div>; }
function Alert({ text, color }: { text: string; color: string }) { return <div style={styles.alert}><span style={{ ...styles.alertDot, background: color }} />{text}<span style={styles.arrow}>›</span></div>; }
function Actions({ rows, search, setSearch, onNewAction, onEdit, onDelete}: { rows: Action[]; search: string; setSearch: (value: string) => void; onNewAction: () => void; onEdit: (row: Action) => void; onDelete: (row: Action) => void; }) { return <><div style={styles.heading}><div><div style={styles.muted}>MODULES SMQE</div><h2 style={styles.h2}>Plan d'actions QSE</h2><p style={styles.muted}>Création, suivi et clôture des actions.</p></div><button style={styles.primary} onClick={onNewAction}>+ Nouvelle action</button></div><div style={styles.panel}><input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Rechercher une action, une filiale ou un responsable..." style={styles.search} /></div><div style={styles.panel}><ActionTable
  rows={rows}
  onEdit={onEdit}
  onDelete={onDelete}
/></div></>; }
function ActionTable({
  rows,
  onEdit,
  onDelete,
}: {
  rows: Action[];
  onEdit: (row: Action) => void;
  onDelete: (row: Action) => void;
}) {
  return (
    <div style={{ overflowX: 'auto' }}>
      <table style={styles.table}>
        <thead>
          <tr>
            <th>Action</th>
            <th>Entité</th>
            <th>Responsable</th>
            <th>Avancement</th>
            <th>Statut</th>
            <th>Actions</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.id}>
              <td>{row.title}</td>
              <td>{row.entity}</td>
              <td>{row.owner}</td>
              <td>{row.progress}%</td>
              <td>{row.status}</td>
              <td>
                <button
                  type="button"
                  onClick={() => onEdit(row)}
                  style={{
                    ...styles.link,
                    border: 0,
                    background: 'none',
                    cursor: 'pointer',
                    padding: 0,
                  }}
                >
                  Modifier
                </button>
                <button
  type="button"
  onClick={() => onDelete(row)}
  style={{
    ...styles.link,
    border: 0,
    background: 'none',
    cursor: 'pointer',
    padding: 0,
    color: '#b42318',
    marginLeft: 10,
  }}
>
  Supprimer
</button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
function Module({
  title,
  scope,
  onNavigate,
  risquesStrategiques,
  registreReglementaire,
  onRegistreReglementaireChange,
  fournisseurs,
  onFournisseursRefresh,
  environnement,
  onEnvironnementRefresh,
  onFormationsRefresh,
  formations,
  competences,
  onCompetencesRefresh,
}: {
  title: View;
  scope: string;
  onNavigate: (view: View) => void;
  risquesStrategiques: Record<string, unknown>[];
  registreReglementaire: Record<string, unknown>[];
  onRegistreReglementaireChange: (
  updater: (
    current: Record<string, unknown>[],
  ) => Record<string, unknown>[],
) => void;
  fournisseurs: Record<string, unknown>[];
  onFournisseursRefresh: () => Promise<void>;
  environnement: Record<string, unknown>[];
  onEnvironnementRefresh: () => Promise<void>;
  onFormationsRefresh: () => Promise<void>;
  formations: Record<string, unknown>[];
  competences: Record<string, unknown>[];
  onCompetencesRefresh: () => Promise<void>;
}) {
  const [etudes, setEtudes] = useState<Record<string, unknown>[]>([]);
  const [etudesLoading, setEtudesLoading] = useState(false);
  const [etudesError, setEtudesError] = useState("");
  const [processus, setProcessus] = useState<
    Record<string, unknown>[]
  >([]);
  const [processusLoading, setProcessusLoading] =
    useState(false);
  const [processusError, setProcessusError] =
    useState("");
  const [equipe, setEquipe] = useState<
    Record<string, unknown>[]
  >([]);
  const [equipeLoading, setEquipeLoading] = useState(false);
  const [equipeError, setEquipeError] = useState("");
  const [
    collaborateurSelectionne,
    setCollaborateurSelectionne,
  ] = useState<Record<string, unknown> | null>(null);
  const [
    competenceFormOpen,
    setCompetenceFormOpen,
  ] = useState(false);

  const [
    competenceEnEdition,
    setCompetenceEnEdition,
  ] = useState<Record<string, unknown> | null>(null);

  const [competenceNom, setCompetenceNom] =
    useState("");

  const [competenceNiveau, setCompetenceNiveau] =
    useState("0 : Non acquis / hors périmètre");

  const [competenceCommentaires, setCompetenceCommentaires] =
    useState("");

  const [competenceOrdre, setCompetenceOrdre] =
    useState("0");

  const [
    competenceSubmitting,
    setCompetenceSubmitting,
  ] = useState(false);

  const [competenceError, setCompetenceError] =
    useState("");
  const [etudeFormOpen, setEtudeFormOpen] = useState(false);
  const [etudeEnEdition, setEtudeEnEdition] =
    useState<Record<string, unknown> | null>(null);
  const [etudeSaving, setEtudeSaving] = useState(false);
  const etudeSubmittingRef = useRef(false);
  const [processusFormOpen, setProcessusFormOpen] =
    useState(false);

  const [
    processusSelectionne,
    setProcessusSelectionne,
  ] = useState<Record<string, unknown> | null>(
    null,
  );
  const [
    processusEnEdition,
    setProcessusEnEdition,
  ] = useState<Record<string, unknown> | null>(
    null,
  );

  const [processusSaving, setProcessusSaving] =
    useState(false);

  const [processusTitre, setProcessusTitre] =
    useState("");
  const [processusCategorie, setProcessusCategorie] =
    useState("Réalisation");
  const [processusFinalite, setProcessusFinalite] =
    useState("");
  const [processusDonneesEntree, setProcessusDonneesEntree] =
    useState("");
  const [processusDonneesSortie, setProcessusDonneesSortie] =
    useState("");
  const [processusActivites, setProcessusActivites] =
    useState("");
  const [processusRisques, setProcessusRisques] =
    useState("");
  const [processusIndicateurs, setProcessusIndicateurs] =
    useState("");
  const [processusPilote, setProcessusPilote] =
    useState("");
  const [processusIcone, setProcessusIcone] =
    useState("⚙️");
  const [processusOrdre, setProcessusOrdre] =
    useState("1");

  const [titreEtude, setTitreEtude] = useState("");
  const [typeBlocEtude, setTypeBlocEtude] =
    useState("Configuration");
  const [ordreBlocEtude, setOrdreBlocEtude] = useState("1");
  const [titreBlocEtude, setTitreBlocEtude] = useState("");
  const [contenuBlocEtude, setContenuBlocEtude] = useState("");

  const [recapUploading, setRecapUploading] = useState(false);
  const [fournisseursRecapDocuments, setFournisseursRecapDocuments] =
    useState<FournisseurDocument[]>([]);
  const [recapDocumentsLoading, setRecapDocumentsLoading] = useState(false);
  const [recapDocumentsError, setRecapDocumentsError] = useState("");
  const [movingFournisseurDocument, setMovingFournisseurDocument] =
    useState<FournisseurDocument | null>(null);

  async function loadFournisseursRecapDocuments() {
    setRecapDocumentsLoading(true);
    setRecapDocumentsError("");

    try {
      const year = new Date().getFullYear();
      const response = await fetch(
        `/api/documents-travail?year=${year}`,
        { cache: "no-store" },
      );
      const data = await response.json().catch(() => null);

      if (!response.ok) {
        throw new Error(
          data?.error ||
            "Impossible de charger les documents fournisseurs.",
        );
      }

      const documents = Array.isArray(data?.documents)
        ? data.documents
        : [];

      const supplierDocuments = documents.filter(
        (document: FournisseurDocument) => {
          const rubrique = textValue(document.QJ_Rubrique)
            .trim()
            .toLowerCase();
          const typeDocument = textValue(document.QJ_TypeDocument)
            .trim()
            .toLowerCase();

          return (
            rubrique === "fournisseurs" ||
            typeDocument.includes("récapitulatif fournisseurs") ||
            typeDocument.includes("recapitulatif fournisseurs")
          );
        },
      );

      setFournisseursRecapDocuments(supplierDocuments);
    } catch (error) {
      setFournisseursRecapDocuments([]);
      setRecapDocumentsError(
        error instanceof Error
          ? error.message
          : "Erreur lors du chargement des documents fournisseurs.",
      );
    } finally {
      setRecapDocumentsLoading(false);
    }
  }

  async function handleDeleteFournisseurDocument(
    document: FournisseurDocument,
  ) {
    const confirmed = window.confirm(
      `Voulez-vous supprimer "${document.name}" ?`,
    );

    if (!confirmed) {
      return;
    }

    try {
      const response = await fetch(
        `/api/documents-travail?id=${encodeURIComponent(document.id)}`,
        { method: "DELETE" },
      );
      const data = await response.json().catch(() => null);

      if (!response.ok) {
        throw new Error(data?.error || "Suppression impossible");
      }

      await loadFournisseursRecapDocuments();
      window.alert("Document supprimé avec succès.");
    } catch (error) {
      window.alert(
        error instanceof Error
          ? error.message
          : "Erreur de suppression",
      );
    }
  }

  async function handleRenameFournisseurDocument(
    document: FournisseurDocument,
  ) {
    const newName = window.prompt(
      "Nouveau nom du fichier :",
      document.name,
    )?.trim();

    if (!newName || newName === document.name) {
      return;
    }

    try {
      const response = await fetch("/api/documents-travail", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          id: document.id,
          name: newName,
        }),
      });
      const data = await response.json().catch(() => null);

      if (!response.ok) {
        throw new Error(data?.error || "Renommage impossible");
      }

      await loadFournisseursRecapDocuments();
      window.alert("Document renommé avec succès.");
    } catch (error) {
      window.alert(
        error instanceof Error
          ? error.message
          : "Erreur de renommage",
      );
    }
  }

  useEffect(() => {
    if (title !== "Fournisseurs") {
      return;
    }

    void loadFournisseursRecapDocuments();
  }, [title]);

  async function handleUploadFournisseursRecap(
    event: FormEvent<HTMLFormElement>,
  ) {
    event.preventDefault();

    const form = event.currentTarget;
    const input = form.elements.namedItem(
      "fournisseursRecapFile",
    ) as HTMLInputElement | null;
    const file = input?.files?.[0];

    if (!file) {
      window.alert(
        "Sélectionnez un document récapitulatif.",
      );
      return;
    }

    const formData = new FormData();
    formData.append("file", file);
    formData.append("year", String(new Date().getFullYear()));
    formData.append("rubrique", "Fournisseurs");
    formData.append("filiale", "Groupe QUALIJURIS");
    formData.append(
      "typeDocument",
      "Récapitulatif fournisseurs",
    );
    formData.append(
      "dateDocument",
      new Date().toISOString().slice(0, 10),
    );
    formData.append("statut", "Validé");

    setRecapUploading(true);

    try {
      const response = await fetch(
        "/api/documents-travail",
        {
          method: "POST",
          body: formData,
        },
      );

      const data = await response.json();

      if (!response.ok && response.status !== 207) {
        throw new Error(
          data?.error ||
            "Impossible de téléverser le récapitulatif",
        );
      }

      form.reset();
      await loadFournisseursRecapDocuments();
      window.alert(
        "Document récapitulatif ajouté dans Documents de travail.",
      );
    } catch (error) {
      window.alert(
        error instanceof Error
          ? error.message
          : "Erreur lors du téléversement du récapitulatif",
      );
    } finally {
      setRecapUploading(false);
    }
  }

  useEffect(() => {
    if (title !== "Étude") {
      return;
    }

    let cancelled = false;

    const loadEtudes = async () => {
      setEtudesLoading(true);
      setEtudesError("");

      try {
        const response = await fetch("/api/etudes", {
          cache: "no-store",
        });

        const data = await response.json();

        if (!response.ok) {
          throw new Error(
            data.error ?? "Impossible de charger les blocs d'étude",
          );
        }

        if (!cancelled) {
          setEtudes(Array.isArray(data) ? data : []);
        }
      } catch (error) {
        if (!cancelled) {
          setEtudes([]);
          setEtudesError(
            error instanceof Error
              ? error.message
              : "Erreur lors du chargement des blocs d'étude",
          );
        }
      } finally {
        if (!cancelled) {
          setEtudesLoading(false);
        }
      }
    };

    void loadEtudes();

    return () => {
      cancelled = true;
    };
  }, [title]);
  useEffect(() => {
    if (title !== "Processus") {
      return;
    }

    let cancelled = false;

    const loadProcessus = async () => {
      setProcessusLoading(true);
      setProcessusError("");

      try {
        const response = await fetch("/api/processus", {
          cache: "no-store",
        });

        const data = await response.json();

        if (!response.ok) {
          throw new Error(
            data.error ?? "Impossible de charger les processus",
          );
        }

        if (!cancelled) {
          setProcessus(Array.isArray(data) ? data : []);
        }
      } catch (error) {
        if (!cancelled) {
          setProcessus([]);
          setProcessusError(
            error instanceof Error
              ? error.message
              : "Erreur lors du chargement des processus",
          );
        }
      } finally {
        if (!cancelled) {
          setProcessusLoading(false);
        }
      }
    };

    void loadProcessus();

    return () => {
      cancelled = true;
    };
  }, [title]);
  useEffect(() => {
    if (title !== "Équipe") {
      return;
    }

    let cancelled = false;

    const loadEquipe = async () => {
      setEquipeLoading(true);
      setEquipeError("");

      try {
        const response = await fetch("/api/equipe", {
          cache: "no-store",
        });

        const data = await response.json();

        if (!response.ok) {
          throw new Error(
            data.error ?? "Impossible de charger l'équipe",
          );
        }

        if (!cancelled) {
          setEquipe(Array.isArray(data) ? data : []);
        }
      } catch (error) {
        if (!cancelled) {
          setEquipe([]);
          setEquipeError(
            error instanceof Error
              ? error.message
              : "Erreur lors du chargement de l'équipe",
          );
        }
      } finally {
        if (!cancelled) {
          setEquipeLoading(false);
        }
      }
    };

    void loadEquipe();

    return () => {
      cancelled = true;
    };
  }, [title]);
  const isRisquesStrategiques = title === "Risques Stratégiques";
  const [reglementaireFormOpen, setReglementaireFormOpen] =
  useState(false);
  const [reglementaireEditingId, setReglementaireEditingId] =
  useState<string | null>(null);
  const [exigenceReglementaire, setExigenceReglementaire] =
  useState("");
  const [domaineReglementaire, setDomaineReglementaire] =
  useState("");
  const [filialeReglementaire, setFilialeReglementaire] =
  useState("");
  const [statutConformiteReglementaire, setStatutConformiteReglementaire] =
  useState("Non évalué");
  const [dateVerificationReglementaire, setDateVerificationReglementaire] =
  useState("");
  const [ecartReglementaire, setEcartReglementaire] =
  useState("");
  const [actionCorrectiveReglementaire, setActionCorrectiveReglementaire] =
  useState("");
  const [fournisseurFormOpen, setFournisseurFormOpen] =
  useState(false);
  const [fournisseurEnEdition, setFournisseurEnEdition] =
  useState<Record<string, unknown> | null>(null);

const [nomFournisseur, setNomFournisseur] =
  useState("");

const [categorieFournisseur, setCategorieFournisseur] =
  useState("");

const [typeProduitServiceFournisseur, setTypeProduitServiceFournisseur] =
  useState("");

const [filialeFournisseur, setFilialeFournisseur] =
  useState("");

const [fournisseurCritique, setFournisseurCritique] =
  useState("");

const [evaluationAnnuelleFournisseur, setEvaluationAnnuelleFournisseur] =
  useState("Non évalué");

const [contactFournisseur, setContactFournisseur] =
  useState("");

const [commentairesFournisseur, setCommentairesFournisseur] =
  useState("");
  const [environnementFormOpen, setEnvironnementFormOpen] =
  useState(false);

const [environnementEnEdition, setEnvironnementEnEdition] =
  useState<Record<string, unknown> | null>(null);

const [nomMesureEnvironnement, setNomMesureEnvironnement] =
  useState("");

const [filialeEnvironnement, setFilialeEnvironnement] =
  useState("");

const [typeMesureEnvironnement, setTypeMesureEnvironnement] =
  useState("");

const [valeurEnvironnement, setValeurEnvironnement] =
  useState("");

const [uniteEnvironnement, setUniteEnvironnement] =
  useState("");

const [dateMesureEnvironnement, setDateMesureEnvironnement] =
  useState("");

const [objectifEnvironnement, setObjectifEnvironnement] =
  useState("");

const [commentaireEnvironnement, setCommentaireEnvironnement] =
  useState("");
  const [formationFormOpen, setFormationFormOpen] =
  useState(false);
  const [formationEnEdition, setFormationEnEdition] =
  useState<Record<string, unknown> | null>(null);
  const [formationSaving, setFormationSaving] =
  useState(false);
  const formationSubmittingRef = useRef(false);
  const [nomFormation, setNomFormation] =
  useState("");

const [collaborateurFormation, setCollaborateurFormation] =
  useState("");

const [filialeFormation, setFilialeFormation] =
  useState("");

const [dateFormation, setDateFormation] =
  useState("");

const [dateEcheanceFormation, setDateEcheanceFormation] =
  useState("");

const [organismeFormation, setOrganismeFormation] =
  useState("");

const [statutFormation, setStatutFormation] =
  useState("A planifier");

const [commentairesFormation, setCommentairesFormation] =
  useState("");
  useEffect(() => {
  const anchorId =
    title === "Registre Réglementaire"
      ? "reglementaire"
      : title === "Fournisseurs"
        ? "fournisseurs"
        : null;

  if (anchorId && window.location.hash === `#${anchorId}`) {
    window.setTimeout(() => {
      document.getElementById(anchorId)?.scrollIntoView({
        behavior: "smooth",
        block: "start",
      });
    }, 300);
  }
}, [title]);
    const handleCreateReglementaire = async () => {
  if (
    !exigenceReglementaire ||
    !domaineReglementaire ||
    !filialeReglementaire ||
    !dateVerificationReglementaire ||
    !ecartReglementaire
  ) {
    alert(
      "Veuillez renseigner l’exigence, le domaine, la filiale, la date de vérification et l’écart constaté."
    );
    return;
  }

  const response = await fetch("/api/reglementaire", {
  method: reglementaireEditingId ? "PATCH" : "POST",
  headers: {
    "Content-Type": "application/json",
  },
  body: JSON.stringify({
    ...(reglementaireEditingId
      ? { id: reglementaireEditingId }
      : {}),
    title: exigenceReglementaire,
      domaine: domaineReglementaire,
      filiale: filialeReglementaire,
      statutConformite: statutConformiteReglementaire,
      dateVerification: dateVerificationReglementaire,
      ecart: ecartReglementaire,
      actionCorrective: actionCorrectiveReglementaire,
    }),
  });

  if (!response.ok) {
    const error = await response.json().catch(() => null);
    alert(error?.error || "Erreur lors de l’enregistrement.");
    return;
  }

  setReglementaireFormOpen(false);
setReglementaireEditingId(null);
window.location.hash = "reglementaire";
window.location.reload(
  );
};
const handleEditFournisseur = (item: Record<string, unknown>) => {
  setFournisseurEnEdition(item);
  setNomFournisseur(textValue(item.Title));
  setCategorieFournisseur(textValue(item.QJ_Categorie));
  setTypeProduitServiceFournisseur(
    textValue(item.QJ_TypeProduitService),
  );
  setFilialeFournisseur(textValue(item.QJ_Filiale));
  setFournisseurCritique(textValue(item.QJ_FournisseurCritique));
  setEvaluationAnnuelleFournisseur(
    textValue(item.QJ_EvaluationAnnuelle) || "Non évalué",
  );
  setContactFournisseur(textValue(item.QJ_Contact));

const commentairesHtml = textValue(item.QJ_Commentaires);
const commentairesPropres = commentairesHtml
  ? new DOMParser()
      .parseFromString(commentairesHtml, "text/html")
      .body.textContent?.trim() ?? ""
  : "";

setCommentairesFournisseur(commentairesPropres);
  setFournisseurFormOpen(true);
};
const handleEditEnvironnement = (
  item: Record<string, unknown>,
) => {
  setEnvironnementEnEdition(item);
  setNomMesureEnvironnement(textValue(item.Title));
  setFilialeEnvironnement(textValue(item.QJ_Filiale));
  setTypeMesureEnvironnement(textValue(item.QJ_TypeMesure));
  setValeurEnvironnement(textValue(item.QJ_Valeur));
  setUniteEnvironnement(textValue(item.QJ_Unite));
  setDateMesureEnvironnement(
    textValue(item.QJ_DateMesure).slice(0, 10),
  );
  setObjectifEnvironnement(textValue(item.QJ_Objectif));
  setCommentaireEnvironnement(
    textValue(item.QJ_Commentaire),
  );
  setEnvironnementFormOpen(true);
};
const handleDeleteEnvironnement = async (id: string) => {
  const confirmed = window.confirm(
    "Voulez-vous vraiment supprimer cette mesure environnementale ?",
  );

  if (!confirmed) {
    return;
  }

  const response = await fetch(
    `/api/environnement?id=${encodeURIComponent(id)}`,
    {
      method: "DELETE",
    },
  );

  if (!response.ok) {
    const error = await response.json().catch(() => null);
    alert(
      error?.error ||
        "Erreur lors de la suppression de la mesure environnementale.",
    );
    return;
  }

  await onEnvironnementRefresh();
};
const handleCreateEnvironnement = async () => {
  if (
    !nomMesureEnvironnement ||
    !filialeEnvironnement ||
    !typeMesureEnvironnement ||
    !valeurEnvironnement ||
    !uniteEnvironnement ||
    !dateMesureEnvironnement
  ) {
    alert(
      "Veuillez renseigner le nom, la filiale, le type de mesure, la valeur, l’unité et la date de mesure.",
    );
    return;
  }

  const isEditing = environnementEnEdition !== null;
  const environnementId = isEditing
    ? String(
        environnementEnEdition?.id ??
          environnementEnEdition?.Id ??
          "",
      ).trim()
    : "";

  const response = await fetch("/api/environnement", {
    method: isEditing ? "PATCH" : "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      ...(isEditing ? { id: environnementId } : {}),
      title: nomMesureEnvironnement,
      filiale: filialeEnvironnement,
      typeMesure: typeMesureEnvironnement,
      valeur: valeurEnvironnement,
      unite: uniteEnvironnement,
      dateMesure: dateMesureEnvironnement,
      objectif: objectifEnvironnement,
      commentaire: commentaireEnvironnement,
    }),
  });

  if (!response.ok) {
    const error = await response.json().catch(() => null);
    alert(
      error?.error ||
        "Erreur lors de l’enregistrement de la mesure environnementale.",
    );
    return;
  }

  await onEnvironnementRefresh();
  setEnvironnementFormOpen(false);
  setEnvironnementEnEdition(null);
  window.history.replaceState(null, "", "/#environnement");
};
const handleDeleteReglementaire = async (
  id: string,
) => {
  const confirmed = window.confirm(
    "Voulez-vous vraiment supprimer cette exigence réglementaire ?",
  );

  if (!confirmed) {
    return;
  }

  const response = await fetch(
    `/api/reglementaire?id=${encodeURIComponent(id)}`,
    {
      method: "DELETE",
    },
  );

  if (!response.ok) {
    const error = await response
      .json()
      .catch(() => null);

    alert(
      error?.error ||
        "Erreur lors de la suppression de l’exigence réglementaire.",
    );

    return;
  }

  onRegistreReglementaireChange(
  (currentItems: Record<string, unknown>[]) =>
    currentItems.filter(
      (item: Record<string, unknown>) =>
        String(item.id ?? "") !== id,
    ),
);

  window.history.replaceState(
    null,
    "",
    "/#reglementaire",
  );

  window.alert(
    "Exigence réglementaire supprimée avec succès.",
  );
};
const handleDeleteFournisseur = async (id: string) => {
  const confirmed = window.confirm(
    "Voulez-vous vraiment supprimer ce fournisseur ?",
  );

  if (!confirmed) {
    return;
  }

  try {
    const response = await fetch(
      `/api/fournisseurs?id=${encodeURIComponent(id)}`,
      { method: "DELETE" },
    );

    const data = await response.json().catch(() => null);

    if (!response.ok) {
      throw new Error(
        data?.details ||
          data?.error ||
          "Erreur lors de la suppression du fournisseur.",
      );
    }

    await onFournisseursRefresh();

    window.history.replaceState(
      null,
      "",
      "/#fournisseurs",
    );

    window.alert(
      "Fournisseur supprimé avec succès.",
    );
  } catch (error) {
    window.alert(
      error instanceof Error
        ? error.message
        : "Erreur lors de la suppression du fournisseur.",
    );
  }
};
const handleCreateFournisseur = async () => {
  if (
    !nomFournisseur ||
    !categorieFournisseur ||
    !typeProduitServiceFournisseur ||
    !filialeFournisseur ||
    !fournisseurCritique ||
    !evaluationAnnuelleFournisseur ||
    !commentairesFournisseur
  ) {
    alert(
      "Veuillez renseigner le nom, la catégorie, le produit/service, la filiale, le caractère critique, l’évaluation annuelle et les commentaires.",
    );
    return;
  }

  const isEditing = fournisseurEnEdition !== null;
  const fournisseurId = isEditing
    ? String(
        fournisseurEnEdition?.id ??
          fournisseurEnEdition?.Id ??
          "",
      ).trim()
    : "";

  if (isEditing && !fournisseurId) {
    alert("Identifiant du fournisseur introuvable.");
    return;
  }

  const response = await fetch("/api/fournisseurs", {
    method: isEditing ? "PATCH" : "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      ...(isEditing ? { id: fournisseurId } : {}),
      title: nomFournisseur,
      categorie: categorieFournisseur,
      typeProduitService: typeProduitServiceFournisseur,
      filiale: filialeFournisseur,
      fournisseurCritique,
      evaluationAnnuelle: evaluationAnnuelleFournisseur,
      contact: contactFournisseur,
      commentaires: commentairesFournisseur,
    }),
  });

  if (!response.ok) {
    const error = await response.json().catch(() => null);
    alert(error?.error || "Erreur lors de l’enregistrement du fournisseur.");
    return;
  }

  await onFournisseursRefresh();

  setFournisseurFormOpen(false);
  setFournisseurEnEdition(null);

  window.history.replaceState(
    null,
    "",
    "/#fournisseurs",
  );

  window.alert(
    isEditing
      ? "Fournisseur modifié avec succès."
      : "Fournisseur créé avec succès.",
  );
};
  const [statutFiltreReglementaire, setStatutFiltreReglementaire] =
  useState("Tous les statuts");
  const registreReglementaireVisibles = registreReglementaire.filter((item) => {
  const filiale = textValue(item.QJ_Filiale)
    .replace(/\s*[–-]\s*/g, " ")
    .trim();

  const perimetre = scope
    .replace(/\s*[–-]\s*/g, " ")
    .trim();

  const statut = textValue(item.QJ_StatutConformite).toLowerCase();

  const filialeVisible =
    scope === "Tous les périmètres" || filiale === perimetre;

  const statutVisible =
    statutFiltreReglementaire === "Tous les statuts" ||
    statut === statutFiltreReglementaire.toLowerCase();

  return filialeVisible && statutVisible;
});
const fournisseursVisibles = fournisseurs.filter((item) => {
  const filiale = textValue(item.QJ_Filiale)
    .replace(/\s*[–-]\s*/g, " ")
    .trim();

  const perimetre = scope
    .replace(/\s*[–-]\s*/g, " ")
    .trim();

  return scope === "Tous les périmètres" || filiale === perimetre;
});
const environnementVisible = environnement.filter((item) => {
  const filiale = textValue(item.QJ_Filiale)
    .replace(/\s*[–-]\s*/g, " ")
    .trim();

  const perimetre = scope
    .replace(/\s*[–-]\s*/g, " ")
    .trim();

  return scope === "Tous les périmètres" || filiale === perimetre;
});
const formationsVisibles = formations.filter((item) => {
  const filiale = textValue(item.QJ_Filiale)
    .replace(/\s*[–-]\s*/g, " ")
    .trim();

  const perimetre = scope
    .replace(/\s*[–-]\s*/g, " ")
    .trim();

  return scope === "Tous les périmètres" || filiale === perimetre;
});
  const risquesVisibles =
  title === "Registre Réglementaire"
    ? registreReglementaireVisibles.length
    : title === "Fournisseurs"
      ? fournisseursVisibles.length
      : title === "Environnement"
        ? environnementVisible.length
        : isRisquesStrategiques
        ? risquesStrategiques.length
        : 12;

  const risquesATraiter =
  title === "Registre Réglementaire"
    ? registreReglementaireVisibles.filter((item) => {
        const statut = textValue(item.QJ_StatutConformite).toLowerCase();
        return statut !== "conforme" && statut !== "non applicable";
      }).length
    : title === "Fournisseurs"
      ? fournisseursVisibles.filter((item) => {
          const evaluation = textValue(
            item.QJ_EvaluationAnnuelle
          ).toLowerCase();

          return (
            evaluation !== "satisfaisant" &&
            evaluation !== "non applicable"
          );
        }).length
      : title === "Environnement"
        ? environnementVisible.filter((item) => {
            const valeur = Number(item.QJ_Valeur);
            const objectif = Number(item.QJ_Objectif);

            return (
              !Number.isNaN(valeur) &&
              !Number.isNaN(objectif) &&
              valeur > objectif
            );
          }).length
      : isRisquesStrategiques
        ? risquesStrategiques.filter((risque) => {
            const statut = textValue(
              risque.QJ_StatutRisque
            ).toLowerCase();

            return statut !== "traité" && statut !== "clôturé";
          }).length
        : 2;

  const conformiteRisques =
  title === "Registre Réglementaire"
    ? registreReglementaireVisibles.length > 0
      ? Math.round(
          (registreReglementaire.filter((item) => {
            const statut = textValue(item.QJ_StatutConformite).toLowerCase();
            return statut === "conforme" || statut === "non applicable";
          }).length /
            registreReglementaireVisibles.length) *
            100
        )
      : 0
    : title === "Fournisseurs"
  ? fournisseursVisibles.length > 0
    ? Math.round(
        (fournisseursVisibles.filter((item) => {
            const evaluation = textValue(
              item.QJ_EvaluationAnnuelle
            ).toLowerCase();

            return (
              evaluation === "satisfaisant" ||
              evaluation === "non applicable"
            );
          }).length /
          fournisseursVisibles.length) *
          100
      )
    : 0
    : title === "Environnement"
      ? (() => {
          const mesuresAvecObjectif = environnementVisible.filter((item) => {
            const valeur = Number(item.QJ_Valeur);
            const objectif = Number(item.QJ_Objectif);

            return (
              !Number.isNaN(valeur) &&
              !Number.isNaN(objectif)
            );
          });

          return mesuresAvecObjectif.length > 0
            ? Math.round(
                (mesuresAvecObjectif.filter((item) => {
                  return (
                    Number(item.QJ_Valeur) <=
                    Number(item.QJ_Objectif)
                  );
                }).length /
                  mesuresAvecObjectif.length) *
                  100
              )
            : 0;
        })()
      : isRisquesStrategiques && risquesVisibles > 0
        ? Math.round(
            ((risquesVisibles - risquesATraiter) / risquesVisibles) * 100
          )
        : isRisquesStrategiques
          ? 0
          : 86;
  const handleDeleteFormation = async (id: string) => {
  if (!id) {
    return;
  }

  const confirmed = window.confirm(
    "Voulez-vous vraiment supprimer cette formation ?",
  );

  if (!confirmed) {
    return;
  }

  try {
    const response = await fetch(
      `/api/formations?id=${encodeURIComponent(id)}`,
      {
        method: "DELETE",
      },
    );

    const data = await response.json();

    if (!response.ok) {
      throw new Error(
        data.error || "Erreur lors de la suppression de la formation",
      );
    }

    await onFormationsRefresh();

    window.history.replaceState(null, "", "/#formations");
  } catch (error) {
    console.error(
      "Erreur lors de la suppression de la formation :",
      error,
    );

    window.alert(
      error instanceof Error
        ? error.message
        : "Erreur lors de la suppression de la formation",
    );
  }
};
const handleSaveCompetence = async (
    event: FormEvent,
  ) => {
    event.preventDefault();

    if (!collaborateurSelectionne) {
      return;
    }

    if (!competenceNom.trim()) {
      setCompetenceError(
        "Veuillez renseigner le nom de la compétence.",
      );
      return;
    }

    setCompetenceSubmitting(true);
    setCompetenceError("");

    try {
      const id = competenceEnEdition
        ? String(
            competenceEnEdition.id ??
              competenceEnEdition.Id ??
              "",
          )
        : "";

      const response = await fetch(
        "/api/competences",
        {
          method: competenceEnEdition
            ? "PATCH"
            : "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            ...(competenceEnEdition ? { id } : {}),
            title: competenceNom.trim(),
            collaborateur: textValue(
              collaborateurSelectionne.Title,
            ),
            filiale: textValue(
              collaborateurSelectionne.QJ_Filiale,
            ),
            niveauHabilitation:
              competenceNiveau,
            commentaires:
              competenceCommentaires.trim(),
            ordre: Number(competenceOrdre) || 0,
            actif: true,
          }),
        },
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.error ||
            "Impossible d’enregistrer la compétence.",
        );
      }

      await onCompetencesRefresh();

      setCompetenceFormOpen(false);
      setCompetenceEnEdition(null);
      setCompetenceNom("");
      setCompetenceNiveau(
        "0 : Non acquis / hors périmètre",
      );
      setCompetenceCommentaires("");
      setCompetenceOrdre("0");
    } catch (error) {
      setCompetenceError(
        error instanceof Error
          ? error.message
          : "Erreur lors de l’enregistrement de la compétence.",
      );
    } finally {
      setCompetenceSubmitting(false);
    }
  };
  const handleDeleteCompetence = async (
    id: string,
  ) => {
    if (!id) {
      return;
    }

    const confirmed = window.confirm(
      "Voulez-vous vraiment supprimer cette compétence ?",
    );

    if (!confirmed) {
      return;
    }

    try {
      const response = await fetch(
        `/api/competences?id=${encodeURIComponent(id)}`,
        {
          method: "DELETE",
        },
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.error ||
            "Erreur lors de la suppression de la compétence.",
        );
      }

      await onCompetencesRefresh();
    } catch (error) {
      window.alert(
        error instanceof Error
          ? error.message
          : "Erreur lors de la suppression de la compétence.",
      );
    }
  };
  const handleEditCompetence = (
    competence: Record<string, unknown>,
  ) => {
    setCompetenceEnEdition(competence);

    setCompetenceNom(
      textValue(competence.Title),
    );

    setCompetenceNiveau(
      textValue(
        competence.QJ_NiveauHabilitation,
      ) ||
        "0 : Non acquis / hors périmètre",
    );

    setCompetenceCommentaires(
      textValue(
        competence.QJ_Commentaires,
      ),
    );

    setCompetenceOrdre(
      String(competence.QJ_Ordre ?? 0),
    );

    setCompetenceError("");
    setCompetenceFormOpen(true);
  }; 
         
  const handleEditFormation = (
  item: Record<string, unknown>,
) => {
  setFormationEnEdition(item);
  setNomFormation(textValue(item.Title));
  setCollaborateurFormation(
  textValue(item.QJ_CollaborateurTexte) ||
    textValue(item.QJ_CollaborateurLookupId),
);
  setFilialeFormation(textValue(item.QJ_Filiale));
  setDateFormation(
    textValue(item.QJ_DateFormation).slice(0, 10),
  );
  setDateEcheanceFormation(
    textValue(item.QJ_DateEcheance).slice(0, 10),
  );
  setOrganismeFormation(textValue(item.QJ_Organisme));
  setStatutFormation(
    textValue(item.QJ_StatutFormation) || "A planifier",
  );
  setCommentairesFormation(
    textValue(item.QJ_Commentaires),
  );
  setFormationFormOpen(true);
};
const handleUpdateFormation = async () => {
  if (!formationEnEdition) {
    return;
  }

  if (formationSubmittingRef.current) {
    return;
  }

  formationSubmittingRef.current = true;
  setFormationSaving(true);

  try {
    const response = await fetch("/api/formations", {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        id: String(
          formationEnEdition.id ??
            formationEnEdition.Id ??
            "",
        ),
        title: nomFormation,
        collaborateur: collaborateurFormation,
        filiale: filialeFormation,
        dateFormation,
        dateEcheance: dateEcheanceFormation,
        organisme: organismeFormation,
        statut: statutFormation,
        commentaires: commentairesFormation,
      }),
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(
        data.error || "Erreur lors de la modification de la formation",
      );
    }

    await onFormationsRefresh();

    setFormationFormOpen(false);
    setFormationEnEdition(null);
    setNomFormation("");
    setCollaborateurFormation("");
    setFilialeFormation("");
    setDateFormation("");
    setDateEcheanceFormation("");
    setOrganismeFormation("");
    setStatutFormation("A planifier");
    setCommentairesFormation("");

    window.history.replaceState(null, "", "/#formations");
  } catch (error) {
    console.error(
      "Erreur lors de la modification de la formation :",
      error,
    );

    window.alert(
      error instanceof Error
        ? error.message
        : "Erreur lors de la modification de la formation",
    );
  } finally {
    formationSubmittingRef.current = false;
    setFormationSaving(false);
  }
};
const handleEditEtude = (etude: Record<string, unknown>) => {
    setEtudeEnEdition(etude);
    setTitreEtude(textValue(etude.Title));
    setTypeBlocEtude(
      textValue(etude.QJ_TypeBloc) || "Configuration",
    );
    setOrdreBlocEtude(String(etude.QJ_OrdreBloc ?? 1));
    setTitreBlocEtude(textValue(etude.QJ_TitreBloc));
    setContenuBlocEtude(textValue(etude.QJ_ContenuBloc));
    setEtudeFormOpen(true);
  };

  const handleDeleteEtude = async (
    etude: Record<string, unknown>,
  ) => {
    const id = String(etude.id ?? "").trim();

    if (!id) {
      alert("Identifiant du bloc d'étude manquant.");
      return;
    }

    const confirmed = window.confirm(
      "Voulez-vous vraiment supprimer ce bloc d'étude ?",
    );

    if (!confirmed) {
      return;
    }

    try {
      const response = await fetch(
        `/api/etudes?id=${encodeURIComponent(id)}`,
        {
          method: "DELETE",
        },
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.error ?? "Impossible de supprimer le bloc d'étude",
        );
      }

      setEtudes((currentEtudes) =>
        currentEtudes.filter(
          (currentEtude) =>
            String(currentEtude.id) !== id,
        ),
      );
    } catch (error) {
      alert(
        error instanceof Error
          ? error.message
          : "Erreur lors de la suppression du bloc d'étude",
      );
    }
  };
  const handleSaveEtude = async () => {
    if (etudeSubmittingRef.current || etudeSaving) {
      return;
    }

    if (
      !titreEtude.trim() ||
      !titreBlocEtude.trim() ||
      !contenuBlocEtude.trim()
    ) {
      alert(
        "Veuillez renseigner le titre, le titre du bloc et son contenu.",
      );
      return;
    }

    const ordre = Number(ordreBlocEtude);

    if (!Number.isInteger(ordre)) {
      alert("L'ordre du bloc doit être un nombre entier.");
      return;
    }

    etudeSubmittingRef.current = true;
    setEtudeSaving(true);

    try {
      const response = await fetch("/api/etudes", {
        method: etudeEnEdition ? "PATCH" : "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          ...(etudeEnEdition
            ? { id: String(etudeEnEdition.id ?? "") }
            : {}),
          title: titreEtude.trim(),
          typeBloc: typeBlocEtude,
          ordreBloc: ordre,
          titreBloc: titreBlocEtude.trim(),
          contenuBloc: contenuBlocEtude.trim(),
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.error ?? "Impossible d'enregistrer le bloc d'étude",
        );
      }

      const refreshResponse = await fetch("/api/etudes", {
        cache: "no-store",
      });

      const refreshedData = await refreshResponse.json();

      if (!refreshResponse.ok) {
        throw new Error(
          refreshedData.error ??
            "Impossible de rafraîchir les blocs d'étude",
        );
      }

      setEtudes(
        Array.isArray(refreshedData) ? refreshedData : [],
      );
      setEtudeFormOpen(false);
      setEtudeEnEdition(null);
      setTitreEtude("");
      setTypeBlocEtude("Configuration");
      setOrdreBlocEtude("1");
      setTitreBlocEtude("");
      setContenuBlocEtude("");
    } catch (error) {
      alert(
        error instanceof Error
          ? error.message
          : "Erreur lors de l'enregistrement du bloc d'étude",
      );
    } finally {
      etudeSubmittingRef.current = false;
      setEtudeSaving(false);
    }
  };        
 const handleCreateFormation = async () => {
  if (formationSubmittingRef.current) {
    return;
  }

  formationSubmittingRef.current = true;
  setFormationSaving(true);

  try {
    const response = await fetch("/api/formations", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        title: nomFormation,
        collaborateur: collaborateurFormation,
        filiale: filialeFormation,
        dateFormation,
        dateEcheance: dateEcheanceFormation,
        organisme: organismeFormation,
        statut: statutFormation,
        commentaires: commentairesFormation,
      }),
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(
        data.error || "Erreur lors de la création de la formation",
      );
    }

    await onFormationsRefresh();

    setFormationFormOpen(false);
    setNomFormation("");
    setCollaborateurFormation("");
    setFilialeFormation("");
    setDateFormation("");
    setDateEcheanceFormation("");
    setOrganismeFormation("");
    setStatutFormation("A planifier");
    setCommentairesFormation("");

    window.history.replaceState(null, "", "/#formations");
  } catch (error) {
    console.error(
      "Erreur lors de la création de la formation :",
      error,
    );

    window.alert(
      error instanceof Error
        ? error.message
        : "Erreur lors de la création de la formation",
    );
  } finally {
    formationSubmittingRef.current = false;
    setFormationSaving(false);
  }
};
const handleEditProcessus = (
  processusItem: Record<string, unknown>,
) => {
  setProcessusEnEdition(processusItem);
  setProcessusTitre(
    textValue(processusItem.Title),
  );
  setProcessusCategorie(
    textValue(processusItem.QJ_Categorie) ||
      "Réalisation",
  );
  setProcessusFinalite(
    textValue(processusItem.QJ_Finalite),
  );
  setProcessusDonneesEntree(
    textValue(processusItem.QJ_DonneesEntree),
  );
  setProcessusDonneesSortie(
    textValue(processusItem.QJ_DonneesSortie),
  );
  setProcessusActivites(
    textValue(processusItem.QJ_Activites),
  );
  setProcessusRisques(
    textValue(processusItem.QJ_Risques),
  );
  setProcessusIndicateurs(
    textValue(processusItem.QJ_Indicateurs),
  );
  setProcessusPilote(
    textValue(processusItem.QJ_Pilote),
  );
  setProcessusIcone(
    textValue(processusItem.QJ_Icone) || "⚙️",
  );
  setProcessusOrdre(
    String(processusItem.QJ_Ordre ?? ""),
  );
  setProcessusSelectionne(null);
  setProcessusFormOpen(true);
};
const handleDeleteProcessus = async (
  processusItem: Record<string, unknown>,
) => {
  const id = String(processusItem.id ?? "").trim();

  if (!id) {
    window.alert(
      "Identifiant du processus manquant.",
    );
    return;
  }

  const confirme = window.confirm(
    `Supprimer le processus « ${textValue(
      processusItem.Title,
    )} » ?`,
  );

  if (!confirme) {
    return;
  }

  try {
    const response = await fetch(
      `/api/processus?id=${encodeURIComponent(id)}`,
      {
        method: "DELETE",
      },
    );

    const data = await response.json();

    if (!response.ok) {
      throw new Error(
        data.error ??
          "Impossible de supprimer le processus",
      );
    }

    window.location.reload();
  } catch (error) {
    window.alert(
      error instanceof Error
        ? error.message
        : "Erreur lors de la suppression du processus",
    );
  }
};
const handleCreateProcessus = async () => {
  if (
    !processusTitre.trim() ||
    !processusCategorie.trim() ||
    !processusFinalite.trim() ||
    !processusOrdre.trim()
  ) {
    window.alert(
      "Veuillez renseigner le titre, la catégorie, la finalité et l'ordre.",
    );
    return;
  }

  setProcessusSaving(true);

  try {
    const response = await fetch("/api/processus", {
      method: processusEnEdition
        ? "PATCH"
        : "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        id: processusEnEdition?.id,
        title: processusTitre.trim(),
        categorie: processusCategorie.trim(),
        finalite: processusFinalite.trim(),
        donneesEntree: processusDonneesEntree.trim(),
        donneesSortie: processusDonneesSortie.trim(),
        activites: processusActivites.trim(),
        risques: processusRisques.trim(),
        indicateurs: processusIndicateurs.trim(),
        pilote: processusPilote.trim(),
        icone: processusIcone.trim(),
        ordre: Number(processusOrdre),
        actif: true,
      }),
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(
        data.error ??
          "Impossible d'enregistrer le processus",
      );
    }
    setProcessusEnEdition(null);
    setProcessusFormOpen(false);
    window.location.reload();
  } catch (error) {
    window.alert(
      error instanceof Error
        ? error.message
        : "Erreur lors de l'enregistrement du processus",
    );
  } finally {
    setProcessusSaving(false);
  }
};
const formationsATraiter = formationsVisibles.filter((item) => {
  const statut = String(item.QJ_StatutFormation ?? "");

  return ["A renouveler", "Expirée", "A planifier"].includes(statut);
}).length;
const conformiteFormations =
  formationsVisibles.length > 0
    ? Math.round(
        (formationsVisibles.filter((item) => {
          return (
            String(item.QJ_StatutFormation ?? "").toLowerCase() ===
            "réalisée"
          );
        }).length /
          formations.length) *
          100,
      )
    : 0;
        return <><div style={styles.heading}><div><div style={styles.muted}>QUALIJURIS SMQE</div><h2 style={styles.h2}>{title}</h2><p style={styles.muted}>Périmètre actif : {scope}</p></div><button
  style={styles.primary}
  onClick={() => {
    if (title === "Registre Réglementaire") {
      setReglementaireFormOpen(true);
    }

    if (title === "Fournisseurs") {
      setFournisseurFormOpen(true);
    }
    if (title === "Environnement") {
  setEnvironnementFormOpen(true);
}
if (title === "Formation & RH") {
  setFormationEnEdition(null);
  setNomFormation("");
  setCollaborateurFormation("");
  setFilialeFormation("");
  setDateFormation("");
  setDateEcheanceFormation("");
  setOrganismeFormation("");
  setStatutFormation("A planifier");
  setCommentairesFormation("");
  setFormationFormOpen(true);
}
if (title === "Étude") {
  setEtudeEnEdition(null);
  setTitreEtude("");
  setTypeBlocEtude("Configuration");
  setOrdreBlocEtude(String(etudes.length + 1));
  setTitreBlocEtude("");
  setContenuBlocEtude("");
  setEtudeFormOpen(true);
}

if (title === "Processus") {
  setProcessusTitre("");
  setProcessusCategorie("Réalisation");
  setProcessusFinalite("");
  setProcessusDonneesEntree("");
  setProcessusDonneesSortie("");
  setProcessusActivites("");
  setProcessusRisques("");
  setProcessusIndicateurs("");
  setProcessusPilote("");
  setProcessusIcone("⚙️");
  setProcessusOrdre(
    String(processus.length + 1),
  );
  setProcessusFormOpen(true);
}
 }}
>
  + Ajouter
</button>
</div>
{title === "Processus" && processusFormOpen ? (
  <div
    style={{
      ...styles.card,
      padding: 20,
      marginBottom: 16,
      textAlign: "left",
    }}
  >
    <h3 style={styles.h3}>
      Nouveau processus
    </h3>

    <label style={styles.muted}>
      Titre
      <input
        value={processusTitre}
        onChange={(event) =>
          setProcessusTitre(event.target.value)
        }
        placeholder="Ex. ACTER"
        style={{
          ...styles.search,
          width: "100%",
          marginTop: 6,
        }}
      />
    </label>

    <div
      style={{
        display: "grid",
        gridTemplateColumns:
          "repeat(auto-fit, minmax(220px, 1fr))",
        gap: 12,
        marginTop: 16,
      }}
    >
      <label style={styles.muted}>
        Catégorie
        <select
          value={processusCategorie}
          onChange={(event) =>
            setProcessusCategorie(event.target.value)
          }
          style={{
            ...styles.search,
            width: "100%",
            marginTop: 6,
          }}
        >
          <option value="Pilotage">Pilotage</option>
          <option value="Client">Client</option>
          <option value="Réalisation">Réalisation</option>
          <option value="Support">Support</option>
        </select>
      </label>

      <label style={styles.muted}>
        Icône
        <input
          value={processusIcone}
          onChange={(event) =>
            setProcessusIcone(event.target.value)
          }
          placeholder="⚙️"
          style={{
            ...styles.search,
            width: "100%",
            marginTop: 6,
          }}
        />
      </label>

      <label style={styles.muted}>
        Ordre
        <input
          type="number"
          min="1"
          value={processusOrdre}
          onChange={(event) =>
            setProcessusOrdre(event.target.value)
          }
          style={{
            ...styles.search,
            width: "100%",
            marginTop: 6,
          }}
        />
      </label>
    </div>

    <label
      style={{
        ...styles.muted,
        display: "block",
        marginTop: 16,
      }}
    >
      Finalité
      <textarea
        value={processusFinalite}
        onChange={(event) =>
          setProcessusFinalite(event.target.value)
        }
        rows={3}
        style={{
          ...styles.search,
          width: "100%",
          marginTop: 6,
          resize: "vertical",
        }}
      />
    </label>

    <label
      style={{
        ...styles.muted,
        display: "block",
        marginTop: 16,
      }}
    >
      Données d’entrée
      <textarea
        value={processusDonneesEntree}
        onChange={(event) =>
          setProcessusDonneesEntree(event.target.value)
        }
        rows={2}
        style={{
          ...styles.search,
          width: "100%",
          marginTop: 6,
          resize: "vertical",
        }}
      />
    </label>

    <label
      style={{
        ...styles.muted,
        display: "block",
        marginTop: 16,
      }}
    >
      Données de sortie
      <textarea
        value={processusDonneesSortie}
        onChange={(event) =>
          setProcessusDonneesSortie(event.target.value)
        }
        rows={2}
        style={{
          ...styles.search,
          width: "100%",
          marginTop: 6,
          resize: "vertical",
        }}
      />
    </label>

    <label
      style={{
        ...styles.muted,
        display: "block",
        marginTop: 16,
      }}
    >
      Activités
      <textarea
        value={processusActivites}
        onChange={(event) =>
          setProcessusActivites(event.target.value)
        }
        rows={3}
        style={{
          ...styles.search,
          width: "100%",
          marginTop: 6,
          resize: "vertical",
        }}
      />
    </label>

    <label
      style={{
        ...styles.muted,
        display: "block",
        marginTop: 16,
      }}
    >
      Risques
      <textarea
        value={processusRisques}
        onChange={(event) =>
          setProcessusRisques(event.target.value)
        }
        rows={2}
        style={{
          ...styles.search,
          width: "100%",
          marginTop: 6,
          resize: "vertical",
        }}
      />
    </label>

    <label
      style={{
        ...styles.muted,
        display: "block",
        marginTop: 16,
      }}
    >
      Indicateurs
      <textarea
        value={processusIndicateurs}
        onChange={(event) =>
          setProcessusIndicateurs(event.target.value)
        }
        rows={2}
        style={{
          ...styles.search,
          width: "100%",
          marginTop: 6,
          resize: "vertical",
        }}
      />
    </label>

    <label
      style={{
        ...styles.muted,
        display: "block",
        marginTop: 16,
      }}
    >
      Pilote
      <input
        value={processusPilote}
        onChange={(event) =>
          setProcessusPilote(event.target.value)
        }
        placeholder="Ex. Responsable QSE"
        style={{
          ...styles.search,
          width: "100%",
          marginTop: 6,
        }}
      />
    </label>

    <div
      style={{
        display: "flex",
        gap: 12,
        marginTop: 20,
      }}
    >
      <button
        type="button"
        style={{
          ...styles.primary,
          opacity: processusSaving ? 0.6 : 1,
        }}
        onClick={() => void handleCreateProcessus()}
        disabled={processusSaving}
      >
        {processusSaving
          ? "Enregistrement..."
          : "Enregistrer"}
      </button>

      <button
        type="button"
        style={styles.link}
        onClick={() => setProcessusFormOpen(false)}
      >
      Annuler
      </button>
    </div>
  </div>
) : null}

{title === "Registre Réglementaire" && reglementaireFormOpen ? (
  <div style={styles.panel}>
    <h3 style={styles.h3}>Nouvelle exigence réglementaire</h3>
    <label style={styles.muted}>
  Exigence réglementaire
</label>

<input
  value={exigenceReglementaire}
  onChange={(event) =>
    setExigenceReglementaire(event.target.value)
  }
  placeholder="Ex. Diagnostic de performance énergétique du bâtiment"
  style={{ ...styles.search, marginTop: 8 }}
/>
<label
  style={{
    ...styles.muted,
    display: "block",
    marginTop: 16,
  }}
>
  Domaine
</label>

<select
  value={domaineReglementaire}
  onChange={(event) =>
    setDomaineReglementaire(event.target.value)
  }
  style={{
    ...styles.select,
    width: "100%",
    marginTop: 8,
  }}
>
  <option value="">Sélectionner un domaine</option>
  <option value="Recouvrement amiable">
    Recouvrement amiable
  </option>
  <option value="Recouvrement judiciaire et procédures civiles">
    Recouvrement judiciaire et procédures civiles
  </option>
  <option value="Relations clients, débiteurs et réclamations">
    Relations clients, débiteurs et réclamations
  </option>
  <option value="Droit de la consommation">
    Droit de la consommation
  </option>
  <option value="Protection des données personnelles">
    Protection des données personnelles
  </option>
  <option value="Confidentialité et secret professionnel">
    Confidentialité et secret professionnel
  </option>
  <option value="Qualité et système de management">
    Qualité et système de management
  </option>
  <option value="Environnement">Environnement</option>
  <option value="Énergie et performance des bâtiments">
    Énergie et performance des bâtiments
  </option>
  <option value="Santé et sécurité au travail">
    Santé et sécurité au travail
  </option>
  <option value="Droit du travail et obligations sociales">
    Droit du travail et obligations sociales
  </option>
  <option value="Cybersécurité et sécurité de l’information">
    Cybersécurité et sécurité de l’information
  </option>
  <option value="Contrats, assurances et responsabilité professionnelle">
    Contrats, assurances et responsabilité professionnelle
  </option>
  <option value="Autre">Autre</option>
</select>

<label
  style={{
    ...styles.muted,
    display: "block",
    marginTop: 16,
  }}
>
  Filiale
</label>

<select
  value={filialeReglementaire}
  onChange={(event) =>
    setFilialeReglementaire(event.target.value)
  }
  style={{
    ...styles.select,
    width: "100%",
    marginTop: 8,
  }}
>
  <option value="">Sélectionner une filiale</option>
  <option value="Groupe QUALIJURIS">Groupe QUALIJURIS</option>
  <option value="QJ 58 Nevers">QJ 58 Nevers</option>
  <option value="QJ 89 Auxerre">QJ 89 Auxerre</option>
  <option value="QJ 31 Toulouse">QJ 31 Toulouse</option>
  <option value="QJ 31 Villefranche">
    QJ 31 Villefranche
  </option>
  <option value="QJ 06 Aix-en-Provence">
    QJ 06 Aix-en-Provence
  </option>
</select>
<label
  style={{
    ...styles.muted,
    display: "block",
    marginTop: 16,
  }}
>
  Statut de conformité
</label>

<select
  value={statutConformiteReglementaire}
  onChange={(event) =>
    setStatutConformiteReglementaire(event.target.value)
  }
  style={{
    ...styles.select,
    width: "100%",
    marginTop: 8,
  }}
>
  <option value="Conforme">Conforme</option>
  <option value="Partiellement conforme">
    Partiellement conforme
  </option>
  <option value="Non conforme">Non conforme</option>
  <option value="Non évalué">Non évalué</option>
  <option value="Non applicable">Non applicable</option>
</select>

<label
  style={{
    ...styles.muted,
    display: "block",
    marginTop: 16,
  }}
>
  Date de vérification
</label>

<input
  type="date"
  value={dateVerificationReglementaire}
  onChange={(event) =>
    setDateVerificationReglementaire(event.target.value)
  }
  style={{
    ...styles.search,
    marginTop: 8,
  }}
/>
<label
  style={{
    ...styles.muted,
    display: "block",
    marginTop: 16,
  }}
>
  Écart constaté
</label>

<textarea
  value={ecartReglementaire}
  onChange={(event) =>
    setEcartReglementaire(event.target.value)
  }
  placeholder="Décrire l’écart constaté"
  rows={4}
  style={{
    ...styles.search,
    marginTop: 8,
    resize: "vertical",
  }}
/>

<label
  style={{
    ...styles.muted,
    display: "block",
    marginTop: 16,
  }}
>
  Action corrective
</label>

<textarea
  value={actionCorrectiveReglementaire}
  onChange={(event) =>
    setActionCorrectiveReglementaire(event.target.value)
  }
  placeholder="Décrire l’action corrective prévue"
  rows={4}
  style={{
    ...styles.search,
    marginTop: 8,
    resize: "vertical",
  }}
/>

    <div
  style={{
    display: "flex",
    justifyContent: "flex-end",
    alignItems: "center",
    gap: 12,
    marginTop: 20,
  }}
>
  <button
    type="button"
    style={styles.primary}
    onClick={() => void handleCreateReglementaire()}
  >
    {reglementaireEditingId
      ? "Enregistrer les modifications"
      : "Ajouter l’exigence"}
  </button>

  <button
    type="button"
    style={styles.link}
    onClick={() => {
      setReglementaireFormOpen(false);
      setReglementaireEditingId(null);
    }}
  >
    Fermer
  </button>
</div>
  </div>
) : null}

{title === "Fournisseurs" && fournisseurFormOpen ? (
  <div style={styles.panel}>
    <h3 style={styles.h3}>Nouveau fournisseur</h3>

    <label style={styles.muted}>
      Nom du fournisseur
    </label>

    <input
      value={nomFournisseur}
      onChange={(event) =>
        setNomFournisseur(event.target.value)
      }
      placeholder="Ex. FIDUCIAL"
      style={{ ...styles.search, marginTop: 8 }}
    />

    <label
      style={{
        ...styles.muted,
        display: "block",
        marginTop: 16,
      }}
    >
      Catégorie
    </label>

    <select
      value={categorieFournisseur}
      onChange={(event) =>
        setCategorieFournisseur(event.target.value)
      }
      style={{
        ...styles.select,
        width: "100%",
        marginTop: 8,
      }}
    >
      <option value="">Sélectionner une catégorie</option>
      <option value="Recouvrement">Recouvrement</option>
      <option value="Informatique et logiciels">
        Informatique et logiciels
      </option>
      <option value="Télécommunications">
        Télécommunications
      </option>
      <option value="Véhicules et mobilité">
        Véhicules et mobilité
      </option>
    </select>

    <label
      style={{
        ...styles.muted,
        display: "block",
        marginTop: 16,
      }}
    >
      Type de produit ou service
    </label>

    <textarea
      value={typeProduitServiceFournisseur}
      onChange={(event) =>
        setTypeProduitServiceFournisseur(event.target.value)
      }
      placeholder="Décrire le produit ou le service fourni"
      rows={3}
      style={{
        ...styles.search,
        marginTop: 8,
        resize: "vertical",
      }}
    />

    <label
      style={{
        ...styles.muted,
        display: "block",
        marginTop: 16,
      }}
    >
      Filiale
    </label>

    <select
      value={filialeFournisseur}
      onChange={(event) =>
        setFilialeFournisseur(event.target.value)
      }
      style={{
        ...styles.select,
        width: "100%",
        marginTop: 8,
      }}
    >
      <option value="">Sélectionner une filiale</option>
      <option value="Groupe QUALIJURIS">Groupe QUALIJURIS</option>
      <option value="QJ 58 Nevers">QJ 58 Nevers</option>
      <option value="QJ 89 Auxerre">QJ 89 Auxerre</option>
      <option value="QJ 31 Toulouse">QJ 31 Toulouse</option>
      <option value="QJ 31 Villefranche">
        QJ 31 Villefranche
      </option>
      <option value="QJ 06 Aix-en-Provence">
        QJ 06 Aix-en-Provence
      </option>
    </select>

    <label
      style={{
        ...styles.muted,
        display: "block",
        marginTop: 16,
      }}
    >
      Fournisseur critique
    </label>

    <select
      value={fournisseurCritique}
      onChange={(event) =>
        setFournisseurCritique(event.target.value)
      }
      style={{
        ...styles.select,
        width: "100%",
        marginTop: 8,
      }}
    >
      <option value="">Sélectionner une valeur</option>
      <option value="Oui">Oui</option>
      <option value="Non">Non</option>
    </select>

    <label
      style={{
        ...styles.muted,
        display: "block",
        marginTop: 16,
      }}
    >
      Évaluation annuelle
    </label>

    <select
      value={evaluationAnnuelleFournisseur}
      onChange={(event) =>
        setEvaluationAnnuelleFournisseur(event.target.value)
      }
      style={{
        ...styles.select,
        width: "100%",
        marginTop: 8,
      }}
    >
      <option value="Satisfaisant">Satisfaisant</option>
      <option value="Sous surveillance">Sous surveillance</option>
      <option value="Non satisfaisant">Non satisfaisant</option>
      <option value="Non évalué">Non évalué</option>
      <option value="Non applicable">Non applicable</option>
    </select>

    <label
      style={{
        ...styles.muted,
        display: "block",
        marginTop: 16,
      }}
    >
      Contact
    </label>

    <textarea
      value={contactFournisseur}
      onChange={(event) =>
        setContactFournisseur(event.target.value)
      }
      placeholder="Nom, fonction, téléphone ou courriel"
      rows={3}
      style={{
        ...styles.search,
        marginTop: 8,
        resize: "vertical",
      }}
    />

    <label
      style={{
        ...styles.muted,
        display: "block",
        marginTop: 16,
      }}
    >
      Commentaires
    </label>

    <textarea
      value={commentairesFournisseur}
      onChange={(event) =>
        setCommentairesFournisseur(event.target.value)
      }
      placeholder="Ajouter un commentaire"
      rows={4}
      style={{
        ...styles.search,
        marginTop: 8,
        resize: "vertical",
      }}
    />

    <button
      type="button"
      style={{ ...styles.primary, marginTop: 16 }}
      onClick={handleCreateFournisseur}
    >
      Enregistrer
    </button>

    <button
      type="button"
      style={styles.link}
      onClick={() => setFournisseurFormOpen(false)}
    >
      Fermer
    </button>
  </div>
) : null}
{title === "Environnement" && environnementFormOpen ? (
  <div style={styles.panel}>
    <h3 style={styles.h3}>Nouvelle mesure environnementale</h3>

    <label style={styles.muted}>Nom de la mesure</label>
    <input
      value={nomMesureEnvironnement}
      onChange={(event) =>
        setNomMesureEnvironnement(event.target.value)
      }
      style={styles.search}
    />

    <label style={styles.muted}>Filiale</label>
    <select
      value={filialeEnvironnement}
      onChange={(event) =>
        setFilialeEnvironnement(event.target.value)
      }
      style={styles.select}
    >
      <option value="">Sélectionner une filiale</option>
      <option value="Groupe QUALIJURIS">Groupe QUALIJURIS</option>
      <option value="QJ 58 Nevers">QJ 58 Nevers</option>
      <option value="QJ 89 Auxerre">QJ 89 Auxerre</option>
      <option value="QJ 31 Toulouse">QJ 31 Toulouse</option>
      <option value="QJ 31 Villefranche">QJ 31 Villefranche</option>
      <option value="QJ 06 Aix-en-Provence">
        QJ 06 Aix-en-Provence
      </option>
    </select>

    <label style={styles.muted}>Type de mesure</label>
    <select
      value={typeMesureEnvironnement}
      onChange={(event) =>
        setTypeMesureEnvironnement(event.target.value)
      }
      style={styles.select}
    >
      <option value="">Sélectionner un type de mesure</option>
      <option value="Consommation électrique">
        Consommation électrique
      </option>
      <option value="Consommation de carburant">
        Consommation de carburant
      </option>
      <option value="Consommation de papier">
        Consommation de papier
      </option>
      <option value="Véhicules et mobilité">
        Véhicules et mobilité
      </option>
      <option value="Déchets">Déchets</option>
      <option value="Émissions et bilan carbone">
        Émissions et bilan carbone
      </option>
      <option value="Action environnementale">
        Action environnementale
      </option>
    </select>

    <label style={styles.muted}>Valeur</label>
    <input
      type="number"
      step="0.01"
      value={valeurEnvironnement}
      onChange={(event) =>
        setValeurEnvironnement(event.target.value)
      }
      style={styles.search}
    />

    <label style={styles.muted}>Unité</label>
    <input
      value={uniteEnvironnement}
      onChange={(event) =>
        setUniteEnvironnement(event.target.value)
      }
      style={styles.search}
    />

    <label style={styles.muted}>Date de mesure</label>
    <input
      type="date"
      value={dateMesureEnvironnement}
      onChange={(event) =>
        setDateMesureEnvironnement(event.target.value)
      }
      style={styles.search}
    />

    <label style={styles.muted}>Objectif facultatif</label>
    <input
      type="number"
      step="0.01"
      value={objectifEnvironnement}
      onChange={(event) =>
        setObjectifEnvironnement(event.target.value)
      }
      style={styles.search}
    />

    <label style={styles.muted}>Commentaire facultatif</label>
    <textarea
      value={commentaireEnvironnement}
      onChange={(event) =>
        setCommentaireEnvironnement(event.target.value)
      }
      rows={4}
      style={styles.search}
    />

    <div style={{ marginTop: 16 }}>
      <button
        type="button"
        style={styles.primary}
        onClick={handleCreateEnvironnement}
      >
        Enregistrer
      </button>

      <button
        type="button"
        style={styles.link}
        onClick={() => setEnvironnementFormOpen(false)}
      >
        Fermer
      </button>
    </div>
  </div>
) : null}
{title === "Formation & RH" && formationFormOpen ? (
  <div style={styles.panel}>
    <h3 style={styles.h3}>
  {formationEnEdition
    ? "Modifier la formation"
    : "Nouvelle formation"}
</h3>

    <div
      style={{
        display: "grid",
        gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
        gap: 16,
        marginTop: 16,
      }}
    >
      <label>
        Formation
        <input
          type="text"
          value={nomFormation}
          onChange={(event) => setNomFormation(event.target.value)}
          style={styles.input}
          placeholder="Intitulé de la formation"
        />
      </label>

      <label>
        Collaborateur
        <input
          type="text"
          value={collaborateurFormation}
          onChange={(event) =>
            setCollaborateurFormation(event.target.value)
          }
          style={styles.input}
          placeholder="Nom du collaborateur"
        />
      </label>

      <label>
        Filiale
        <select
          value={filialeFormation}
          onChange={(event) =>
            setFilialeFormation(event.target.value)
          }
          style={styles.input}
        >
          <option value="">Sélectionner une filiale</option>
          <option value="Groupe QUALIJURIS">Groupe QUALIJURIS</option>
          <option value="QJ 58 Nevers">QJ 58 Nevers</option>
          <option value="QJ 89 Auxerre">QJ 89 Auxerre</option>
          <option value="QJ 31 Toulouse">QJ 31 Toulouse</option>
          <option value="QJ 31 Villefranche">
            QJ 31 Villefranche
          </option>
          <option value="QJ 06 Aix-en-Provence">
            QJ 06 Aix-en-Provence
          </option>
        </select>
      </label>

      <label>
        Statut
        <select
          value={statutFormation}
          onChange={(event) =>
            setStatutFormation(event.target.value)
          }
          style={styles.input}
        >
          <option value="Planifiée">Planifiée</option>
          <option value="Réalisée">Réalisée</option>
          <option value="A renouveler">A renouveler</option>
          <option value="Expirée">Expirée</option>
          <option value="Annulée">Annulée</option>
          <option value="A planifier">A planifier</option>
        </select>
      </label>

      <label>
        Date de formation
        <input
          type="date"
          value={dateFormation}
          onChange={(event) =>
            setDateFormation(event.target.value)
          }
          style={styles.input}
        />
      </label>

      <label>
        Date d’échéance
        <input
          type="date"
          value={dateEcheanceFormation}
          onChange={(event) =>
            setDateEcheanceFormation(event.target.value)
          }
          style={styles.input}
        />
      </label>

      <label>
        Organisme
        <input
          type="text"
          value={organismeFormation}
          onChange={(event) =>
            setOrganismeFormation(event.target.value)
          }
          style={styles.input}
          placeholder="Organisme de formation"
        />
      </label>

      <label>
        Commentaires
        <textarea
          value={commentairesFormation}
          onChange={(event) =>
            setCommentairesFormation(event.target.value)
          }
          style={styles.input}
          rows={4}
          placeholder="Commentaires"
        />
      </label>
    </div>

    <div style={{ marginTop: 16 }}>
  <button
  type="button"
  style={{
    ...styles.primary,
    opacity: formationSaving ? 0.6 : 1,
    cursor: formationSaving ? "not-allowed" : "pointer",
  }}
  onClick={
  formationEnEdition
    ? handleUpdateFormation
    : handleCreateFormation
}
  disabled={formationSaving}
>
  {formationSaving
  ? "Enregistrement..."
  : formationEnEdition
    ? "Modifier"
    : "Enregistrer"}
</button>

  <button
    type="button"
    style={styles.link}
    onClick={() => setFormationFormOpen(false)}
  >
    Fermer
  </button>
</div>
  </div>
) : null}

{title !== "Étude" && title !== "Processus" && (
  <div style={styles.cards}>
    <Card
  label="Éléments visibles"
  value={String(
  title === "Formation & RH"
    ? formationsVisibles.length
    : risquesVisibles
)}
  note="Périmètre courant"
  color="#123b66"
/><Card
  label="À traiter"
  value={String(
  title === "Formation & RH"
    ? formationsATraiter
    : risquesATraiter
)}
  note="Priorité normale"
  color="#e98924"
/><Card
  label="Conformité"
  value={`${(
  title === "Formation & RH"
    ? conformiteFormations
    : conformiteRisques
)} %`} 
note="Dernière mise à jour" color="#188754" />
  </div>
)}

<div
  style={{
    ...styles.panel,
    minHeight: 300,
    ...(title === "Étude"
      ? {
          background: "transparent",
          border: "none",
          padding: 0,
        }
      : {}),
  }}
>
  <h3
    style={styles.h3}
    id={
  title === "Registre Réglementaire"
    ? "reglementaire"
    : title === "Fournisseurs"
      ? "fournisseurs"
      : undefined
}
  >
  {title === "Registre Réglementaire"
  ? "Exigences réglementaires"
  : title === "Fournisseurs"
  ? "Suivi des fournisseurs"
  : title === "Environnement"
    ? "Suivi environnemental"
    : title === "Processus"
      ? "Cartographie des processus"
    : title === "Étude"
      ? ""
    : "Équipes et compétences"}
</h3>
<p style={styles.muted}>
  {title === "Registre Réglementaire"
    ? "Suivi des exigences réglementaires applicables."
    : title === "Fournisseurs"
      ? "Suivi et évaluation des fournisseurs référencés."
      : title === "Environnement"
        ? "Suivi des mesures et consommations environnementales."
        : title === "Processus"
          ? "Visualisation des processus, de leurs finalités, activités, risques et indicateurs."
        : title === "Étude"
          ? ""
          : title === "Formation & RH"
            ? formationsVisibles.length === 0
              ? "Aucune formation trouvée."
              : `${formationsVisibles.length} formation(s) chargée(s) depuis SharePoint.`
            : title === "Équipe"
              ? "Collaborateurs actifs, formations et compétences par filiale."
              : "Cette rubrique est prête à être connectée à la liste SharePoint correspondante."}
</p>
{title === "Étude" ? (
        <div
          style={{
            display: "grid",
            gap: 16,
            textAlign: "left",
          }}
        >
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              gap: 12,
            }}
          >

          </div>

          {etudeFormOpen ? (
            <div
              style={{
                ...styles.card,
                padding: 20,
                textAlign: "left",
              }}
            >
              <h3 style={styles.h3}>
                {etudeEnEdition
                  ? "Modifier le bloc"
                  : "Nouveau bloc"}
              </h3>

              <label>
                Titre SharePoint
                <input
                  value={titreEtude}
                  onChange={(event) =>
                    setTitreEtude(event.target.value)
                  }
                  style={{
  ...styles.search,
background: "#ffffff",
color: "#263238",
  width: "100%",
  marginTop: 6,
}}
                />
              </label>

              <label>
                Type de bloc
                <select
                  value={typeBlocEtude}
                  onChange={(event) =>
                    setTypeBlocEtude(event.target.value)
                  }
                  style={{
  ...styles.search,
background: "#ffffff",
color: "#263238",
  width: "100%",
  marginTop: 6,
}}
                >
                  <option value="Configuration">
                    Configuration
                  </option>
                  <option value="Implantation">
                    Implantation
                  </option>
                  <option value="Domaine">Domaine</option>
                  <option value="Pied de page">
                    Pied de page
                  </option>
                </select>
              </label>

              <label>
                Ordre d'affichage
                <input
                  type="number"
                  min="1"
                  value={ordreBlocEtude}
                  onChange={(event) =>
                    setOrdreBlocEtude(event.target.value)
                  }
                  style={{
  ...styles.search,
background: "#ffffff",
color: "#263238",
  width: "100%",
  marginTop: 6,
}}
                />
              </label>

              <label>
                Titre du bloc
                <input
                  value={titreBlocEtude}
                  onChange={(event) =>
                    setTitreBlocEtude(event.target.value)
                  }
                  style={{
  ...styles.search,
background: "#ffffff",
color: "#263238",
  width: "100%",
  marginTop: 6,
}}
                />
              </label>

              <label>
                Contenu du bloc
                <textarea
                  value={contenuBlocEtude}
                  onChange={(event) =>
                    setContenuBlocEtude(event.target.value)
                  }
                  rows={6}
                  style={{
  ...styles.search,
  background: "#ffffff",
  color: "#263238",
  width: "100%",
  marginTop: 6,
  resize: "vertical",
}}
                />
              </label>

              <div
                style={{
                  display: "flex",
                  gap: 10,
                  marginTop: 16,
                }}
              >
                <button
                  type="button"
                  onClick={handleSaveEtude}
                  disabled={etudeSaving}
                  style={{
                    border: "none",
                    borderRadius: 8,
                    padding: "10px 14px",
                    background: "#16803c",
                    color: "#fff",
                    fontWeight: 700,
                    cursor: etudeSaving
                      ? "not-allowed"
                      : "pointer",
                  }}
                >
                  {etudeSaving
                    ? "Enregistrement..."
                    : etudeEnEdition
                      ? "Modifier"
                      : "Enregistrer"}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setEtudeFormOpen(false);
                    setEtudeEnEdition(null);
                  }}
                  style={{
                    border: "1px solid #b8c4d1",
                    borderRadius: 8,
                    padding: "10px 14px",
                    background: "#fff",
                    color: "#164978",
                    fontWeight: 700,
                    cursor: "pointer",
                  }}
                >
                  Annuler
                </button>
              </div>
            </div>
          ) : null}
          {etudesLoading ? (
            <p style={styles.muted}>Chargement des blocs d'étude...</p>
          ) : etudesError ? (
            <p style={{ ...styles.muted, color: "#b42318" }}>
              {etudesError}
            </p>
          ) : etudes.length === 0 ? (
            <p style={styles.muted}>Aucun bloc d'étude trouvé.</p>
          ) : (
            (() => {
              const blocksByType = (type: string) =>
                [...etudes]
                  .filter(
                    (item) =>
                      textValue(item.QJ_TypeBloc) === type,
                  )
                  .sort(
                    (a, b) =>
                      Number(a.QJ_OrdreBloc ?? 0) -
                      Number(b.QJ_OrdreBloc ?? 0),
                  );

              const configuration =
                blocksByType("Configuration")[0];
              const implantations =
                blocksByType("Implantation");
              const domaine = blocksByType("Domaine")[0];
              const piedDePage =
                blocksByType("Pied de page")[0];

              const configurationLines = textValue(
                configuration?.QJ_ContenuBloc,
              )
                .split(/\r?\n/)
                .map((line) => line.trim())
                .filter(Boolean);

              const readConfigurationValue = (
                label: string,
                fallback: string,
              ) => {
                const line = configurationLines.find(
                  (item) => item.startsWith(`${label}:`),
                );

                return line
                  ? line.slice(label.length + 1).trim()
                  : fallback;
              };

              const nom = readConfigurationValue(
                "Nom",
                "QUALIJURIS — Commissaires de Justice Associés",
              );
              const adresse = readConfigurationValue(
                "Adresse",
                "2, rue Saint-Just — 58000 Nevers",
              );
              const dirigeant = readConfigurationValue(
                "Dirigeant",
                "Me Alexandre LOVATO",
              );
              const badges = readConfigurationValue(
                "Badges",
                "ISO 9001 depuis 2003 | ISO 14001 depuis 2011 | 4 Cours d'Appel",
              )
                .split("|")
                .map((badge) => badge.trim())
                .filter(Boolean);

              const indicateurs = [
                {
                  valeur: readConfigurationValue(
                    "Commissaires",
                    "11",
                  ),
                  libelle: "Commissaires",
                },
                {
                  valeur: readConfigurationValue(
                    "Collaborateurs",
                    "88",
                  ),
                  libelle: "Collaborateurs",
                },
                {
                  valeur: readConfigurationValue(
                    "Effectif total",
                    "99",
                  ),
                  libelle: "Effectif total",
                },
              ];

              const domaineLines = textValue(
                domaine?.QJ_ContenuBloc,
              )
                .split(/\r?\n/)
                .map((line) => line.trim())
                .filter(Boolean);

              const domaineTexte = domaineLines
                .filter((line) => !line.startsWith("•"))
                .join(" ");

              const domainePoints = domaineLines
                .filter((line) => line.startsWith("•"))
                .map((line) => line.slice(1).trim());

              const piedDePageLines = textValue(
                piedDePage?.QJ_ContenuBloc,
              )
                .split(/\r?\n/)
                .map((line) => line.trim())
                .filter(Boolean);

              const actionButtons = (
                item: Record<string, unknown>,
              ) => (
                <div
                  style={{
                    display: "flex",
                    gap: 8,
                    marginTop: 12,
                  }}
                >
                  <button
                    type="button"
                    onClick={() => handleEditEtude(item)}
                    style={{
                      border: "1px solid #164978",
                      borderRadius: 6,
                      padding: "6px 10px",
                      background: "#fff",
                      color: "#164978",
                      fontWeight: 700,
                      cursor: "pointer",
                      fontSize: 11,
                    }}
                  >
                    Modifier
                  </button>

                  <button
                    type="button"
                    onClick={() => handleDeleteEtude(item)}
                    style={{
                      border: "1px solid #b42318",
                      borderRadius: 6,
                      padding: "6px 10px",
                      background: "#fff",
                      color: "#b42318",
                      fontWeight: 700,
                      cursor: "pointer",
                      fontSize: 11,
                    }}
                  >
                    Supprimer
                  </button>
                </div>
              );

              return (
                <div
                  style={{
                    display: "grid",
                    gap: 18,
                    textAlign: "left",
                  }}
                >
                  <section
                    style={{
                      background: "#123b66",
                      color: "#fff",
                      borderRadius: 14,
                      padding: 24,
                    }}
                  >
                    <h2
                      style={{
                        margin: 0,
                        fontSize: 24,
                        color: "#fff",
                      }}
                    >
                      {nom}
                    </h2>

                    <p
                      style={{
                        margin: "8px 0 14px",
                        color: "#d7fff0",
                        fontSize: 13,
                      }}
                    >
                      📍 {adresse} | Dirigeant : {dirigeant}
                    </p>

                    <div
                      style={{
                        display: "flex",
                        flexWrap: "wrap",
                        gap: 8,
                        marginBottom: 22,
                      }}
                    >
                      {badges.map((badge, index) => (
                        <span
                          key={`${badge}-${index}`}
                          style={{
                            border: "1px solid rgba(255,255,255,.45)",
                            borderRadius: 999,
                            padding: "5px 10px",
                            color: "#fff",
                            fontSize: 11,
                            fontWeight: 700,
                          }}
                        >
                          {badge}
                        </span>
                      ))}
                    </div>

                    <div
                      style={{
                        display: "flex",
                        gap: 36,
                        flexWrap: "wrap",
                      }}
                    >
                      {indicateurs.map((indicateur) => (
                        <div key={indicateur.libelle}>
                          <strong
                            style={{
                              display: "block",
                              color: "#9bd7ff",
                              fontSize: 25,
                            }}
                          >
                            {indicateur.valeur}
                          </strong>
                          <span
                            style={{
                              color: "#dceeff",
                              fontSize: 11,
                            }}
                          >
                            {indicateur.libelle}
                          </span>
                        </div>
                      ))}
                    </div>

                    {configuration
                      ? actionButtons(configuration)
                      : null}
                  </section>

                  <h3
                    style={{
                      ...styles.h3,
                      color: "#123b66",
                    }}
                  >
                    Implantations régionales
                  </h3>

                  <div
                    style={{
                      display: "grid",
                      gridTemplateColumns:
                        "repeat(auto-fit, minmax(220px, 1fr))",
                      gap: 12,
                    }}
                  >
                    {implantations.map((implantation) => {
                      const lignes = textValue(
                        implantation.QJ_ContenuBloc,
                      )
                        .split(/\r?\n/)
                        .map((line) => line.trim())
                        .filter(Boolean);

                      return (
                        <article
                          key={String(implantation.id)}
                          style={{
                            ...styles.card,
                            minHeight: 150,
                          }}
                        >
                          <h3
                            style={{
                              ...styles.h3,
                              color: "#123b66",
                              marginBottom: 10,
                            }}
                          >
                            {textValue(
                              implantation.QJ_TitreBloc,
                            )}
                          </h3>

                          {lignes.map((ligne, index) => (
                            <p
                              key={`${ligne}-${index}`}
                              style={{
                                ...styles.muted,
                                margin: "5px 0",
                                color:
                                  index === 0
                                    ? "#667784"
                                    : "#263238",
                                fontWeight:
                                  index === 0 ? 400 : 600,
                              }}
                            >
                              {index === 0
                                ? `🏛 ${ligne}`
                                : ligne}
                            </p>
                          ))}

                          {actionButtons(implantation)}
                        </article>
                      );
                    })}
                  </div>

                  {domaine ? (
                    <section
                      style={{
                        ...styles.card,
                        padding: 20,
                      }}
                    >
                      <h3
                        style={{
                          ...styles.h3,
                          color: "#123b66",
                          marginBottom: 12,
                        }}
                      >
                        Domaine d'application
                      </h3>

                      <p
                        style={{
                          ...styles.muted,
                          lineHeight: 1.55,
                          whiteSpace: "normal",
                        }}
                      >
                        {domaineTexte}
                      </p>

                      <ul
                        style={{
                          ...styles.muted,
                          lineHeight: 1.7,
                          paddingLeft: 20,
                        }}
                      >
                        {domainePoints.map((point) => (
                          <li key={point}>{point}</li>
                        ))}
                      </ul>

                      {actionButtons(domaine)}
                    </section>
                  ) : null}

                  {piedDePage ? (
                    <footer
                      style={{
                        borderTop: "1px solid #d8e2eb",
                        paddingTop: 16,
                        textAlign: "center",
                        color: "#8293a3",
                        fontSize: 11,
                        lineHeight: 1.6,
                      }}
                    >
                      {piedDePageLines.map((ligne) => (
                        <div key={ligne}>{ligne}</div>
                      ))}

                      {actionButtons(piedDePage)}
                    </footer>
                  ) : null}
                </div>
              );
            })()
          )}
        </div>
      ) : title === "Risques Stratégiques" ? (
  <Link
    href="/risques"
    style={{
      display: "inline-block",
      marginTop: 16,
      padding: "10px 14px",
      borderRadius: 8,
      background: "#1d4ed8",
      color: "#fff",
      textDecoration: "none",
      fontWeight: 600,
    }}
  >
    Accéder aux risques QSE
  </Link>
) : null}{title === "Risques Stratégiques" ? (
  risquesStrategiques.length === 0 ? (
    <div style={styles.empty}>Aucun risque stratégique trouvé.</div>
  ) : (
    <div style={{ display: "grid", gap: 10, textAlign: "left" }}>
      {risquesStrategiques.map((risque, index) => (
      <Link
  key={index}
  href="/risques"
  style={{
    ...styles.card,
    padding: 14,
    textDecoration: "none",
    color: "inherit",
    display: "block",
    cursor: "pointer",
}}>
          <strong>{textValue(risque.Title) || "Risque sans nom"}</strong>
          <div style={styles.muted}>
            Niveau : {textValue(risque.QJ_Niveau) || "Non renseigné"} · Statut :{" "}
            {textValue(risque.QJ_StatutRisque) || "Non renseigné"}
          </div>
        </Link>
      ))}
    </div>
  )
) : title === "Registre Réglementaire" ? (
  <div style={styles.panel}>
  <div
  style={{
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 12,
    marginBottom: 16,
  }}
>
 
  <h3 style={styles.h3}>Registre Réglementaire</h3>

  <select
  value={statutFiltreReglementaire}
  onChange={(event) =>
    setStatutFiltreReglementaire(event.target.value)
  }
  style={styles.select}
>
  <option value="Tous les statuts">Tous les statuts</option>
  <option value="Conforme">Conforme</option>
  <option value="Partiellement conforme">
    Partiellement conforme
  </option>
  <option value="Non conforme">Non conforme</option>
  <option value="Non évalué">Non évalué</option>
  <option value="Non applicable">Non applicable</option>
</select>
</div>

  <p style={styles.muted}>
    {registreReglementaireVisibles.length} exigence(s) réglementaire(s) chargée(s) depuis SharePoint.
  </p>

  {registreReglementaireVisibles.length === 0 ? (
    <div style={styles.empty}>
      Aucune exigence réglementaire trouvée.
    </div>
  ) : (
    <div style={{ overflowX: "auto", marginTop: 16 }}>
      <table
  style={{
    ...styles.table,
    borderCollapse: "separate",
    borderSpacing: "0 10px",
  }}
>
        <thead>
          <tr>
            <th>Exigence</th>
          <th>Domaine</th>
          <th>Filiale</th>
          <th>Statut</th>
          <th>Actions</th>
          </tr>
        </thead>

        <tbody>
          {registreReglementaireVisibles.map((item, index) => (
            <tr key={String(item.id ?? index)}
  style={{
    height: 42,
  }}
>
              <td>
                {textValue(item.QJ_ExigenceReglementaire) ||
                  textValue(item.Title) ||
                  "Exigence sans intitulé"}
              </td>
              <td>{textValue(item.QJ_Domaine) || "Non renseigné"}</td>
              <td>{textValue(item.QJ_Filiale) || "Non renseigné"}</td>
              <td>{textValue(item.QJ_StatutConformite) || "Non évalué"}
              </td>
<td>
  <button
    type="button"
    style={{
      ...styles.primary,
      padding: "6px 10px",
      fontSize: 12,
    }}
    onClick={() => {
  setReglementaireEditingId(String(item.id ?? ""));
  setExigenceReglementaire(
    textValue(item.QJ_ExigenceReglementaire) ||
      textValue(item.Title)
  );
  setDomaineReglementaire(textValue(item.QJ_Domaine));
  setFilialeReglementaire(textValue(item.QJ_Filiale));
  setStatutConformiteReglementaire(
    textValue(item.QJ_StatutConformite) || "Non évalué"
  );
  setDateVerificationReglementaire(
    textValue(item.QJ_DateVerification).slice(0, 10)
  );
  setEcartReglementaire(textValue(item.QJ_Ecart));
  setActionCorrectiveReglementaire(
    textValue(item.QJ_ActionCorrective)
  );
  setReglementaireFormOpen(true);
}}
  >
    Modifier
  </button>
  <button
  type="button"
  style={{
    ...styles.primary,
    marginLeft: 8,
    padding: "6px 10px",
    fontSize: 12,
    background: "#b5473c",
  }}
  onClick={() =>
    handleDeleteReglementaire(
      String(item.id ?? ""),
    )
  }
>
  Supprimer
</button>
</td>
</tr>
          ))}
        </tbody>
      </table>
    </div>
  )}
</div>
  ) : title === "Fournisseurs" ? (
    <div style={styles.panel}>
      <h3 style={styles.h3}>Fournisseurs</h3>

      <p style={styles.muted}>
        {fournisseursVisibles.length} fournisseur(s) chargé(s) depuis SharePoint.
      </p>

      <form
        onSubmit={handleUploadFournisseursRecap}
        style={{
          display: "flex",
          alignItems: "center",
          gap: 10,
          flexWrap: "wrap",
          marginTop: 14,
          padding: 12,
          background: "#f4f8fb",
          borderRadius: 8,
        }}
      >
        <strong style={{ color: "#123b66" }}>
          Document récapitulatif fournisseurs
        </strong>

        <input
          type="file"
          name="fournisseursRecapFile"
          required
          style={{
            flex: 1,
            minWidth: 240,
            padding: 8,
            border: "1px solid #d8e2eb",
            borderRadius: 6,
          }}
        />

        <button
          type="submit"
          disabled={recapUploading}
          style={{
            ...styles.primary,
            opacity: recapUploading ? 0.65 : 1,
            cursor: recapUploading
              ? "not-allowed"
              : "pointer",
          }}
        >
          {recapUploading
            ? "Téléversement..."
            : "Ajouter le récapitulatif"}
        </button>
      </form>

      <div
        style={{
          marginTop: 16,
          padding: 14,
          border: "1px solid #d8e2eb",
          borderRadius: 8,
          background: "#ffffff",
        }}
      >
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            gap: 12,
            flexWrap: "wrap",
          }}
        >
          <div>
            <strong style={{ color: "#123b66" }}>
              Documents ajoutés depuis Fournisseurs
            </strong>
            <p style={{ ...styles.muted, margin: "4px 0 0" }}>
              Les documents sont enregistrés dans Documents de travail et
              restent accessibles ici.
            </p>
          </div>

          <button
            type="button"
            onClick={() => void loadFournisseursRecapDocuments()}
            disabled={recapDocumentsLoading}
            style={{
              ...styles.primary,
              background: "#eaf2fb",
              color: "#123b66",
              border: "1px solid #b9cbe0",
              opacity: recapDocumentsLoading ? 0.65 : 1,
            }}
          >
            {recapDocumentsLoading ? "Actualisation..." : "Actualiser"}
          </button>
        </div>

        {recapDocumentsLoading && (
          <p style={{ ...styles.muted, marginTop: 12 }}>
            Chargement des documents...
          </p>
        )}

        {!recapDocumentsLoading && recapDocumentsError && (
          <p style={{ color: "#b5473c", marginTop: 12 }}>
            {recapDocumentsError}
          </p>
        )}

        {!recapDocumentsLoading &&
          !recapDocumentsError &&
          fournisseursRecapDocuments.length === 0 && (
            <p style={{ ...styles.muted, marginTop: 12 }}>
              Aucun document fournisseur ajouté pour {new Date().getFullYear()}.
            </p>
          )}

        {!recapDocumentsLoading &&
          !recapDocumentsError &&
          fournisseursRecapDocuments.length > 0 && (
            <div style={{ overflowX: "auto", marginTop: 12 }}>
              <table style={styles.table}>
                <thead>
                  <tr>
                    <th style={styles.th}>Document</th>
                    <th style={styles.th}>Taille</th>
                    <th style={styles.th}>Dernière modification</th>
                    <th style={styles.th}>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {fournisseursRecapDocuments.map((document) => (
                    <tr key={document.id}>
                      <td style={styles.td}>{document.name}</td>
                      <td style={styles.td}>
                        {formatDocumentSize(document.size)}
                      </td>
                      <td style={styles.td}>
                        {formatDocumentDate(document.lastModifiedDateTime)}
                      </td>
                      <td style={{ ...styles.td, whiteSpace: "nowrap" }}>
                        {document.webUrl ? (
                          <a
                            href={document.webUrl}
                            target="_blank"
                            rel="noreferrer"
                            style={{
                              ...styles.primary,
                              display: "inline-block",
                              textDecoration: "none",
                              padding: "6px 10px",
                              fontSize: 12,
                            }}
                          >
                            Ouvrir
                          </a>
                        ) : (
                          "Lien indisponible"
                        )}
                        <button
                          type="button"
                          onClick={() =>
                            setMovingFournisseurDocument(document)
                          }
                          style={{
                            marginLeft: 8,
                            marginRight: 8,
                            padding: "6px 10px",
                            border: "none",
                            borderRadius: 6,
                            background: "#7c3aed",
                            color: "#ffffff",
                            cursor: "pointer",
                            fontWeight: 600,
                            fontSize: 12,
                          }}
                        >
                          Déplacer
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            void handleRenameFournisseurDocument(document)
                          }
                          style={{
                            marginRight: 8,
                            padding: "6px 10px",
                            border: "none",
                            borderRadius: 6,
                            background: "#d97706",
                            color: "#ffffff",
                            cursor: "pointer",
                            fontWeight: 600,
                            fontSize: 12,
                          }}
                        >
                          Renommer
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            void handleDeleteFournisseurDocument(document)
                          }
                          style={{
                            padding: "6px 10px",
                            border: "none",
                            borderRadius: 6,
                            background: "#b42318",
                            color: "#ffffff",
                            cursor: "pointer",
                            fontWeight: 600,
                            fontSize: 12,
                          }}
                        >
                          Supprimer
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
      </div>

      {movingFournisseurDocument && (
        <MoveDocumentDialog
          documentName={movingFournisseurDocument.name}
          sourceLibrary="QJ_DocumentsTravail"
          sourceDriveItemId={movingFournisseurDocument.id}
          fields={{
            QJ_Rubrique: movingFournisseurDocument.QJ_Rubrique,
            QJ_TypeDocument: movingFournisseurDocument.QJ_TypeDocument,
          }}
          onClose={() => setMovingFournisseurDocument(null)}
          onMoved={() => {
            setMovingFournisseurDocument(null);
            void loadFournisseursRecapDocuments();
          }}
        />
      )}

      {fournisseurs.length === 0 ? (
        <div style={styles.empty}>
          Aucun fournisseur trouvé.
        </div>
      ) : (
        <div style={{ overflowX: "auto", marginTop: 16 }}>
          <table style={styles.table}>
            <thead>
              <tr>
                <th style={styles.th}>Fournisseur</th>
<th style={styles.th}>Catégorie</th>
<th style={styles.th}>Produit / service</th>
<th style={styles.th}>Filiale</th>
<th style={styles.th}>Critique</th>
<th style={styles.th}>Évaluation</th>
<th style={styles.th}>Actions</th>
              </tr>
            </thead>

            <tbody>
              {fournisseursVisibles.map((item, index) => (
                <tr key={String(item.id ?? item.Id ?? index)}>
                  <td style={styles.td}>
                    {textValue(item.Title) || "Fournisseur sans nom"}
                  </td>
                  <td>
                    {textValue(item.QJ_Categorie) || "Non renseigné"}
                  </td>
                  <td style={styles.td}>
                    {textValue(item.QJ_TypeProduitService) ||
                      "Non renseigné"}
                  </td>
                  <td style={styles.td}>
                    {textValue(item.QJ_Filiale) || "Non renseigné"}
                  </td>
                  <td style={styles.td}>
                    {textValue(item.QJ_FournisseurCritique) ||
                      "Non renseigné"}
                  </td>
                  <td style={styles.td}>
  {textValue(item.QJ_EvaluationAnnuelle) ||
    "Non évalué"}
</td>
<td style={{ whiteSpace: "nowrap" }}>
  <button
  type="button"
  style={{ marginRight: 8 }}
  onClick={() => handleEditFournisseur(item)}
>
  Modifier
</button>
<button
  type="button"
  style={{
    ...styles.primary,
    marginLeft: 8,
    padding: "6px 10px",
    fontSize: 12,
    background: "#b5473c",
  }}
  onClick={() =>
    void handleDeleteFournisseur(
      String(item.id ?? item.Id ?? ""),
    )
  }
>
  Supprimer
</button>
</td>
</tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  ) : title === "Environnement" ? (
    <div style={styles.panel}>
      <h3 style={styles.h3}>Environnement</h3>

      <p style={styles.muted}>
        {environnement.length} mesure(s) chargée(s) depuis SharePoint.
      </p>

      {environnement.length === 0 ? (
        <div style={styles.empty}>
          Aucune mesure environnementale trouvée.
        </div>
      ) : (
        <div style={{ overflowX: "auto", marginTop: 16 }}>
          <table style={styles.table}>
            <thead>
  <tr>
    <th style={styles.th}>Mesure</th>
    <th style={styles.th}>Filiale</th>
    <th style={styles.th}>Type</th>
    <th style={styles.th}>Valeur</th>
    <th style={styles.th}>Unité</th>
    <th style={styles.th}>Date</th>
    <th style={styles.th}>Objectif</th>
    <th style={styles.th}>Commentaire</th>
    <th style={styles.th}>Actions</th>
  </tr>
</thead>

            <tbody>
              {environnementVisible.map((item, index) => (
                <tr key={String(item.id ?? item.Id ?? index)}>
                  <td style={styles.td}>
  {textValue(item.Title) || "Mesure sans nom"}
</td>
                  <td style={styles.td}>
  {textValue(item.QJ_Filiale) || "Non renseignée"}
</td>
                  <td style={styles.td}>
  {textValue(item.QJ_TypeMesure) || "Non renseigné"}
</td>
                  <td style={styles.td}>
  {textValue(item.QJ_Valeur) || "Non renseignée"}
</td>
                  <td style={styles.td}>
  {textValue(item.QJ_Unite) || "Non renseignée"}
</td>
                  <td style={styles.td}>
                    {textValue(item.QJ_DateMesure)
  ? textValue(item.QJ_DateMesure)
      .slice(0, 10)
      .split("-")
      .reverse()
      .join("/")
  : "Non renseignée"}
                  </td>
                  <td>
                    {textValue(item.QJ_Objectif) || "Non renseigné"}
                  </td>
                  <td>
                    {textValue(item.QJ_Commentaire) || "Aucun commentaire"}
                  </td>
                  <td style={{ whiteSpace: "nowrap" }}>
                    <button
                      type="button"
                      style={{ marginRight: 8 }}
                      onClick={() => handleEditEnvironnement(item)}
                    >
                      Modifier
                    </button>
                    <button
  type="button"
  style={{
    ...styles.primary,
    marginLeft: 8,
    padding: "6px 10px",
    fontSize: 12,
    background: "#b5473c",
  }}
  onClick={() =>
    void handleDeleteEnvironnement(
      String(item.id ?? item.Id ?? ""),
    )
  }
>
  Supprimer
</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>

  ) : (
    <div style={styles.empty}>
      {title === "Formation & RH" ? (
  formations.length === 0 ? (
    "Aucune formation trouvée."
  ) : (
    <table
      style={{
        width: "100%",
        borderCollapse: "collapse",
        textAlign: "left",
      }}
    >
      <thead>
        <tr>
          <th style={{ padding: "10px", borderBottom: "1px solid #d9e2ec" }}>
            Formation
          </th>
          <th style={{ padding: "10px", borderBottom: "1px solid #d9e2ec" }}>
            Collaborateur
          </th>
          <th style={{ padding: "10px", borderBottom: "1px solid #d9e2ec" }}>
            Filiale
          </th>
          <th style={{ padding: "10px", borderBottom: "1px solid #d9e2ec" }}>
            Date
          </th>
          <th style={{ padding: "10px", borderBottom: "1px solid #d9e2ec" }}>
            Échéance
          </th>
          <th style={{ padding: "10px", borderBottom: "1px solid #d9e2ec" }}>
            Organisme
          </th>
          <th style={{ padding: "10px", borderBottom: "1px solid #d9e2ec" }}>
            Statut
          </th>
          <th style={{ padding: "10px", borderBottom: "1px solid #d9e2ec" }}>
  Actions
</th>
        </tr>
      </thead>
      <tbody>
        {formationsVisibles.map((item, index) => {
          const dateFormation = String(item.QJ_DateFormation ?? "");
          const dateEcheance = String(item.QJ_DateEcheance ?? "");

          const formatDate = (value: string) =>
            value
              ? value.slice(0, 10).split("-").reverse().join("/")
              : "Non renseignée";

          return (
            <tr key={String(item.id ?? index)}>
              <td style={{ padding: "10px", borderBottom: "1px solid #eef2f6" }}>
                {String(item.Title ?? "Sans titre")}
              </td>
              <td style={{ padding: "10px", borderBottom: "1px solid #eef2f6" }}>
                {String(
                  item.QJ_CollaborateurTexte ??
                  item.QJ_CollaborateurLookupValue ??
                  item.QJ_CollaborateurLookupId ??
                  "Non renseigné"
                )}
              </td>
              <td style={{ padding: "10px", borderBottom: "1px solid #eef2f6" }}>
                {String(item.QJ_Filiale ?? "Non renseignée")}
              </td>
              <td style={{ padding: "10px", borderBottom: "1px solid #eef2f6" }}>
                {formatDate(dateFormation)}
              </td>
              <td style={{ padding: "10px", borderBottom: "1px solid #eef2f6" }}>
                {formatDate(dateEcheance)}
              </td>
              <td style={{ padding: "10px", borderBottom: "1px solid #eef2f6" }}>
                {String(item.QJ_Organisme ?? "Non renseigné")}
              </td>
              <td style={{ padding: "10px", borderBottom: "1px solid #eef2f6" }}>
                {String(item.QJ_StatutFormation ?? "Non renseigné")}
              </td>
              <td style={{ whiteSpace: "nowrap" }}>
  <button
    type="button"
    style={{
      ...styles.primary,
      padding: "6px 10px",
      fontSize: 12,
    }}
    onClick={() => handleEditFormation(item)}
  >
    Modifier
  </button>
  <button
  type="button"
  style={{
    ...styles.primary,
    marginLeft: 8,
    padding: "6px 10px",
    fontSize: 12,
    background: "#b5473c",
  }}
  onClick={() =>
    handleDeleteFormation(
      String(item.id ?? item.Id ?? ""),
    )
  }
>
  Supprimer
</button>
</td>
            </tr>
          );
        })}
      </tbody>
    </table>
  )
) : title === "Équipe" ? (
  equipeLoading ? (
    <p style={styles.muted}>
      Chargement de l'équipe...
    </p>
  ) : equipeError ? (
    <p
      style={{
        ...styles.muted,
        color: "#b42318",
      }}
    >
      {equipeError}
    </p>
  ) : equipe.length === 0 ? (
    <p style={styles.muted}>
      Aucun collaborateur trouvé dans QJ_Equipe.
    </p>
  ) : (
    <div
      style={{
        display: "grid",
        gap: 20,
        textAlign: "left",
      }}
    >
      {(() => {
        const normaliserFiliale = (value: unknown) =>
          textValue(value)
            .replace(/\s*[–-]\s*/g, " ")
            .trim()
            .toLowerCase();

        const equipeVisibles = equipe.filter(
          (item) =>
            item.QJ_Actif !== false &&
            textValue(item.QJ_Actif) !== "false" &&
            (scope === "Tous les périmètres" ||
              normaliserFiliale(item.QJ_Filiale) ===
                normaliserFiliale(scope)),
        );

        const filiales = [
          ...new Set(
            equipeVisibles
              .map((item) =>
                textValue(item.QJ_Filiale).trim(),
              )
              .filter(Boolean),
          ),
        ];

        const donneesFiliales = filiales.map((filiale) => {
          const membres = equipeVisibles.filter(
            (item) =>
              textValue(item.QJ_Filiale).trim() ===
              filiale,
          );

          const commissaires = membres.filter((item) =>
            textValue(item.QJ_Fonction)
              .toLowerCase()
              .includes("commissaire"),
          ).length;

          return {
            filiale,
            commissaires,
            collaborateurs:
              membres.length - commissaires,
          };
        });

        const maximum = Math.max(
          1,
          ...donneesFiliales.flatMap((item) => [
            item.commissaires,
            item.collaborateurs,
          ]),
        );

        return (
          <div
            style={{
              ...styles.panel,
              marginBottom: 0,
            }}
          >
            <h3 style={styles.h3}>
              Équipes par filiale
            </h3>

            <p style={styles.muted}>
              Répartition des commissaires et collaborateurs
            </p>

            <div
              style={{
                display: "flex",
                alignItems: "flex-end",
                gap: 20,
                minHeight: 220,
                marginTop: 18,
                padding: "20px 10px 0",
                borderBottom: "1px solid #d8e2eb",
              }}
            >
              {donneesFiliales.map((donnee) => (
                <div
                  key={donnee.filiale}
                  style={{
                    flex: 1,
                    minWidth: 90,
                    textAlign: "center",
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "center",
                      alignItems: "flex-end",
                      gap: 8,
                      height: 170,
                    }}
                  >
                    <div
                      title={`Commissaires : ${donnee.commissaires}`}
                      style={{
                        width: 28,
                        height:
                          donnee.commissaires === 0
                            ? 0
                            : `${Math.max(
                                6,
                                (donnee.commissaires /
                                  maximum) *
                                  100,
                              )}%`,
                        background: "#079669",
                        borderRadius: "4px 4px 0 0",
                      }}
                    />

                    <div
                      title={`Collaborateurs : ${donnee.collaborateurs}`}
                      style={{
                        width: 28,
                        height:
                          donnee.collaborateurs === 0
                            ? 0
                            : `${Math.max(
                                6,
                                (donnee.collaborateurs /
                                  maximum) *
                                  100,
                              )}%`,
                        background: "#61dfb2",
                        borderRadius: "4px 4px 0 0",
                      }}
                    />
                  </div>

                  <div
                    style={{
                      marginTop: 8,
                      color: "#52677d",
                      fontSize: 12,
                    }}
                  >
                    {donnee.filiale
                      .split(" ")
                      .slice(0, 2)
                      .join(" ")}
                  </div>
                </div>
              ))}
            </div>

            <div
              style={{
                display: "flex",
                justifyContent: "center",
                gap: 24,
                marginTop: 12,
                color: "#52677d",
                fontSize: 12,
              }}
            >
              <span>
                <span
                  style={{
                    display: "inline-block",
                    width: 12,
                    height: 12,
                    marginRight: 6,
                    background: "#079669",
                  }}
                />
                Commissaires
              </span>

              <span>
                <span
                  style={{
                    display: "inline-block",
                    width: 12,
                    height: 12,
                    marginRight: 6,
                    background: "#61dfb2",
                  }}
                />
                Collaborateurs
              </span>
            </div>
          </div>
        );
      })()}
      {[
  ...new Set(
    equipe
      .filter(
        (item) =>
          item.QJ_Actif !== false &&
          textValue(item.QJ_Actif) !== "false" &&
          (scope === "Tous les périmètres" ||
            textValue(item.QJ_Filiale)
              .replace(/\s*[–-]\s*/g, " ")
              .trim()
              .toLowerCase() ===
            scope
              .replace(/\s*[–-]\s*/g, " ")
              .trim()
              .toLowerCase()),
      )
      .map((item) =>
        textValue(item.QJ_Filiale).trim(),
      )
      .filter(Boolean),
  ),
].map((filiale) => {
          const collaborateurs = equipe
            .filter(
              (item) =>
                textValue(item.QJ_Filiale) === filiale &&
                item.QJ_Actif !== false &&
                textValue(item.QJ_Actif) !== "false",
            )
            .sort(
              (a, b) =>
                Number(a.QJ_Ordre ?? 0) -
                Number(b.QJ_Ordre ?? 0),
            );

          if (collaborateurs.length === 0) {
            return null;
          }

          return (
            <section key={filiale}>
              <h3
                style={{
                  ...styles.h3,
                  color: "#123b66",
                }}
              >
                {filiale}
              </h3>

              <div
                style={{
                  display: "grid",
                  gridTemplateColumns:
                    "repeat(auto-fit, minmax(240px, 1fr))",
                  gap: 14,
                }}
              >
                {collaborateurs.map((collaborateur) => {
  const nomCollaborateur = textValue(
    collaborateur.Title,
  );

  const formationsCollaborateur = formations.filter(
    (formation) =>
      textValue(
        formation.QJ_CollaborateurTexte,
      ).trim().toLowerCase() ===
      nomCollaborateur.trim().toLowerCase(),
  );

  return (
    <article
                    key={String(collaborateur.id)}
                    style={{
                      ...styles.card,
                      padding: 18,
                      cursor: "pointer",
                    }}
                    onClick={() =>
                      setCollaborateurSelectionne(collaborateur)
                    }
                  >
                    <h3 style={styles.h3}>
                      {textValue(collaborateur.Title)}
                    </h3>

                    <p
                      style={{
                        color: "#123b66",
                        fontWeight: 700,
                        margin: "8px 0",
                      }}
                    >
                      {textValue(
                        collaborateur.QJ_Fonction,
                      )}
                    </p>

                    <p
                      style={{
                        ...styles.muted,
                        whiteSpace: "pre-wrap",
                      }}
                    >
                      {textValue(
                        collaborateur.QJ_Responsabilites,
                      )}
                    </p>

                    <p style={styles.muted}>
                      Habilitation :{" "}
                      {textValue(
                        collaborateur.QJ_NiveauHabilitation,
                      ) || "Non renseignée"}
                    </p>

                    {Boolean(collaborateur.QJ_DateEmbauche) && (
                  <p style={styles.muted}>
                    Embauche :{" "}
                    {new Date(
                      String(collaborateur.QJ_DateEmbauche),
                    ).toLocaleDateString("fr-FR")}
                  </p>
                )}
                    {formationsCollaborateur.length > 0 && (
                  <div
                    style={{
                      marginTop: 12,
                      paddingTop: 10,
                      borderTop: "1px solid #d9e2ec",
                    }}
                  >
                    <strong>Formations</strong>

                    {formationsCollaborateur.map((formation) => (
                      <div
                        key={String(formation.id)}
                        style={{
                          marginTop: 8,
                          padding: 8,
                          background: "#f4f8fb",
                          borderRadius: 6,
                        }}
                      >
                        <div>
                          <strong>
                            {textValue(formation.QJ_TypeFormation) ||
                              "Formation"}
                          </strong>
                        </div>

                        <div>
                          Statut :{" "}
                          {textValue(formation.QJ_StatutFormation) ||
                            "Non renseigné"}
                        </div>

                        <div>
                          Date :{" "}
                          {formation.QJ_DateFormation
                            ? new Date(
                                String(formation.QJ_DateFormation),
                              ).toLocaleDateString("fr-FR")
                            : "Non renseignée"}
                        </div>

                        {Boolean(formation.QJ_DateEcheance) && (
                          <div>
                            Échéance :{" "}
                            {new Date(
                              String(formation.QJ_DateEcheance),
                            ).toLocaleDateString("fr-FR")}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
                {(() => {
                  const competencesCollaborateur =
                    competences
                      .filter(
                        (competence) =>
                          textValue(
                            competence.QJ_CollaborateurTexte,
                          )
                            .trim()
                            .toLowerCase() ===
                            nomCollaborateur
                              .trim()
                              .toLowerCase() &&
                          competence.QJ_Actif !== false &&
                          textValue(
                            competence.QJ_Actif,
                          ) !== "false",
                      )
                      .sort(
                        (a, b) =>
                          Number(a.QJ_Ordre ?? 0) -
                          Number(b.QJ_Ordre ?? 0),
                      );

                  if (
                    competencesCollaborateur.length === 0
                  ) {
                    return null;
                  }

                  return (
                    <div
                      style={{
                        marginTop: 12,
                        paddingTop: 10,
                        borderTop:
                          "1px solid #d9e2ec",
                      }}
                    >
                      <strong>Compétences</strong>

                      {competencesCollaborateur.map(
                        (competence) => (
                          <div
                            key={String(competence.id)}
                            style={{
                              marginTop: 8,
                              padding: 8,
                              background: "#f4f8fb",
                              borderRadius: 6,
                            }}
                          >
                            <div>
                              <strong>
                                {textValue(
                                  competence.Title,
                                )}
                              </strong>
                            </div>

                            <div>
                              Niveau :{" "}
                              {textValue(
                                competence.QJ_NiveauHabilitation,
                              ) || "Non renseigné"}
                            </div>

                            {Boolean(
                              competence.QJ_Commentaires,
                            ) && (
                              <div
                                style={{
                                  marginTop: 4,
                                  whiteSpace: "pre-wrap",
                                }}
                              >
                                {textValue(
                                  competence.QJ_Commentaires,
                                )}
                              </div>
                            )}
                            
                          </div>
                        ),
                      )}
                    </div>
                  );
                })()}
                  </article>
                  );
                })}
              </div>
            </section>
          );
        })}
    </div>
  )
) : title === "Processus" ? (
  <div
    style={{
      display: "grid",
      gridTemplateColumns:
        "repeat(auto-fit, minmax(320px, 1fr))",
      gap: 16,
      textAlign: "left",
    }}
  >
    {processusLoading ? (
      <p style={styles.muted}>
        Chargement des processus...
      </p>
    ) : null}

    {processusError ? (
      <p
        style={{
          ...styles.muted,
          color: "#b42318",
        }}
      >
        {processusError}
      </p>
    ) : null}

    {!processusLoading &&
    !processusError &&
    processus.length === 0 ? (
      <p style={styles.muted}>
        Aucun processus trouvé.
      </p>
    ) : null}

    {processus.map((processusItem) => (
      <article
  key={String(
    processusItem.id ??
      processusItem.Title,
  )}
  onClick={() =>
    setProcessusSelectionne(processusItem)
  }
  style={{
    ...styles.card,
    padding: 20,
    cursor: "pointer",
  }}
>
        <h3 style={styles.h3}>
          {textValue(processusItem.QJ_Icone) ||
            "⚙️"}{" "}
          {textValue(processusItem.Title)}
        </h3>

        <p style={styles.muted}>
          Catégorie :{" "}
          {textValue(processusItem.QJ_Categorie)}
        </p>

        <p
          style={{
            ...styles.muted,
            whiteSpace: "pre-wrap",
          }}
        >
          {textValue(processusItem.QJ_Finalite)}
        </p>
        {processusSelectionne &&
        String(processusSelectionne.id) ===
          String(processusItem.id) ? (
          <div
            style={{
              display: "grid",
              gap: 10,
              marginTop: 16,
              paddingTop: 16,
              borderTop: "1px solid #d8e1ea",
              textAlign: "left",
            }}
          >
            <p style={{ whiteSpace: "pre-wrap" }}>
              <strong>Données d’entrée</strong>
              <br />
              {textValue(
                processusItem.QJ_DonneesEntree,
              )}
            </p>

            <p style={{ whiteSpace: "pre-wrap" }}>
              <strong>Données de sortie</strong>
              <br />
              {textValue(
                processusItem.QJ_DonneesSortie,
              )}
            </p>

            <p style={{ whiteSpace: "pre-wrap" }}>
              <strong>Activités</strong>
              <br />
              {textValue(
                processusItem.QJ_Activites,
              )}
            </p>

            <p style={{ whiteSpace: "pre-wrap" }}>
              <strong>Risques</strong>
              <br />
              {textValue(
                processusItem.QJ_Risques,
              )}
            </p>

            <p style={{ whiteSpace: "pre-wrap" }}>
              <strong>Indicateurs</strong>
              <br />
              {textValue(
                processusItem.QJ_Indicateurs,
              )}
            </p>

            <p style={{ whiteSpace: "pre-wrap" }}>
              <strong>Pilote :</strong>{" "}
              {textValue(processusItem.QJ_Pilote)}
            </p>

            <button
              type="button"
              style={styles.link}
              onClick={(event) => {
                event.stopPropagation();
                setProcessusSelectionne(null);
              }}
            >
              Fermer la fiche
            </button>

            <button
              type="button"
              style={styles.link}
              onClick={(event) => {
                event.stopPropagation();
                handleEditProcessus(
                  processusItem,
                );
              }}
            >
              Modifier
            </button>
            <button
              type="button"
              style={{
                ...styles.link,
                color: "#b42318",
              }}
              onClick={(event) => {
                event.stopPropagation();
                void handleDeleteProcessus(
                  processusItem,
                );
              }}
            >
              Supprimer le processus
            </button>
          </div>
        ) : null}
      </article>
    ))}
    
  </div>
  
) : title === "Étude" ? null : (
  `Les données de « ${title} » seront chargées depuis SharePoint.`
)}
    </div>
)}
</div>
{collaborateurSelectionne && (
        <section
          style={{
            ...styles.panel,
            width: "100%",
            boxSizing: "border-box",
          }}
        >
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "flex-start",
              gap: 16,
            }}
          >
            <div>
              <h3 style={styles.h3}>Fiche collaborateur</h3>

              <h2
                style={{
                  ...styles.h2,
                  fontSize: 22,
                  marginTop: 8,
                }}
              >
                {textValue(
                  collaborateurSelectionne.Title,
                )}
              </h2>
            </div>

            <div
              style={{
                display: "flex",
                gap: 8,
              }}
            >
              <button
                type="button"
                style={styles.primary}
                onClick={() => {
                  setFormationEnEdition(null);
                  setNomFormation("");
                  setCollaborateurFormation(
                    textValue(
                      collaborateurSelectionne.Title,
                    ),
                  );
                  setFilialeFormation(
                    textValue(
                      collaborateurSelectionne.QJ_Filiale,
                    ),
                  );
                  setDateFormation("");
                  setDateEcheanceFormation("");
                  setOrganismeFormation("");
                  setStatutFormation("A planifier");
                  setCommentairesFormation("");
                  setFormationFormOpen(true);
                  onNavigate("Formation & RH");
                }}
              >
                + Formation
              </button>
              <button
                type="button"
                style={styles.primary}
                onClick={() => {
                  setCompetenceEnEdition(null);
                  setCompetenceNom("");
                  setCompetenceNiveau(
                    "0 : Non acquis / hors périmètre",
                  );
                  setCompetenceCommentaires("");
                  setCompetenceOrdre("0");
                  setCompetenceError("");
                  setCompetenceFormOpen(true);
                }}
              >
                + Compétence
              </button>

              <button
                type="button"
                style={{
                  ...styles.primary,
                  background: "#667784",
                }}
                onClick={() =>
                  setCollaborateurSelectionne(null)
                }
              >
                Fermer
              </button>
            </div>
          </div>

          <div
            style={{
              display: "grid",
              gridTemplateColumns:
                "repeat(auto-fit, minmax(220px, 1fr))",
              gap: 12,
              marginTop: 18,
            }}
          >
            <div>
              <strong>Filiale</strong>
              <p style={styles.muted}>
                {textValue(
                  collaborateurSelectionne.QJ_Filiale,
                )}
              </p>
            </div>

            <div>
              <strong>Fonction</strong>
              <p style={styles.muted}>
                {textValue(
                  collaborateurSelectionne.QJ_Fonction,
                )}
              </p>
            </div>

            <div>
              <strong>Habilitation</strong>
              <p style={styles.muted}>
                {textValue(
                  collaborateurSelectionne.QJ_NiveauHabilitation,
                ) || "Non renseignée"}
              </p>
            </div>

            <div>
              <strong>Date d’embauche</strong>
              <p style={styles.muted}>
                {collaborateurSelectionne.QJ_DateEmbauche
                  ? new Date(
                      String(
                        collaborateurSelectionne.QJ_DateEmbauche,
                      ),
                    ).toLocaleDateString("fr-FR")
                  : "Non renseignée"}
              </p>
            </div>
          </div>

          <div style={{ marginTop: 16 }}>
            <strong>Responsabilités</strong>
            <p
              style={{
                ...styles.muted,
                whiteSpace: "pre-wrap",
              }}
            >
              {textValue(
                collaborateurSelectionne.QJ_Responsabilites,
              ) || "Non renseignées"}
            </p>
          </div>

          <div style={{ marginTop: 18 }}>
            <strong>Formations</strong>

            {formations
              .filter(
                (formation) =>
                  textValue(
                    formation.QJ_CollaborateurTexte,
                  )
                    .trim()
                    .toLowerCase() ===
                  textValue(
                    collaborateurSelectionne.Title,
                  )
                    .trim()
                    .toLowerCase(),
              )
              .map((formation) => (
                <div
                  key={String(formation.id)}
                  style={{
                    marginTop: 8,
                    padding: 10,
                    background: "#f4f8fb",
                    borderRadius: 6,
                  }}
                >
                  <strong>
                    {textValue(
                      formation.QJ_TypeFormation,
                    ) || "Formation"}
                  </strong>

                  <div>
                    Statut :{" "}
                    {textValue(
                      formation.QJ_StatutFormation,
                    ) || "Non renseigné"}
                  </div>

                  <div>
                    Date :{" "}
                    {formation.QJ_DateFormation
                      ? new Date(
                          String(
                            formation.QJ_DateFormation,
                          ),
                        ).toLocaleDateString("fr-FR")
                      : "Non renseignée"}
                  </div>

                  {Boolean(
                    formation.QJ_DateEcheance,
                  ) && (
                    <div>
                      Échéance :{" "}
                      {new Date(
                        String(
                          formation.QJ_DateEcheance,
                        ),
                      ).toLocaleDateString("fr-FR")}
                    </div>
                  )}
                  <div
                    style={{
                      display: "flex",
                      gap: 8,
                      marginTop: 10,
                    }}
                  >
                    <button
                      type="button"
                      style={{
                        ...styles.primary,
                        padding: "6px 10px",
                        fontSize: 12,
                      }}
                      onClick={() => {
                        handleEditFormation(formation);
                        onNavigate("Formation & RH");
                      }}
                    >
                      Modifier
                    </button>

                    <button
                      type="button"
                      style={{
                        ...styles.primary,
                        padding: "6px 10px",
                        fontSize: 12,
                        background: "#b5473c",
                      }}
                      onClick={() =>
                        void handleDeleteFormation(
                          String(
                            formation.id ??
                              formation.Id ??
                              "",
                          ),
                        )
                      }
                    >
                      Supprimer
                    </button>
                  </div>
                </div>
              ))}
          </div>
        {(() => {
            const competencesCollaborateur = competences
              .filter(
                (competence) =>
                  textValue(
                    competence.QJ_CollaborateurTexte,
                  )
                    .trim()
                    .toLowerCase() ===
                    textValue(
                      collaborateurSelectionne.Title,
                    )
                      .trim()
                      .toLowerCase() &&
                  competence.QJ_Actif !== false &&
                  textValue(competence.QJ_Actif) !== "false",
              )
              .sort(
                (a, b) =>
                  Number(a.QJ_Ordre ?? 0) -
                  Number(b.QJ_Ordre ?? 0),
              );

            return (
              <div style={{ marginTop: 18 }}>
                <strong>Compétences</strong>
                {competenceFormOpen && (
                  <form
                    onSubmit={handleSaveCompetence}
                    style={{
                      marginTop: 12,
                      padding: 12,
                      background: "#eef4f8",
                      borderRadius: 6,
                    }}
                  >
                    <label>
                      Compétence
                      <input
                        type="text"
                        value={competenceNom}
                        onChange={(event) =>
                          setCompetenceNom(
                            event.target.value,
                          )
                        }
                        style={{
                          width: "100%",
                          marginTop: 4,
                          padding: 8,
                          border: "1px solid #c9d5e0",
                          borderRadius: 6,
                          background: "#ffffff",
                          color: "#263238",
                        }}
                      />
                    </label>

                    <label
                      style={{
                        display: "block",
                        marginTop: 10,
                      }}
                    >
                      Niveau d’habilitation
                      <select
                        value={competenceNiveau}
                        onChange={(event) =>
                          setCompetenceNiveau(
                            event.target.value,
                          )
                        }
                        style={{
                          width: "100%",
                          marginTop: 4,
                          padding: 8,
                          border: "1px solid #c9d5e0",
                          borderRadius: 6,
                          background: "#ffffff",
                          color: "#263238",
                        }}
                      >
                        <option>
                          0 : Non acquis / hors périmètre
                        </option>
                        <option>
                          1 : En apprentissage / Accompagné
                        </option>
                        <option>
                          2 : Autonome
                        </option>
                        <option>
                          3 : Confirmé
                        </option>
                        <option>
                          4 : Référent / Formateur
                        </option>
                      </select>
                    </label>

                    <label
                      style={{
                        display: "block",
                        marginTop: 10,
                      }}
                    >
                      Commentaires
                      <textarea
                        value={competenceCommentaires}
                        onChange={(event) =>
                          setCompetenceCommentaires(
                            event.target.value,
                          )
                        }
                        rows={3}
                        style={{
                          width: "100%",
                          marginTop: 4,
                          padding: 8,
                          border: "1px solid #c9d5e0",
                          borderRadius: 6,
                          background: "#ffffff",
                          color: "#263238",
                        }}
                      />
                    </label>

                    <label
                      style={{
                        display: "block",
                        marginTop: 10,
                      }}
                    >
                      Ordre
                      <input
                        type="number"
                        value={competenceOrdre}
                        onChange={(event) =>
                          setCompetenceOrdre(
                            event.target.value,
                          )
                        }
                        style={{
                          width: 100,
                          marginTop: 4,
                          padding: 8,
                          border: "1px solid #c9d5e0",
                          borderRadius: 6,
                          background: "#ffffff",
                          color: "#263238",
                        }}
                      />
                    </label>

                    {competenceError && (
                      <p
                        style={{
                          color: "#b42318",
                          margin: "8px 0",
                        }}
                      >
                        {competenceError}
                      </p>
                    )}

                    <div
                      style={{
                        display: "flex",
                        gap: 8,
                        marginTop: 12,
                      }}
                    >
                      <button
                        type="submit"
                        style={styles.primary}
                        disabled={competenceSubmitting}
                      >
                        {competenceSubmitting
                          ? "Enregistrement..."
                          : "Enregistrer"}
                      </button>

                      <button
                        type="button"
                        style={{
                          ...styles.primary,
                          background: "#667784",
                        }}
                        onClick={() => {
                          setCompetenceFormOpen(false);
                          setCompetenceEnEdition(null);
                          setCompetenceError("");
                        }}
                      >
                        Annuler
                      </button>
                    </div>
                  </form>
                )}

                {competencesCollaborateur.length === 0 ? (
                  <p style={styles.muted}>
                    Aucune compétence renseignée.
                  </p>
                ) : (
                  competencesCollaborateur.map(
                    (competence) => (
                      <div
                        key={String(competence.id)}
                        style={{
                          marginTop: 8,
                          padding: 10,
                          background: "#f4f8fb",
                          borderRadius: 6,
                        }}
                      >
                        <strong>
                          {textValue(competence.Title)}
                        </strong>

                        <div>
                          Niveau :{" "}
                          {textValue(
                            competence.QJ_NiveauHabilitation,
                          ) || "Non renseigné"}
                        </div>

                        {Boolean(
                          competence.QJ_Commentaires,
                        ) && (
                          <div
                            style={{
                              marginTop: 4,
                              whiteSpace: "pre-wrap",
                            }}
                          >
                            {textValue(
                              competence.QJ_Commentaires,
                            )}
                          </div>
                        )}
                        <div
                          style={{
                            display: "flex",
                            gap: 8,
                            marginTop: 10,
                          }}
                        >
                          <button
                            type="button"
                            style={{
                              ...styles.primary,
                              padding: "5px 9px",
                              fontSize: 12,
                            }}
                            onClick={() =>
                              handleEditCompetence(
                                competence,
                              )
                            }
                          >
                            Modifier
                          </button>

                          <button
                            type="button"
                            style={{
                              ...styles.primary,
                              padding: "5px 9px",
                              fontSize: 12,
                              background: "#b5473c",
                            }}
                            onClick={() =>
                              void handleDeleteCompetence(
                                String(
                                  competence.id ??
                                    competence.Id ??
                                    "",
                                ),
                              )
                            }
                          >
                            Supprimer
                          </button>
                        </div>
                      </div>
                    ),
                  )
                )}
              </div>
            );
          })()}
        </section>
        
      )}
</>;
}
const styles: Record<string, CSSProperties> = { app: { display: 'flex', minHeight: '100vh', background: '#f4f7fa', color: '#263238', fontFamily: 'Arial, sans-serif' }, sidebar: { width: 250, background: '#123b66', color: '#fff', padding: 16, boxSizing: 'border-box' }, brand: { display: 'flex', alignItems: 'center', gap: 10, borderBottom: '1px solid rgba(255,255,255,.2)', paddingBottom: 18 }, logo: { width: 38, height: 38, display: 'flex', alignItems: 'center', justifyContent: 'center', borderRadius: 8, background: '#fff', color: '#123b66', fontWeight: 700 }, sidebarMuted: { display: 'block', fontSize: 10, color: 'rgba(255,255,255,.65)', marginTop: 3 }, menuGroup: { marginTop: 18 }, menuTitle: { fontSize: 10, letterSpacing: 1.2, color: 'rgba(255,255,255,.55)', margin: '0 0 6px 5px', fontWeight: 700 }, menuItem: { display: 'flex', gap: 8, alignItems: 'center', width: '100%', border: 0, background: 'transparent', color: 'rgba(255,255,255,.78)', textAlign: 'left', padding: '8px 5px', borderRadius: 5, cursor: 'pointer', fontSize: 12 }, menuActive: { display: 'flex', gap: 8, alignItems: 'center', width: '100%', border: 0, background: 'rgba(255,255,255,.16)', color: '#fff', textAlign: 'left', padding: '8px 5px', borderRadius: 5, cursor: 'pointer', fontSize: 12, fontWeight: 700 }, menuBullet: { width: 13, textAlign: 'center' }, pinkBullet: { color: '#ff9ec8', fontSize: 10, width: 13, textAlign: 'center' }, main: { flex: 1, minWidth: 0 }, header: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 16, background: '#fff', borderBottom: '1px solid #d8e2eb', padding: '16px 28px' }, breadcrumb: { color: '#667784', fontSize: 12 }, h1: { color: '#123b66', margin: '5px 0 0', fontSize: 22 }, h2: { color: '#123b66', margin: '5px 0', fontSize: 27 }, h3: { color: '#123b66', margin: 0, fontSize: 17 }, headerRight: { display: 'flex', alignItems: 'center', gap: 10 }, select: {
  border: "1px solid #b8cbe0",
  borderRadius: 6,
  padding: "9px 10px",
  background: "#eef4fb",
  color: "#123b66",
  fontWeight: 700,
}, bell: { color: '#c0392b' }, avatar: { width: 35, height: 35, borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#eaf2fb', color: '#123b66', fontWeight: 700 }, muted: { display: 'block', color: '#667784', fontSize: 13 }, content: { maxWidth: 1400, margin: '0 auto', padding: 28 }, heading: { display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', gap: 20, marginBottom: 22 }, primary: { border: 0, borderRadius: 6, padding: '10px 14px', background: '#123b66', color: '#fff', cursor: 'pointer', fontWeight: 700 }, cards: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(180px,1fr))', gap: 15, marginBottom: 20 }, card: { background: '#fff', border: '1px solid #d8e2eb', borderRadius: 9, padding: 18 }, cardValue: { display: 'block', fontSize: 30, margin: '12px 0 5px' }, columns: { display: 'grid', gridTemplateColumns: '2fr 1fr', gap: 18, marginBottom: 18 }, panel: { background: '#fff', border: '1px solid #d8e2eb', borderRadius: 9, padding: 18, marginBottom: 18 }, progressGrid: { display: 'grid', gridTemplateColumns: 'repeat(3,1fr)', gap: 18, marginTop: 22 }, progressTop: { display: 'flex', justifyContent: 'space-between', fontSize: 13, marginBottom: 5 }, track: { height: 9, background: '#eaf2fb', borderRadius: 9, overflow: 'hidden' }, fill: { height: '100%', background: '#188754', borderRadius: 9 }, chart: { display: 'flex', alignItems: 'flex-end', gap: 12, height: 150, borderBottom: '1px solid #d8e2eb', marginTop: 25, padding: '0 10px' }, barColumn: { display: 'flex', flex: 1, height: '100%', flexDirection: 'column', justifyContent: 'flex-end', alignItems: 'center', gap: 5, color: '#667784', fontSize: 11 }, bar: { width: '100%', background: '#123b66', borderRadius: '5px 5px 0 0' }, alert: { display: 'flex', alignItems: 'center', gap: 9, fontSize: 13, padding: '13px 0', borderBottom: '1px solid #d8e2eb' }, alertDot: { width: 10, height: 10, borderRadius: '50%' }, arrow: { marginLeft: 'auto', color: '#667784', fontSize: 20 }, panelTop: { display: 'flex', justifyContent: 'space-between', marginBottom: 16 }, link: { border: 0, background: 'transparent', color: '#123b66', cursor: 'pointer', fontWeight: 700 }, search: { width: '100%', boxSizing: 'border-box', padding: 11, border: '1px solid #d8e2eb', borderRadius: 6, fontSize: 13 }, table: { width: '100%', borderCollapse: 'collapse', fontSize: 13 }, th: { textAlign: 'left', padding: 10, borderBottom: '1px solid #d8e2eb', color: '#667784', fontSize: 11, textTransform: 'uppercase' }, td: { padding: 12, borderBottom: '1px solid #d8e2eb' }, badge: { borderRadius: 15, padding: '4px 8px', fontWeight: 700, fontSize: 11 }, empty: { marginTop: 25, padding: 35, textAlign: 'center', background: '#f4f7fa', color: '#667784', borderRadius: 8 } };