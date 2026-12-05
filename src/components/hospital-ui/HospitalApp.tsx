import { useEffect, useMemo, useRef, useState } from "react";

type Screen =
  | "queue"
  | "search"
  | "file"
  | "brief"
  | "source"
  | "local"
  | "decision"
  | "patient"
  | "patientItem"
  | "document"
  | "documentSource"
  | "audit";
type EvidenceId = string;
type CaseStatus = "Ready for review" | "In local review" | "Awaiting doctor" | "Decisions recorded";
type ScopeChoice = "Approve" | "Defer";
type SearchFilter = "All" | "Doctors" | "Patients" | "Hospital documents";
type SearchContext = "credentialling" | "clinical";

type Evidence = {
  id: EvidenceId;
  title: string;
  facts: { label: string; value: string; highlight?: boolean }[];
  source: string;
  method: string;
  applicantState: "Applicant provided" | "Reused by applicant";
  checkState:
    | "Simulated source match"
    | "Awaiting reviewer check"
    | "Reviewer checked"
    | "Awaiting applicant";
  checkedBy?: string;
  checkedAt?: string;
  nextAction: string;
  updated?: boolean;
};

type CaseRecord = {
  id: string;
  doctorId?: string;
  initials: string;
  name: string;
  role: string;
  startDate: string;
  startOrder: number;
  facility: string;
  agency?: string;
  status: CaseStatus;
  nextAction: string;
  evidence: Evidence[];
  scope: string[];
  decision: Record<string, ScopeChoice>;
  request?: { document: EvidenceId; reason: string; by: string; at: string };
  allCredentials?: { credential_type: string; title: string; status: string; source: string | null; valid_until: string | null; has_pdf: boolean }[];
};

type AuditEvent = {
  id: number;
  title: string;
  detail: string;
  actor: string;
  at: string;
  caseId: string;
  doctor: string;
};

type PatientRecord = {
  id: string;
  initials: string;
  name: string;
  recordNumber: string;
  location: string;
  keywords: string[];
  timeline: {
    id: string;
    type: "Visit" | "Handover note";
    date: string;
    title: string;
    summary: string;
    detail: string;
  }[];
};

type HospitalDocument = {
  id: string;
  title: string;
  department: string;
  version: string;
  effectiveDate: string;
  summary: string;
  keywords: string[];
  status: "Current" | "Superseded";
  currentId?: string;
};

const REVIEWER = {
  initials: "PN",
  name: "Dr Priya Nair",
  role: "Director of Medical Services",
};

const STATUS_OPTIONS: CaseStatus[] = [
  "Ready for review",
  "In local review",
  "Awaiting doctor",
  "Decisions recorded",
];

const PATIENTS: PatientRecord[] = [
  {
    id: "evelyn",
    initials: "EB",
    name: "Evelyn Brooks",
    recordNumber: "WRH•••1048",
    location: "ED Bay 2",
    keywords: ["evelyn", "brooks", "wrh1048", "ed bay 2"],
    timeline: [
      {
        id: "visit-today",
        type: "Visit",
        date: "5 Dec 2026 · 8:42 am",
        title: "Emergency presentation",
        summary: "Shortness of breath · reviewed in ED Bay 2",
        detail:
          "Synthetic encounter summary: Evelyn presented with shortness of breath. Initial observations were recorded and the emergency team reviewed her in ED Bay 2.",
      },
      {
        id: "handover",
        type: "Handover note",
        date: "5 Dec 2026 · 10:05 am",
        title: "Day team handover",
        summary: "Response to treatment and monitoring plan",
        detail:
          "Synthetic handover: symptoms improved after initial treatment. Continue observations and escalate if respiratory effort increases.",
      },
      {
        id: "visit-prior",
        type: "Visit",
        date: "18 Sep 2026 · 3:20 pm",
        title: "Previous ED visit",
        summary: "Minor fall · discharged with follow-up",
        detail:
          "Synthetic encounter summary: assessed after a minor fall. No acute injury identified and community follow-up was arranged.",
      },
    ],
  },
  {
    id: "thomas",
    initials: "TN",
    name: "Thomas Nguyen",
    recordNumber: "WRH•••2216",
    location: "Medical Ward · Room 4",
    keywords: ["thomas", "nguyen", "wrh2216", "medical ward"],
    timeline: [],
  },
  {
    id: "aisha",
    initials: "AR",
    name: "Aisha Rahman",
    recordNumber: "WRH•••3902",
    location: "Outpatients · Consult 1",
    keywords: ["aisha", "rahman", "wrh3902", "outpatients"],
    timeline: [],
  },
];

const HOSPITAL_DOCUMENTS: HospitalDocument[] = [
  {
    id: "handover-guide",
    title: "ED Handover Guide",
    department: "Emergency Department",
    version: "Version 3.2",
    effectiveDate: "1 Nov 2026",
    summary:
      "A concise guide for safe clinical handover between emergency department shifts and receiving teams.",
    keywords: ["ed", "handover", "shift", "emergency", "guide"],
    status: "Current",
  },
  {
    id: "locum-checklist",
    title: "Locum Induction Checklist",
    department: "Medical Workforce",
    version: "Version 2.1",
    effectiveDate: "15 Oct 2026",
    summary:
      "Required orientation, access and safety checks for visiting and locum medical officers.",
    keywords: ["locum", "induction", "credentialling", "orientation", "checklist"],
    status: "Current",
  },
  {
    id: "transfer-current",
    title: "Patient Transfer Procedure",
    department: "Clinical Governance",
    version: "Version 4.0",
    effectiveDate: "20 Nov 2026",
    summary:
      "Current procedure for assessing, preparing and documenting patient transfers from Wirra Creek.",
    keywords: ["patient", "transfer", "procedure", "transport", "retrieval"],
    status: "Current",
  },
  {
    id: "transfer-old",
    title: "Patient Transfer Procedure",
    department: "Clinical Governance",
    version: "Version 3.1",
    effectiveDate: "2 Feb 2025",
    summary:
      "Previous patient transfer procedure retained for version history and audit reference.",
    keywords: ["patient", "transfer", "procedure", "old", "superseded"],
    status: "Superseded",
    currentId: "transfer-current",
  },
];

const SCOPE = {
  amelia: [
    "General practice, unsupervised",
    "Emergency medicine, rural generalist",
    "Procedural sedation",
  ],
  samuel: [
    "General practice, unsupervised",
    "Emergency medicine, rural generalist",
    "Procedural sedation",
  ],
  mei: ["General anaesthesia", "Regional anaesthesia", "Emergency airway management"],
  noah: ["Emergency medicine", "Trauma resuscitation", "Procedural sedation"],
  zara: ["General practice, unsupervised", "Residential aged care"],
  elias: ["General practice, unsupervised", "Emergency medicine, rural generalist"],
  grace: ["Emergency medicine", "Trauma resuscitation"],
};

function makeEvidence(
  name: string,
  options: { amelia?: boolean; insurancePending?: boolean; awaitingApplicant?: boolean } = {},
): Evidence[] {
  const { amelia = false, insurancePending = false, awaitingApplicant = false } = options;
  return [
    {
      id: "registration",
      title: "Medical registration",
      facts: [
        { label: "Registration type", value: "General" },
        {
          label: "Registration number",
          value: amelia ? "MED000•••4821" : "MED000••••••",
          highlight: true,
        },
        { label: "Conditions shown", value: "None in synthetic record" },
      ],
      source: "Synthetic Ahpra register record",
      method: "Compared with simulated Ahpra register",
      applicantState: "Reused by applicant",
      checkState: "Simulated source match",
      checkedBy: "Credos simulated check",
      checkedAt: "5 Dec 2026 · 9:12 am",
      nextAction: "No reviewer action required",
    },
    {
      id: "qualification",
      title: "Primary qualification",
      facts: [
        { label: "Qualification", value: "MBBS", highlight: true },
        {
          label: "Awarding institution",
          value: amelia ? "University of Queensland" : "Australian medical school",
        },
        { label: "Holder", value: name },
      ],
      source: "Synthetic issuer record",
      method: "Compared with simulated graduate register",
      applicantState: "Reused by applicant",
      checkState: "Simulated source match",
      checkedBy: "Credos simulated check",
      checkedAt: "5 Dec 2026 · 9:14 am",
      nextAction: "No reviewer action required",
    },
    {
      id: "insurance",
      title: "Professional indemnity",
      facts: [
        { label: "Insurer", value: amelia ? "MDA National" : "Synthetic medical insurer" },
        { label: "Insured doctor", value: name },
        {
          label: "Cover end date",
          value: awaitingApplicant ? "Expired 30 Jun 2026" : "30 Jun 2027",
          highlight: true,
        },
      ],
      source: awaitingApplicant
        ? "Previous certificate uploaded by applicant"
        : "Certificate uploaded by applicant",
      method: awaitingApplicant
        ? "Current evidence requested"
        : insurancePending
          ? "Insurer confirmation pending"
          : "Compared with simulated insurer record",
      applicantState: "Applicant provided",
      checkState: awaitingApplicant
        ? "Awaiting applicant"
        : insurancePending
          ? "Awaiting reviewer check"
          : "Simulated source match",
      checkedBy: insurancePending || awaitingApplicant ? undefined : "Credos simulated check",
      checkedAt: insurancePending || awaitingApplicant ? undefined : "5 Dec 2026 · 9:16 am",
      nextAction: awaitingApplicant
        ? "Wait for updated insurance evidence"
        : insurancePending
          ? "Review updated insurance"
          : "No reviewer action required",
      updated: amelia || awaitingApplicant,
    },
  ];
}

function seedCases(): CaseRecord[] {
  return [
    {
      id: "amelia",
      initials: "AH",
      name: "Dr Amelia Hartley",
      role: "GP locum · Emergency Department",
      startDate: "14 Dec 2026",
      startOrder: 14,
      facility: "Wirra Creek Health Service",
      agency: "Regional Medical Staffing",
      status: "Ready for review",
      nextAction: "Review updated insurance",
      evidence: makeEvidence("Dr Amelia Hartley", { amelia: true, insurancePending: true }),
      scope: SCOPE.amelia,
      decision: {},
    },
    {
      id: "samuel",
      initials: "SO",
      name: "Dr Samuel Okafor",
      role: "Rural generalist",
      startDate: "16 Dec 2026",
      startOrder: 16,
      facility: "Wirra Creek Health Service",
      status: "Ready for review",
      nextAction: "Review local scope",
      evidence: makeEvidence("Dr Samuel Okafor"),
      scope: SCOPE.samuel,
      decision: {},
    },
    {
      id: "mei",
      initials: "MC",
      name: "Dr Mei-Lin Chau",
      role: "Anaesthetist",
      startDate: "18 Dec 2026",
      startOrder: 18,
      facility: "Wirra Creek Health Service",
      status: "Ready for review",
      nextAction: "Review requested anaesthesia scope",
      evidence: makeEvidence("Dr Mei-Lin Chau"),
      scope: SCOPE.mei,
      decision: {},
    },
    {
      id: "noah",
      initials: "NB",
      name: "Dr Noah Bennett",
      role: "Emergency medicine",
      startDate: "21 Dec 2026",
      startOrder: 21,
      facility: "Wirra Creek Health Service",
      status: "Ready for review",
      nextAction: "Begin credential review",
      evidence: makeEvidence("Dr Noah Bennett"),
      scope: SCOPE.noah,
      decision: {},
    },
    {
      id: "zara",
      initials: "ZP",
      name: "Dr Zara Patel",
      role: "GP visiting medical officer",
      startDate: "22 Dec 2026",
      startOrder: 22,
      facility: "Wirra Creek Health Service",
      status: "In local review",
      nextAction: "Complete scope decision",
      evidence: makeEvidence("Dr Zara Patel"),
      scope: SCOPE.zara,
      decision: {},
    },
    {
      id: "elias",
      initials: "EM",
      name: "Dr Elias Morgan",
      role: "Rural generalist",
      startDate: "23 Dec 2026",
      startOrder: 23,
      facility: "Wirra Creek Health Service",
      status: "Awaiting doctor",
      nextAction: "Wait for updated insurance evidence",
      evidence: makeEvidence("Dr Elias Morgan", { awaitingApplicant: true }),
      scope: SCOPE.elias,
      decision: {},
      request: {
        document: "insurance",
        reason: "Please provide a current professional indemnity certificate.",
        by: REVIEWER.name,
        at: "5 Dec 2026 · 8:31 am",
      },
    },
    {
      id: "grace",
      initials: "GN",
      name: "Dr Grace Nguyen",
      role: "Emergency medicine",
      startDate: "11 Dec 2026",
      startOrder: 11,
      facility: "Wirra Creek Health Service",
      status: "Decisions recorded",
      nextAction: "Decision complete",
      evidence: makeEvidence("Dr Grace Nguyen"),
      scope: SCOPE.grace,
      decision: {
        "Emergency medicine": "Approve",
        "Trauma resuscitation": "Approve",
      },
    },
  ];
}

const SEED_AUDIT: AuditEvent[] = [
  {
    id: 2,
    title: "Information requested",
    detail: "Current professional indemnity certificate requested.",
    actor: REVIEWER.name,
    at: "5 Dec 2026 · 8:31 am",
    caseId: "elias",
    doctor: "Dr Elias Morgan",
  },
  {
    id: 1,
    title: "Decision recorded",
    detail: "2 scope items approved.",
    actor: REVIEWER.name,
    at: "5 Dec 2026 · 8:18 am",
    caseId: "grace",
    doctor: "Dr Grace Nguyen",
  },
];

function Icon({
  name,
  size = 20,
}: {
  name:
    | "arrow"
    | "back"
    | "battery"
    | "check"
    | "chevron"
    | "clock"
    | "doc"
    | "filter"
    | "home"
    | "history"
    | "info"
    | "lock"
    | "page"
    | "person"
    | "reset"
    | "search"
    | "shield"
    | "signal"
    | "wifi";
  size?: number;
}) {
  const paths = {
    arrow: (
      <>
        <path d="M5 12h14" />
        <path d="m14 7 5 5-5 5" />
      </>
    ),
    back: <path d="m15 18-6-6 6-6" />,
    battery: (
      <>
        <rect x="3" y="7" width="17" height="10" rx="2" />
        <path d="M22 10v4M6 10h10v4H6z" />
      </>
    ),
    check: <path d="m5 12 4 4L19 7" />,
    chevron: <path d="m9 18 6-6-6-6" />,
    clock: (
      <>
        <circle cx="12" cy="12" r="9" />
        <path d="M12 7v5l3 2" />
      </>
    ),
    doc: (
      <>
        <path d="M14 2H6a2 2 0 0 0-2 2v16h16V8Z" />
        <path d="M14 2v6h6M8 13h8M8 17h6" />
      </>
    ),
    filter: <path d="M4 6h16M7 12h10M10 18h4" />,
    home: (
      <>
        <path d="m3 11 9-8 9 8" />
        <path d="M5 10v11h14V10M9 21v-6h6v6" />
      </>
    ),
    history: (
      <>
        <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
        <path d="M3 3v5h5M12 7v5l3 2" />
      </>
    ),
    info: (
      <>
        <circle cx="12" cy="12" r="9" />
        <path d="M12 11v5M12 8h.01" />
      </>
    ),
    lock: (
      <>
        <rect x="5" y="10" width="14" height="11" rx="2" />
        <path d="M8 10V7a4 4 0 0 1 8 0v3" />
      </>
    ),
    page: (
      <>
        <path d="M14 2H6a2 2 0 0 0-2 2v16h12a2 2 0 0 0 2-2V8Z" />
        <path d="M14 2v6h6M8 13h8M8 17h5" />
      </>
    ),
    person: (
      <>
        <circle cx="9" cy="7" r="3" />
        <path d="M3 19a6 6 0 0 1 12 0" />
        <path d="M16 11h5M18.5 8.5v5" />
      </>
    ),
    reset: (
      <>
        <path d="M20 11a8 8 0 1 0-2.34 5.66" />
        <path d="M20 4v7h-7" />
      </>
    ),
    search: (
      <>
        <circle cx="11" cy="11" r="7" />
        <path d="m20 20-4-4" />
      </>
    ),
    shield: (
      <>
        <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z" />
        <path d="m9 12 2 2 4-5" />
      </>
    ),
    signal: <path d="M4 18v-3M8 18v-6M12 18V9M16 18V6M20 18V3" />,
    wifi: (
      <>
        <path d="M5 9a11 11 0 0 1 14 0M8 13a6 6 0 0 1 8 0M11 17a2 2 0 0 1 2 0" />
        <path d="M12 19h.01" />
      </>
    ),
  };
  return (
    <svg
      aria-hidden="true"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {paths[name]}
    </svg>
  );
}

function StatusPill({ status }: { status: string }) {
  const slug = status.toLowerCase().replaceAll(" ", "-");
  const icon =
    status.includes("Awaiting") || status.includes("review") || status.includes("action")
      ? "clock"
      : "check";
  return (
    <span className={`status-pill ${slug}`}>
      <Icon name={icon} size={11} />
      {status}
    </span>
  );
}

function SystemStatusBar() {
  return (
    <div className="system-status" aria-label="Phone status">
      <b>9:41</b>
      <span className="camera-cutout" aria-hidden="true" />
      <span className="system-icons">
        <Icon name="signal" size={14} />
        <Icon name="wifi" size={15} />
        <Icon name="battery" size={17} />
      </span>
    </div>
  );
}

function WorkspaceHeader() {
  return (
    <header className="workspace-header">
      <div className="brand-block">
        <img src="/credos-wordmark.png" alt="Credos" />
        <small>Wirra Creek Health Service</small>
      </div>
      <div className="reviewer-block" aria-label="Signed in reviewer">
        <span>PN</span>
        <div>
          <b>Dr Priya Nair</b>
          <small>Director of Medical Services</small>
        </div>
      </div>
    </header>
  );
}

function PageHeader({
  title,
  eyebrow,
  back,
}: {
  title: string;
  eyebrow?: string;
  back?: () => void;
}) {
  return (
    <div className="page-header">
      {back ? (
        <button className="icon-button" onClick={back} aria-label="Go back">
          <Icon name="back" />
        </button>
      ) : (
        <span />
      )}
      <div>
        {eyebrow && <small>{eyebrow}</small>}
        <b>{title}</b>
      </div>
      <span />
    </div>
  );
}

function AppNav({
  activeTab,
  goQueue,
  goSearch,
  goAudit,
}: {
  activeTab: "queue" | "search" | "audit";
  goQueue: () => void;
  goSearch: () => void;
  goAudit: () => void;
}) {
  return (
    <nav className="app-nav" aria-label="Workspace navigation">
      <button className={activeTab === "queue" ? "active" : ""} onClick={goQueue}>
        <Icon name="home" />
        Queue
      </button>
      <button className={activeTab === "search" ? "active" : ""} onClick={goSearch}>
        <Icon name="search" />
        Search
      </button>
      <button className={activeTab === "audit" ? "active" : ""} onClick={goAudit}>
        <Icon name="history" />
        Audit log
      </button>
      <span className="home-indicator" aria-hidden="true" />
    </nav>
  );
}

function StickyAction({ children }: { children: React.ReactNode }) {
  return <div className="sticky-action">{children}</div>;
}

function QueueScreen({
  cases,
  filter,
  setFilter,
  query,
  setQuery,
  openCase,
  scrollTop,
  setScrollTop,
}: {
  cases: CaseRecord[];
  filter: CaseStatus;
  setFilter: (status: CaseStatus) => void;
  query: string;
  setQuery: (query: string) => void;
  openCase: (id: string) => void;
  scrollTop: number;
  setScrollTop: (top: number) => void;
}) {
  const scrollRef = useRef<HTMLElement>(null);
  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = scrollTop;
  }, [scrollTop]);
  const visible = useMemo(
    () =>
      cases
        .filter(
          (item) => item.status === filter && item.name.toLowerCase().includes(query.toLowerCase()),
        )
        .sort((a, b) => a.startOrder - b.startOrder),
    [cases, filter, query],
  );
  return (
    <>
      <PageHeader title="Credentialling queue" eyebrow="HOSPITAL WORKSPACE" />
      <main
        className="page-content queue-content"
        ref={scrollRef}
        onScroll={(event) => setScrollTop(event.currentTarget.scrollTop)}
      >
        <section className="queue-overview">
          <div>
            <small>WIRRA CREEK HEALTH SERVICE</small>
            <h1>Today&apos;s credentialling</h1>
            <p>
              <b>{cases.filter((item) => item.status === "Ready for review").length}</b> cases ready
              · <b>{cases.filter((item) => item.status === "Awaiting doctor").length}</b> waiting on
              doctors
            </p>
          </div>
          <span className="overview-mark">
            <Icon name="shield" size={22} />
          </span>
        </section>
        <label className="search-box">
          <Icon name="search" size={18} />
          <span className="sr-only">Search doctor names</span>
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search doctor names"
          />
        </label>
        <div className="filter-grid" aria-label="Queue status filters">
          {STATUS_OPTIONS.map((status) => (
            <button
              key={status}
              className={filter === status ? "active" : ""}
              onClick={() => setFilter(status)}
            >
              <b>{cases.filter((item) => item.status === status).length}</b>
              <span>{status}</span>
            </button>
          ))}
        </div>
        <div className="queue-summary">
          <span>
            <Icon name="filter" size={15} />
            {filter}
          </span>
          <b>
            {visible.length} {visible.length === 1 ? "case" : "cases"}
          </b>
        </div>
        <div className="case-list">
          {visible.map((item) => (
            <button className="case-row" key={item.id} onClick={() => openCase(item.id)}>
              <span className="avatar">{item.initials}</span>
              <span className="row-copy">
                <b>{item.name}</b>
                <small>
                  {item.role} · starts {item.startDate}
                </small>
                <StatusPill status={item.status} />
                <p>
                  <strong>Next:</strong> {item.nextAction}
                </p>
              </span>
              <Icon name="chevron" size={18} />
            </button>
          ))}
          {visible.length === 0 && (
            <div className="empty-state">
              <Icon name="search" />
              <b>No matching cases</b>
              <p>Try another name or status filter.</p>
            </div>
          )}
        </div>
      </main>
    </>
  );
}

function SearchIllustration({ empty = false }: { empty?: boolean }) {
  return (
    <div className={`search-illustration ${empty ? "small" : ""}`} aria-hidden="true">
      <span className="illustration-page back">
        <Icon name="page" size={31} />
      </span>
      <span className="illustration-page front">
        <Icon name="page" size={34} />
      </span>
      <span className="illustration-glass">
        <Icon name="search" size={31} />
      </span>
    </div>
  );
}

function SearchScreen({
  cases,
  context,
  setContext,
  query,
  setQuery,
  filter,
  setFilter,
  scrollTop,
  setScrollTop,
  openDoctor,
  openPatient,
  openDocument,
}: {
  cases: CaseRecord[];
  context: SearchContext;
  setContext: (context: SearchContext) => void;
  query: string;
  setQuery: (query: string) => void;
  filter: SearchFilter;
  setFilter: (filter: SearchFilter) => void;
  scrollTop: number;
  setScrollTop: (top: number) => void;
  openDoctor: (id: string) => void;
  openPatient: (id: string) => void;
  openDocument: (id: string) => void;
}) {
  const scrollRef = useRef<HTMLElement>(null);
  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = scrollTop;
  }, [scrollTop]);
  const term = query.trim().toLowerCase();
  const doctors = term
    ? cases.filter((item) =>
        [item.name, item.role, item.status, item.nextAction, item.agency ?? ""]
          .join(" ")
          .toLowerCase()
          .includes(term),
      )
    : [];
  const patients =
    context === "clinical" && term
      ? PATIENTS.filter((item) =>
          [item.name, item.recordNumber, item.location, ...item.keywords]
            .join(" ")
            .toLowerCase()
            .includes(term),
        )
      : [];
  const documents = term
    ? HOSPITAL_DOCUMENTS.filter((item) =>
        [item.title, item.department, item.version, ...item.keywords]
          .join(" ")
          .toLowerCase()
          .includes(term),
      ).sort((a, b) => (a.status === b.status ? 0 : a.status === "Current" ? -1 : 1))
    : [];
  const total = doctors.length + patients.length + documents.length;
  const filters: SearchFilter[] = [
    "All",
    "Doctors",
    ...(context === "clinical" ? (["Patients"] as SearchFilter[]) : []),
    "Hospital documents",
  ];
  const showDoctors = filter === "All" || filter === "Doctors";
  const showPatients = context === "clinical" && (filter === "All" || filter === "Patients");
  const showDocuments = filter === "All" || filter === "Hospital documents";
  const visibleCount =
    (showDoctors ? doctors.length : 0) +
    (showPatients ? patients.length : 0) +
    (showDocuments ? documents.length : 0);

  const resultHeading = (title: string, count: number) => (
    <div className="result-heading">
      <b>{title}</b>
      <span>{count}</span>
    </div>
  );

  return (
    <>
      <PageHeader title="Search" eyebrow="WIRRA CREEK HEALTH SERVICE" />
      <main
        className="page-content search-content"
        ref={scrollRef}
        onScroll={(event) => setScrollTop(event.currentTarget.scrollTop)}
      >
        <div className="context-switch" aria-label="Search access context">
          <button
            className={context === "credentialling" ? "active" : ""}
            onClick={() => {
              setContext("credentialling");
              if (filter === "Patients") setFilter("All");
            }}
          >
            Credentialling
          </button>
          <button
            className={context === "clinical" ? "active" : ""}
            onClick={() => setContext("clinical")}
          >
            Clinical demo
          </button>
        </div>
        <label className="global-search">
          <Icon name="search" size={19} />
          <span className="sr-only">Search doctors, patients or hospital documents</span>
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search doctors, patients or hospital documents"
          />
          {query && (
            <button type="button" onClick={() => setQuery("")} aria-label="Clear search">
              Clear
            </button>
          )}
        </label>
        <div className="search-filters" aria-label="Search result filters">
          {filters.map((item) => (
            <button
              key={item}
              className={filter === item ? "active" : ""}
              onClick={() => setFilter(item)}
            >
              {item}
            </button>
          ))}
        </div>
        {context === "credentialling" && (
          <div className="context-notice">
            <Icon name="lock" size={14} />
            Patient records are hidden in credentialling context.
          </div>
        )}
        {!term ? (
          <section className="search-landing">
            <SearchIllustration />
            <h1>Find hospital information</h1>
            <p>
              Search credential files and hospital documents
              {context === "clinical" ? ", or authorised patient history." : "."}
            </p>
            <div className="search-suggestions">
              <button onClick={() => setQuery("Amelia")}>Amelia</button>
              <button onClick={() => setQuery("transfer")}>transfer</button>
              {context === "clinical" && (
                <button onClick={() => setQuery("Evelyn Brooks")}>Evelyn Brooks</button>
              )}
            </div>
          </section>
        ) : visibleCount === 0 ? (
          <section className="search-empty">
            <SearchIllustration empty />
            <h2>No results for &ldquo;{query}&rdquo;</h2>
            <p>Check the spelling, try a broader term or choose another category.</p>
            <button className="secondary-button" onClick={() => setQuery("")}>
              Clear search
            </button>
          </section>
        ) : (
          <div className="search-results">
            <p className="result-count">
              <b>{visibleCount}</b> of {total} matching results shown
            </p>
            {showDoctors && doctors.length > 0 && (
              <section>
                {resultHeading("Doctors", doctors.length)}
                <div className="grouped-results">
                  {doctors.map((item) => (
                    <button key={item.id} onClick={() => openDoctor(item.id)}>
                      <span className="result-icon">
                        <Icon name="person" />
                      </span>
                      <span>
                        <b>{item.name}</b>
                        <small>{item.agency ? `${item.role} · ${item.agency}` : item.role}</small>
                        <p>{item.nextAction}</p>
                      </span>
                      <Icon name="chevron" size={17} />
                    </button>
                  ))}
                </div>
              </section>
            )}
            {showPatients && patients.length > 0 && (
              <section>
                {resultHeading("Patients", patients.length)}
                <div className="grouped-results">
                  {patients.map((item) => (
                    <button key={item.id} onClick={() => openPatient(item.id)}>
                      <span className="result-icon">
                        <Icon name="history" />
                      </span>
                      <span>
                        <b>{item.name}</b>
                        <small>
                          {item.recordNumber} · {item.location}
                        </small>
                        <p>View authorised patient history</p>
                      </span>
                      <Icon name="chevron" size={17} />
                    </button>
                  ))}
                </div>
              </section>
            )}
            {showDocuments && documents.length > 0 && (
              <section>
                {resultHeading("Hospital documents", documents.length)}
                <div className="grouped-results">
                  {documents.map((item) => (
                    <button key={item.id} onClick={() => openDocument(item.id)}>
                      <span className="result-icon">
                        <Icon name="page" />
                      </span>
                      <span>
                        <b>{item.title}</b>
                        <small>
                          {item.department} · {item.version}
                        </small>
                        <StatusPill status={item.status} />
                      </span>
                      <Icon name="chevron" size={17} />
                    </button>
                  ))}
                </div>
              </section>
            )}
          </div>
        )}
      </main>
    </>
  );
}

function EvidenceSummary({ evidence }: { evidence: Evidence[] }) {
  const checked = evidence.filter(
    (item) =>
      item.checkState === "Simulated source match" || item.checkState === "Reviewer checked",
  ).length;
  const remaining = evidence.length - checked;
  return (
    <div className="evidence-summary">
      <Icon name="shield" />
      <span>
        <b>
          {checked} checked · {remaining} to review
        </b>
        <small>Based on the evidence shown below</small>
      </span>
    </div>
  );
}

function CredentialFile({
  record,
  back,
  openBrief,
  openLocal,
}: {
  record: CaseRecord;
  back: () => void;
  openBrief: (id: EvidenceId, origin: HTMLElement) => void;
  openLocal: () => void;
}) {
  const evidenceForDisplay = [...record.evidence].sort((a, b) => {
    const aNeedsReview = a.checkState === "Awaiting reviewer check" ? 0 : 1;
    const bNeedsReview = b.checkState === "Awaiting reviewer check" ? 0 : 1;
    return aNeedsReview - bNeedsReview;
  });
  return (
    <>
      <PageHeader title="Credential file" back={back} />
      <main className="page-content with-action">
        <section className="person-card">
          <span className="avatar large">{record.initials}</span>
          <div>
            <h1>{record.name}</h1>
            <p>{record.role}</p>
            <StatusPill status={record.status} />
          </div>
        </section>
        <dl className="case-meta">
          <div>
            <dt>Facility</dt>
            <dd>{record.facility}</dd>
          </div>
          {record.agency && (
            <div>
              <dt>Agency handoff</dt>
              <dd>{record.agency}</dd>
            </div>
          )}
          <div>
            <dt>Proposed start</dt>
            <dd>{record.startDate}</dd>
          </div>
        </dl>
        <div className="next-action">
          <Icon name="clock" />
          <span>
            <small>OUTSTANDING ACTION</small>
            <b>{record.nextAction}</b>
          </span>
        </div>
        {record.request && (
          <div className="request-banner">
            <b>Information requested</b>
            <p>{record.request.reason}</p>
            <small>
              {record.request.by} · {record.request.at}
            </small>
          </div>
        )}
        <EvidenceSummary evidence={record.evidence} />
        <div className="section-heading">
          <div>
            <h2>Submitted evidence</h2>
            <p>Open an item to review its facts and source</p>
          </div>
        </div>
        <div className="evidence-list">
          {evidenceForDisplay.map((item) => (
            <button
              key={item.id}
              className="evidence-row"
              onClick={(event) => openBrief(item.id, event.currentTarget)}
            >
              <span
                className={`document-icon ${item.checkState.includes("Awaiting") ? "attention" : ""}`}
              >
                <Icon name="doc" />
              </span>
              <span className="row-copy">
                <b>{item.title}</b>
                <small>{item.facts.map((fact) => fact.value).join(" · ")}</small>
                <span className="tag-line">
                  <StatusPill status={item.applicantState} />
                  <StatusPill status={item.checkState} />
                  {(item.checkState === "Simulated source match" ||
                    item.checkState === "Reviewer checked") && (
                    <StatusPill status="Hospital accepted" />
                  )}
                </span>
                {item.updated && <em>Updated evidence</em>}
              </span>
              <Icon name="chevron" size={18} />
            </button>
          ))}
        </div>
        {record.allCredentials && record.allCredentials.length > 0 && (
          <>
            <div className="section-heading">
              <div>
                <h2>All credentials</h2>
                <p>{record.allCredentials.length} items on file</p>
              </div>
            </div>
            <div className="evidence-list">
              {record.allCredentials.map((cred) => (
                <div key={cred.credential_type} className="evidence-row" style={{ cursor: "default" }}>
                  <span className={`document-icon ${cred.status === "expired" || cred.status === "not_submitted" ? "attention" : ""}`}>
                    <Icon name="doc" />
                  </span>
                  <span className="row-copy">
                    <b>{cred.title}</b>
                    <small>{cred.source ?? "—"}{cred.valid_until ? ` · Valid until ${cred.valid_until}` : ""}</small>
                    <span className="tag-line">
                      <StatusPill status={cred.status === "verified" ? "Simulated source match" : cred.status === "expired" ? "Expired" : cred.status === "not_submitted" ? "Awaiting applicant" : cred.status.replace(/_/g, " ")} />
                    </span>
                  </span>
                  {cred.has_pdf && record.doctorId && (
                    <a href={`/api/documents?doctor=${record.doctorId}&type=${cred.credential_type}`} target="_blank" rel="noopener" style={{ fontSize: 12, color: "#1A63C4", textDecoration: "none", whiteSpace: "nowrap", padding: "4px 8px" }}>PDF</a>
                  )}
                </div>
              ))}
            </div>
          </>
        )}
        <div className="section-heading">
          <div>
            <h2>Local review</h2>
            <p>Facility-specific clinical decision</p>
          </div>
        </div>
        <button className="local-card" onClick={openLocal}>
          <span>
            <b>Scope of clinical practice</b>
            <small>{record.scope.length} items requested</small>
            <StatusPill
              status={
                record.status === "Decisions recorded" ? "Decision recorded" : "Needs decision"
              }
            />
          </span>
          <Icon name="chevron" />
        </button>
      </main>
      <StickyAction>
        <button className="primary-button" onClick={openLocal}>
          {record.status === "Decisions recorded" ? "View recorded decision" : "Open local review"}
          <Icon name="arrow" />
        </button>
      </StickyAction>
    </>
  );
}

function EvidenceBrief({
  evidence,
  back,
  viewSource,
  recordCheck,
}: {
  evidence: Evidence;
  back: () => void;
  viewSource: () => void;
  recordCheck: () => void;
}) {
  const canCheck = evidence.checkState === "Awaiting reviewer check";
  return (
    <>
      <PageHeader title={evidence.title} back={back} />
      <main className="page-content with-action">
        <div className="brief-title">
          <span className="document-icon large">
            <Icon name="doc" size={24} />
          </span>
          <div>
            <small>EVIDENCE BRIEF</small>
            <h1>{evidence.title}</h1>
          </div>
        </div>
        <section className="facts-card">
          <h2>Key facts</h2>
          {evidence.facts.map((fact) => (
            <div key={fact.label}>
              <span>{fact.label}</span>
              <b>{fact.value}</b>
            </div>
          ))}
        </section>
        <section className="brief-section">
          <h2>Source and method</h2>
          <p>
            <b>{evidence.source}</b>
          </p>
          <p>{evidence.method}</p>
          <div className="tag-line">
            <StatusPill status={evidence.applicantState} />
            <StatusPill status={evidence.checkState} />
          </div>
        </section>
        <section className="brief-section">
          <h2>Check record</h2>
          {evidence.checkedBy ? (
            <div className="check-record">
              <span className="avatar small">PN</span>
              <span>
                <b>{evidence.checkedBy}</b>
                <small>{evidence.checkedAt}</small>
              </span>
            </div>
          ) : (
            <p>No reviewer check has been recorded.</p>
          )}
        </section>
        <section className={`next-step-card ${canCheck ? "attention" : ""}`}>
          <small>NEXT ACTION</small>
          <b>{evidence.nextAction}</b>
        </section>
        <button className="secondary-button full" onClick={viewSource}>
          View source
          <Icon name="arrow" />
        </button>
      </main>
      {canCheck && (
        <StickyAction>
          <button className="primary-button" onClick={recordCheck}>
            <Icon name="shield" />
            Record simulated check
          </button>
        </StickyAction>
      )}
    </>
  );
}

function SourceDocument({
  record,
  evidence,
  back,
}: {
  record: CaseRecord;
  evidence: Evidence;
  back: () => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const [showPdf, setShowPdf] = useState(false);
  const sourceName =
    evidence.id === "ahpra_registration" || evidence.id === "registration"
      ? "SIMULATED AHPRA REGISTER"
      : evidence.id === "qualifications" || evidence.id === "qualification"
        ? "SYNTHETIC ISSUER RECORD"
        : "SYNTHETIC INSURANCE CERTIFICATE";
  const pdfType = evidence.id === "registration" ? "ahpra_registration"
    : evidence.id === "qualification" ? "qualifications"
    : evidence.id === "insurance" ? "professional_indemnity"
    : evidence.id;
  const hasPdf = !!record.doctorId;
  const pdfUrl = hasPdf ? `/api/documents?doctor=${record.doctorId}&type=${pdfType}` : null;

  if (showPdf && pdfUrl) {
    return (
      <>
        <PageHeader title="PDF document" back={() => setShowPdf(false)} />
        <main className="page-content source-content expanded">
          <div className="synthetic-label">
            <Icon name="info" />
            <span>
              <b>Simulated document</b>
              <small>Mock PDF · not from a live source</small>
            </span>
          </div>
          <iframe src={pdfUrl} style={{ width: "100%", height: "calc(100vh - 160px)", border: "none", borderRadius: 8 }} title={evidence.title} />
        </main>
      </>
    );
  }

  return (
    <>
      <PageHeader title="Source document" back={back} />
      <main className={`page-content source-content ${expanded ? "expanded" : ""}`}>
        <div className="synthetic-label">
          <Icon name="info" />
          <span>
            <b>Synthetic source</b>
            <small>Demonstration record · not a live check</small>
          </span>
        </div>
        <article className="source-paper">
          <p>{sourceName}</p>
          <h1>{evidence.title}</h1>
          <div className="paper-rule" />
          <div className="paper-field">
            <small>Applicant</small>
            <b>{record.name}</b>
          </div>
          {evidence.facts.map((fact) => (
            <div key={fact.label} className={`paper-field ${fact.highlight ? "highlighted" : ""}`}>
              <small>{fact.label}</small>
              <b>{fact.value}</b>
              {fact.highlight && <em>Field behind result</em>}
            </div>
          ))}
          <div className="source-stamp">
            <Icon name="check" size={15} />
            SYNTHETIC RECORD
          </div>
        </article>
        <button className="secondary-button full" onClick={() => setExpanded((value) => !value)}>
          {expanded ? "Fit document to phone" : "Expand document"}
        </button>
        {pdfUrl && (
          <button className="secondary-button full" style={{ marginTop: 8 }} onClick={() => setShowPdf(true)}>
            View uploaded PDF
          </button>
        )}
      </main>
    </>
  );
}

function RequestSheet({
  evidence,
  close,
  submit,
}: {
  evidence: Evidence[];
  close: () => void;
  submit: (document: EvidenceId, reason: string) => void;
}) {
  const [document, setDocument] = useState<EvidenceId>("insurance");
  const [reason, setReason] = useState("");
  return (
    <div className="sheet-backdrop" role="presentation" onMouseDown={close}>
      <section
        className="bottom-sheet"
        role="dialog"
        aria-modal="true"
        aria-labelledby="request-title"
        onMouseDown={(event) => event.stopPropagation()}
      >
        <div className="sheet-handle" />
        <h2 id="request-title">Request more information</h2>
        <p>Priya&apos;s request will move this case to Awaiting doctor.</p>
        <label>
          Relevant document
          <select
            value={document}
            onChange={(event) => setDocument(event.target.value as EvidenceId)}
          >
            {evidence.map((item) => (
              <option key={item.id} value={item.id}>
                {item.title}
              </option>
            ))}
          </select>
        </label>
        <label>
          Reason
          <textarea
            autoFocus
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            placeholder="What does the doctor need to provide?"
          />
        </label>
        <button
          className="primary-button"
          disabled={!reason.trim()}
          onClick={() => submit(document, reason.trim())}
        >
          Confirm request
        </button>
        <button className="secondary-button full" onClick={close}>
          Cancel
        </button>
      </section>
    </div>
  );
}

function LocalReview({
  record,
  back,
  preview,
  request,
}: {
  record: CaseRecord;
  back: () => void;
  preview: (decision: Record<string, ScopeChoice>) => void;
  request: (document: EvidenceId, reason: string) => void;
}) {
  const [choices, setChoices] = useState<Record<string, ScopeChoice>>(record.decision);
  const [showRequest, setShowRequest] = useState(false);
  const [restoreRequestFocus, setRestoreRequestFocus] = useState(false);
  const closeSheet = () => {
    setShowRequest(false);
    setRestoreRequestFocus(true);
  };
  const unreviewedEvidence = record.evidence.filter(
    (item) =>
      item.checkState === "Awaiting reviewer check" || item.checkState === "Awaiting applicant",
  );
  if (record.status === "Decisions recorded") {
    const approved = record.scope.filter((item) => record.decision[item] === "Approve");
    return (
      <>
        <PageHeader title="Local review" back={back} />
        <main className="page-content">
          <div className="decision-complete">
            <span>
              <Icon name="check" size={25} />
            </span>
            <h1>Decision recorded</h1>
            <p>
              Recorded by {REVIEWER.name} for {record.facility}.
            </p>
          </div>
          <section className="decision-card">
            <h2>Approved</h2>
            {approved.map((item) => (
              <div key={item}>
                <Icon name="check" size={15} />
                {item}
              </div>
            ))}
          </section>
        </main>
      </>
    );
  }
  return (
    <>
      <PageHeader title="Local review" back={back} />
      <main className="page-content with-double-action">
        <div className="local-heading">
          <p>REQUESTED CLINICAL WORK</p>
          <h1>{record.name}</h1>
          <span>
            {record.role} · {record.facility}
          </span>
        </div>
        {unreviewedEvidence.length > 0 && (
          <div className="evidence-warning">
            <Icon name="info" />
            <span>
              <b>{unreviewedEvidence.length} evidence item needs attention</b>
              <small>{unreviewedEvidence.map((item) => item.title).join(", ")}</small>
            </span>
          </div>
        )}
        <div className="section-heading">
          <div>
            <h2>Choose a decision for each item</h2>
            <p>Selections are reviewed before they are recorded</p>
          </div>
        </div>
        <div className="scope-list">
          {record.scope.map((item) => (
            <section key={item}>
              <b>{item}</b>
              <div className="choice-group" aria-label={`Decision for ${item}`}>
                <button
                  className={choices[item] === "Approve" ? "selected approve" : ""}
                  onClick={() => setChoices((old) => ({ ...old, [item]: "Approve" }))}
                >
                  <Icon name="check" size={14} />
                  Approve
                </button>
                <button
                  className={choices[item] === "Defer" ? "selected defer" : ""}
                  onClick={() => setChoices((old) => ({ ...old, [item]: "Defer" }))}
                >
                  <Icon name="clock" size={14} />
                  Defer
                </button>
              </div>
            </section>
          ))}
        </div>
        <div className="signing-card">
          <span className="avatar">PN</span>
          <div>
            <small>DECISION RECORDED BY</small>
            <b>{REVIEWER.name}</b>
            <p>{REVIEWER.role}</p>
          </div>
        </div>
      </main>
      <StickyAction>
        <button
          className="primary-button"
          disabled={Object.keys(choices).length !== record.scope.length}
          onClick={() => preview(choices)}
        >
          Review decision
          <Icon name="arrow" />
        </button>
        <button
          key={restoreRequestFocus ? "request-restored" : "request-default"}
          autoFocus={restoreRequestFocus}
          className="secondary-button full"
          onClick={() => {
            setRestoreRequestFocus(false);
            setShowRequest(true);
          }}
        >
          Request more information
        </button>
      </StickyAction>
      {showRequest && (
        <RequestSheet
          evidence={record.evidence}
          close={closeSheet}
          submit={(document, reason) => {
            request(document, reason);
            setShowRequest(false);
          }}
        />
      )}
    </>
  );
}

function DecisionReview({
  record,
  choices,
  back,
  confirm,
}: {
  record: CaseRecord;
  choices: Record<string, ScopeChoice>;
  back: () => void;
  confirm: () => void;
}) {
  const approved = record.scope.filter((item) => choices[item] === "Approve");
  const deferred = record.scope.filter((item) => choices[item] === "Defer");
  return (
    <>
      <PageHeader title="Review decision" back={back} />
      <main className="page-content with-action">
        <div className="decision-review-title">
          <small>LOCAL CLINICAL DECISION</small>
          <h1>{record.name}</h1>
          <p>{record.facility}</p>
        </div>
        <section className="decision-card">
          <h2>Approve</h2>
          {approved.length ? (
            approved.map((item) => (
              <div key={item}>
                <Icon name="check" size={15} />
                {item}
              </div>
            ))
          ) : (
            <p>No items selected.</p>
          )}
        </section>
        <section className="decision-card deferred">
          <h2>Defer · remains pending</h2>
          {deferred.length ? (
            deferred.map((item) => (
              <div key={item}>
                <Icon name="clock" size={15} />
                {item}
              </div>
            ))
          ) : (
            <p>No deferred items.</p>
          )}
        </section>
        <div className="privacy-note">
          <Icon name="lock" />
          <span>
            <b>Facility-specific decision</b>
            <p>Priya&apos;s name and the current demo time will be added to the audit log.</p>
          </span>
        </div>
      </main>
      <StickyAction>
        <button className="primary-button" onClick={confirm}>
          Record decision
          <Icon name="check" />
        </button>
      </StickyAction>
    </>
  );
}

function PatientHistory({
  record,
  back,
  openItem,
}: {
  record: PatientRecord;
  back: () => void;
  openItem: (id: string) => void;
}) {
  const [historyQuery, setHistoryQuery] = useState("");
  const term = historyQuery.trim().toLowerCase();
  const timeline = record.timeline.filter((item) =>
    [item.type, item.date, item.title, item.summary].join(" ").toLowerCase().includes(term),
  );
  return (
    <>
      <PageHeader title="Patient history" back={back} />
      <main className="page-content">
        <section className="patient-heading">
          <span className="avatar large">{record.initials}</span>
          <div>
            <small>AUTHORISED CLINICAL DEMO</small>
            <h1>{record.name}</h1>
            <p>
              {record.recordNumber} · {record.location}
            </p>
          </div>
        </section>
        <div className="clinical-notice">
          <Icon name="lock" size={15} />
          Synthetic clinical record · separate from workforce evidence
        </div>
        <label className="history-search">
          <Icon name="search" size={17} />
          <span className="sr-only">Search within patient history</span>
          <input
            value={historyQuery}
            onChange={(event) => setHistoryQuery(event.target.value)}
            placeholder="Search within this history"
          />
          {historyQuery && (
            <button
              type="button"
              onClick={() => setHistoryQuery("")}
              aria-label="Clear history search"
            >
              Clear
            </button>
          )}
        </label>
        <div className="section-heading">
          <div>
            <h2>Timeline</h2>
            <p>{timeline.length} matching entries</p>
          </div>
        </div>
        <div className="history-timeline">
          {timeline.map((item) => (
            <button key={item.id} onClick={() => openItem(item.id)}>
              <i />
              <span>
                <small>
                  {item.date} · {item.type}
                </small>
                <b>{item.title}</b>
                <p>{item.summary}</p>
              </span>
              <Icon name="chevron" size={17} />
            </button>
          ))}
          {timeline.length === 0 && (
            <div className="inline-empty">
              <b>No history entries match</b>
              <p>Try another term.</p>
            </div>
          )}
        </div>
      </main>
    </>
  );
}

function PatientTimelineItem({
  record,
  itemId,
  back,
}: {
  record: PatientRecord;
  itemId: string;
  back: () => void;
}) {
  const item = record.timeline.find((entry) => entry.id === itemId) ?? record.timeline[0];
  return (
    <>
      <PageHeader title={item.type} back={back} />
      <main className="page-content">
        <article className="visit-detail">
          <small>AUTHORISED CLINICAL DEMO</small>
          <h1>{item.title}</h1>
          <p className="visit-meta">
            {record.name} · {record.recordNumber}
          </p>
          <dl>
            <div>
              <dt>Date</dt>
              <dd>{item.date}</dd>
            </div>
            <div>
              <dt>Location</dt>
              <dd>{record.location}</dd>
            </div>
            <div>
              <dt>Entry type</dt>
              <dd>{item.type}</dd>
            </div>
          </dl>
          <h2>Sample record</h2>
          <p>{item.detail}</p>
        </article>
        <div className="clinical-notice">
          <Icon name="lock" size={15} />
          Patient information is unavailable outside the clinical demo context.
        </div>
      </main>
    </>
  );
}

function HospitalDocumentDetail({
  document,
  back,
  viewSource,
  openCurrent,
}: {
  document: HospitalDocument;
  back: () => void;
  viewSource: () => void;
  openCurrent: (id: string) => void;
}) {
  return (
    <>
      <PageHeader title="Hospital document" back={back} />
      <main className="page-content with-action">
        <div className="document-heading">
          <span className="document-icon large">
            <Icon name="page" size={25} />
          </span>
          <div>
            <StatusPill status={document.status} />
            <h1>{document.title}</h1>
          </div>
        </div>
        <dl className="document-meta">
          <div>
            <dt>Owning department</dt>
            <dd>{document.department}</dd>
          </div>
          <div>
            <dt>Version</dt>
            <dd>{document.version}</dd>
          </div>
          <div>
            <dt>Effective date</dt>
            <dd>{document.effectiveDate}</dd>
          </div>
        </dl>
        <section className="document-summary">
          <h2>Summary</h2>
          <p>{document.summary}</p>
        </section>
        {document.status === "Superseded" && document.currentId && (
          <button className="current-version-link" onClick={() => openCurrent(document.currentId!)}>
            <span>
              <small>CURRENT VERSION AVAILABLE</small>
              <b>Open Patient Transfer Procedure · Version 4.0</b>
            </span>
            <Icon name="chevron" size={17} />
          </button>
        )}
      </main>
      <StickyAction>
        <button className="primary-button" onClick={viewSource}>
          View full document
          <Icon name="arrow" />
        </button>
      </StickyAction>
    </>
  );
}

function HospitalDocumentSource({
  document,
  back,
}: {
  document: HospitalDocument;
  back: () => void;
}) {
  return (
    <>
      <PageHeader title="Full document" back={back} />
      <main className="page-content">
        <div className="synthetic-label">
          <Icon name="info" />
          <span>
            <b>Synthetic hospital document</b>
            <small>For demonstration only</small>
          </span>
        </div>
        <article className="hospital-paper">
          <p>WIRRA CREEK HEALTH SERVICE</p>
          <h1>{document.title}</h1>
          <div className="paper-rule" />
          <dl>
            <div>
              <dt>Department</dt>
              <dd>{document.department}</dd>
            </div>
            <div>
              <dt>Version</dt>
              <dd>{document.version}</dd>
            </div>
            <div>
              <dt>Effective</dt>
              <dd>{document.effectiveDate}</dd>
            </div>
          </dl>
          <h2>Purpose</h2>
          <p>{document.summary}</p>
          <h2>Sample procedure</h2>
          <ol>
            <li>Confirm the clinical need, destination and accepting team.</li>
            <li>Complete the required assessment and transfer documentation.</li>
            <li>Provide a structured handover and record departure details.</li>
          </ol>
          <div className="source-stamp">
            <Icon name="check" size={15} />
            SYNTHETIC RECORD
          </div>
        </article>
      </main>
    </>
  );
}

function ResetSheet({ close, confirm }: { close: () => void; confirm: () => void }) {
  return (
    <div className="sheet-backdrop" role="presentation" onMouseDown={close}>
      <section
        className="bottom-sheet compact"
        role="dialog"
        aria-modal="true"
        aria-labelledby="reset-title"
        onMouseDown={(event) => event.stopPropagation()}
      >
        <div className="sheet-handle" />
        <h2 id="reset-title">Reset this demo?</h2>
        <p>
          This restores all seven cases, checks, decisions and audit events to their starting state.
        </p>
        <button className="danger-button" onClick={confirm}>
          Reset demo
        </button>
        <button className="secondary-button full" autoFocus onClick={close}>
          Cancel
        </button>
      </section>
    </div>
  );
}

function AuditLog({
  events,
  openCase,
  reset,
}: {
  events: AuditEvent[];
  openCase: (id: string) => void;
  reset: () => void;
}) {
  const [showReset, setShowReset] = useState(false);
  const [restoreResetFocus, setRestoreResetFocus] = useState(false);
  const closeReset = () => {
    setShowReset(false);
    setRestoreResetFocus(true);
  };
  return (
    <>
      <PageHeader title="Audit log" eyebrow="WIRRA CREEK HEALTH SERVICE" />
      <main className="page-content audit-content">
        <div className="audit-intro">
          <Icon name="shield" />
          <span>
            <b>Credentialling activity</b>
            <small>Actions recorded in this synthetic workspace</small>
          </span>
        </div>
        <div className="audit-list">
          {events.map((event) => (
            <button key={event.id} onClick={() => openCase(event.caseId)}>
              <i />
              <span>
                <small>{event.at}</small>
                <b>{event.title}</b>
                <p>
                  {event.doctor} · {event.detail}
                </p>
                <em>{event.actor}</em>
              </span>
              <Icon name="chevron" size={17} />
            </button>
          ))}
        </div>
        <footer className="audit-footer">
          <p>Demo controls</p>
          <button
            key={restoreResetFocus ? "reset-restored" : "reset-default"}
            autoFocus={restoreResetFocus}
            className="reset-demo"
            onClick={() => {
              setRestoreResetFocus(false);
              setShowReset(true);
            }}
          >
            <Icon name="reset" size={17} />
            Reset demo
          </button>
        </footer>
      </main>
      {showReset && (
        <ResetSheet
          close={closeReset}
          confirm={() => {
            reset();
            setShowReset(false);
          }}
        />
      )}
    </>
  );
}

export default function HospitalApp({
  initialCases,
  hospitalName,
  hospitalId,
}: {
  initialCases?: unknown[];
  hospitalName?: string;
  hospitalId?: string;
} = {}) {
  const mappedCases = useMemo(() => {
    if (!initialCases?.length) return null;
    return initialCases.map((raw: unknown) => {
      const c = raw as Record<string, unknown>;
      return {
      id: String(c.id ?? ""),
      doctorId: String((c as Record<string, unknown>).doctorId ?? ""),
      initials: String(c.initials ?? ""),
      name: String(c.name ?? ""),
      role: String(c.role ?? ""),
      startDate: String(c.startDate ?? ""),
      startOrder: Number(c.startOrder ?? 0),
      facility: hospitalName ?? String(c.facility ?? ""),
      agency: c.agency ? String(c.agency) : undefined,
      status: (c.status as CaseStatus) ?? "Ready for review",
      nextAction: String(c.nextAction ?? ""),
      evidence: Array.isArray(c.evidence) ? c.evidence as Evidence[] : [],
      scope: Array.isArray(c.scope) ? c.scope as string[] : [],
      decision: (c.decision as Record<string, ScopeChoice>) ?? {},
      allCredentials: Array.isArray((c as Record<string, unknown>).allCredentials) ? (c as Record<string, unknown>).allCredentials as { credential_type: string; title: string; status: string; source: string | null; valid_until: string | null; has_pdf: boolean }[] : undefined,
    };
    });
  }, [initialCases, hospitalName]);

  const [cases, setCases] = useState<CaseRecord[]>(mappedCases ?? seedCases);
  const [events, setEvents] = useState<AuditEvent[]>(SEED_AUDIT);
  const [screen, setScreen] = useState<Screen>("queue");
  const [selectedId, setSelectedId] = useState(() => mappedCases?.[0]?.id ?? "amelia");
  const [evidenceId, setEvidenceId] = useState<EvidenceId>("insurance");
  const [filter, setFilter] = useState<CaseStatus>("Ready for review");
  const [query, setQuery] = useState("");
  const [queueScroll, setQueueScroll] = useState(0);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchFilter, setSearchFilter] = useState<SearchFilter>("All");
  const [searchContext, setSearchContext] = useState<SearchContext>("credentialling");
  const [searchScroll, setSearchScroll] = useState(0);
  const [selectedPatientId, setSelectedPatientId] = useState("evelyn");
  const [selectedPatientItem, setSelectedPatientItem] = useState("visit-today");
  const [selectedDocumentId, setSelectedDocumentId] = useState("transfer-current");
  const [detailOrigin, setDetailOrigin] = useState<"queue" | "search" | "audit">("queue");
  const [draftDecision, setDraftDecision] = useState<Record<string, ScopeChoice>>({});
  const evidenceOrigin = useRef<HTMLElement | null>(null);

  const record = cases.find((item) => item.id === selectedId) ?? cases[0];
  const evidence = record.evidence.find((item) => item.id === evidenceId) ?? record.evidence[0];
  const patient = PATIENTS.find((item) => item.id === selectedPatientId) ?? PATIENTS[0];
  const hospitalDocument =
    HOSPITAL_DOCUMENTS.find((item) => item.id === selectedDocumentId) ?? HOSPITAL_DOCUMENTS[0];
  const now = "5 Dec 2026 · 10:24 am";
  const addAudit = (title: string, detail: string, selected: CaseRecord) => {
    setEvents((old) => [
      {
        id: Date.now(),
        title,
        detail,
        actor: REVIEWER.name,
        at: now,
        caseId: selected.id,
        doctor: selected.name,
      },
      ...old,
    ]);
  };
  const openCase = (id: string, origin: "queue" | "search" | "audit" = "queue") => {
    setSelectedId(id);
    setDetailOrigin(origin);
    setScreen("file");
  };
  const goQueue = () => {
    setDetailOrigin("queue");
    setScreen("queue");
  };
  const goSearch = () => {
    setDetailOrigin("search");
    setScreen("search");
  };
  const goAudit = () => {
    setDetailOrigin("audit");
    setScreen("audit");
  };
  const reset = () => {
    setCases(seedCases());
    setEvents(SEED_AUDIT);
    setSelectedId("amelia");
    setEvidenceId("insurance");
    setFilter("Ready for review");
    setQuery("");
    setQueueScroll(0);
    setSearchQuery("");
    setSearchFilter("All");
    setSearchContext("credentialling");
    setSearchScroll(0);
    setDetailOrigin("audit");
    setScreen("audit");
  };

  let content: React.ReactNode;
  if (screen === "queue") {
    content = (
      <QueueScreen
        cases={cases}
        filter={filter}
        setFilter={setFilter}
        query={query}
        setQuery={setQuery}
        openCase={(id) => openCase(id, "queue")}
        scrollTop={queueScroll}
        setScrollTop={setQueueScroll}
      />
    );
  } else if (screen === "search") {
    content = (
      <SearchScreen
        cases={cases}
        context={searchContext}
        setContext={setSearchContext}
        query={searchQuery}
        setQuery={setSearchQuery}
        filter={searchFilter}
        setFilter={setSearchFilter}
        scrollTop={searchScroll}
        setScrollTop={setSearchScroll}
        openDoctor={(id) => openCase(id, "search")}
        openPatient={(id) => {
          if (searchContext !== "clinical") return;
          setSelectedPatientId(id);
          setDetailOrigin("search");
          setScreen("patient");
        }}
        openDocument={(id) => {
          setSelectedDocumentId(id);
          setDetailOrigin("search");
          setScreen("document");
        }}
      />
    );
  } else if (screen === "audit") {
    content = <AuditLog events={events} openCase={(id) => openCase(id, "audit")} reset={reset} />;
  } else if (screen === "file") {
    content = (
      <CredentialFile
        record={record}
        back={() => setScreen(detailOrigin)}
        openBrief={(id, origin) => {
          setEvidenceId(id);
          evidenceOrigin.current = origin;
          setScreen("brief");
        }}
        openLocal={() => {
          if (record.status === "Ready for review")
            setCases((old) =>
              old.map((item) =>
                item.id === record.id
                  ? { ...item, status: "In local review", nextAction: "Complete scope decision" }
                  : item,
              ),
            );
          setScreen("local");
        }}
      />
    );
  } else if (screen === "brief") {
    content = (
      <EvidenceBrief
        evidence={evidence}
        back={() => {
          setScreen("file");
          requestAnimationFrame(() => evidenceOrigin.current?.focus());
        }}
        viewSource={() => setScreen("source")}
        recordCheck={() => {
          setCases((old) =>
            old.map((item) =>
              item.id === record.id
                ? {
                    ...item,
                    nextAction: "Review local scope",
                    evidence: item.evidence.map((entry) =>
                      entry.id === evidence.id
                        ? {
                            ...entry,
                            checkState: "Reviewer checked" as const,
                            checkedBy: REVIEWER.name,
                            checkedAt: now,
                            method: "Compared with simulated insurer record",
                            nextAction: "No further evidence action required",
                          }
                        : entry,
                    ),
                  }
                : item,
            ),
          );
          addAudit(
            "Simulated check recorded",
            `${evidence.title}: reviewer checked · simulated source match.`,
            record,
          );
          setScreen("file");
        }}
      />
    );
  } else if (screen === "source") {
    content = (
      <SourceDocument record={record} evidence={evidence} back={() => setScreen("brief")} />
    );
  } else if (screen === "local") {
    content = (
      <LocalReview
        record={record}
        back={() => setScreen("file")}
        preview={(decision) => {
          setDraftDecision(decision);
          setScreen("decision");
        }}
        request={(document, reason) => {
          const documentTitle =
            record.evidence.find((item) => item.id === document)?.title ?? "Evidence";
          setCases((old) =>
            old.map((item) =>
              item.id === record.id
                ? {
                    ...item,
                    status: "Awaiting doctor" as const,
                    nextAction: `Wait for ${documentTitle.toLowerCase()}`,
                    request: { document, reason, by: REVIEWER.name, at: now },
                    evidence: item.evidence.map((entry) =>
                      entry.id === document
                        ? {
                            ...entry,
                            checkState: "Awaiting applicant" as const,
                            nextAction: "Wait for updated evidence",
                          }
                        : entry,
                    ),
                  }
                : item,
            ),
          );
          addAudit("Information requested", `${documentTitle}: ${reason}`, record);
          setScreen("file");
        }}
      />
    );
  } else if (screen === "decision") {
    content = (
      <DecisionReview
        record={record}
        choices={draftDecision}
        back={() => setScreen("local")}
        confirm={() => {
          const deferred = record.scope.filter((item) => draftDecision[item] === "Defer");
          const status: CaseStatus = deferred.length ? "In local review" : "Decisions recorded";
          const approvedCount = record.scope.filter(
            (item) => draftDecision[item] === "Approve",
          ).length;
          setCases((old) =>
            old.map((item) =>
              item.id === record.id
                ? {
                    ...item,
                    decision: draftDecision,
                    status,
                    nextAction: deferred.length
                      ? `${deferred.length} scope item${deferred.length === 1 ? "" : "s"} deferred`
                      : "Decision complete",
                  }
                : item,
            ),
          );
          addAudit(
            "Decision recorded",
            `${approvedCount} approved · ${deferred.length} deferred.`,
            record,
          );
          setScreen("file");
        }}
      />
    );
  } else if (screen === "patient") {
    content =
      searchContext === "clinical" ? (
        <PatientHistory
          record={patient}
          back={() => setScreen("search")}
          openItem={(id) => {
            setSelectedPatientItem(id);
            setScreen("patientItem");
          }}
        />
      ) : (
        <>
          <PageHeader title="Access restricted" back={() => setScreen("search")} />
          <main className="page-content">
            <section className="search-empty">
              <Icon name="lock" size={30} />
              <h2>Patient record unavailable</h2>
              <p>Switch to the authorised clinical demo context from Search.</p>
            </section>
          </main>
        </>
      );
  } else if (screen === "patientItem") {
    content =
      searchContext === "clinical" ? (
        <PatientTimelineItem
          record={patient}
          itemId={selectedPatientItem}
          back={() => setScreen("patient")}
        />
      ) : (
        <>
          <PageHeader title="Access restricted" back={() => setScreen("search")} />
          <main className="page-content">
            <section className="search-empty">
              <Icon name="lock" size={30} />
              <h2>Patient record unavailable</h2>
              <p>Clinical context is required.</p>
            </section>
          </main>
        </>
      );
  } else if (screen === "document") {
    content = (
      <HospitalDocumentDetail
        document={hospitalDocument}
        back={() => setScreen("search")}
        viewSource={() => setScreen("documentSource")}
        openCurrent={(id) => setSelectedDocumentId(id)}
      />
    );
  } else {
    content = (
      <HospitalDocumentSource document={hospitalDocument} back={() => setScreen("document")} />
    );
  }

  const activeTab: "queue" | "search" | "audit" =
    screen === "audit" || detailOrigin === "audit"
      ? "audit"
      : screen === "search" ||
          screen === "patient" ||
          screen === "patientItem" ||
          screen === "document" ||
          screen === "documentSource" ||
          detailOrigin === "search"
        ? "search"
        : "queue";

  return (
    <div className="prototype-shell">
      <div className="phone-frame">
        <SystemStatusBar />
        <WorkspaceHeader />
        {content}
        <AppNav activeTab={activeTab} goQueue={goQueue} goSearch={goSearch} goAudit={goAudit} />
      </div>
      <p className="prototype-note">Hospital prototype · fictional records · simulated checks</p>
    </div>
  );
}
