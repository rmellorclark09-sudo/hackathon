import { useEffect, useMemo, useState, useCallback } from 'react'

type Phase = 'new' | 'shared' | 'hospital' | 'updated'
type Tab = 'today' | 'patients' | 'credentials'
type PatientSection = 'overview' | 'tasks' | 'handover'
type Task = { id: string; description: string; dueDate?: string; dueTime?: string; completed: boolean; completedAt?: string }
type Handover = { situation: string; pending: string; next: string; status: 'empty' | 'draft' | 'ready'; savedAt?: string }
type Patient = { id: string; name: string; initials: string; location: string; reason: string; lastUpdate: string; tasks: Task[]; handover: Handover }

interface CredentialItem {
  id: string; title: string; type: string; value: string; source: string
  checked: string; evidence: string; tone: 'good' | 'attention' | 'pending' | 'info'
  status: string; validUntil: string | null; contentHash: string | null
  proofType: string | null; hasDocument: boolean; simulated: boolean
}
interface DoctorInfo { id: string; name: string; initials: string; specialty: string; registrationNumber: string }
interface AppInfo { id: string; hospitalId: string; status: string; scope: string; notes: string; appliedDate: string; credentialMatch: string }

type Screen =
  | { name: 'tab'; tab: Tab }
  | { name: 'patient'; id: string; section: PatientSection; from: 'today' | 'patients' }
  | { name: 'request' }
  | { name: 'evidence'; id: string; from: 'request' | 'application' | 'profile' }
  | { name: 'share-review' }
  | { name: 'receipt' }
  | { name: 'application'; appIndex?: number }
  | { name: 'update-insurance'; step: 'details' | 'confirm' | 'sent' }
  | { name: 'document-viewer'; credentialId: string }
  | { name: 'upload'; credentialId: string }

export interface PartnerAppProps {
  doctorId?: string
}

const fallbackCredentials: CredentialItem[] = [
  { id: 'registration', title: 'Medical registration', type: 'Simulated check', value: 'MED0002417854 · General registration', source: 'AHPRA public register — simulated check', checked: 'Checked 2 December 2026', evidence: 'Synthetic register extract showing Amelia Hartley as currently registered without conditions.', tone: 'good', status: 'verified', validUntil: '2027-09-30', contentHash: null, proofType: null, hasDocument: false, simulated: true },
  { id: 'qualification', title: 'Primary medical qualification', type: 'Awaiting verification', value: 'MBBS · University of Melbourne · 2014', source: 'Sample issuer evidence — University of Melbourne', checked: 'Submitted 28 November 2026', evidence: 'Synthetic graduation statement issued for this prototype. It is not a real university record.', tone: 'pending', status: 'not_submitted', validUntil: null, contentHash: null, proofType: null, hasDocument: false, simulated: true },
  { id: 'insurance', title: 'Professional indemnity insurance', type: 'Provided by you', value: 'MDA National · Policy PI-846209', source: 'Synthetic certificate uploaded by Amelia', checked: 'Cover ends 30 November 2026', evidence: 'Sample certificate of currency with cover from 1 December 2025 to 30 November 2026.', tone: 'info', status: 'verified', validUntil: '2026-11-30', contentHash: null, proofType: null, hasDocument: false, simulated: true },
]
const fallbackDoctor: DoctorInfo = { id: 'demo', name: 'Dr Amelia Hartley', initials: 'AH', specialty: 'General practice', registrationNumber: 'MED0002417854' }

const STORAGE_KEY = 'credos-partner-workspace-v2'

const seedPatients: Patient[] = [
  { id: 'evelyn', name: 'Evelyn Brooks', initials: 'EB', location: 'ED Bay 2', reason: 'Shortness of breath under review while waiting for a chest imaging report.', lastUpdate: '13:18', tasks: [{ id: 'ev-report', description: 'Check whether the report has arrived', dueDate: '2026-12-03', dueTime: '14:00', completed: false }], handover: { situation: '', pending: '', next: '', status: 'empty' } },
  { id: 'noah', name: 'Noah Singh', initials: 'NS', location: 'Ward 1, Bed 4', reason: 'Observation after treatment for a skin infection; stable this afternoon.', lastUpdate: '12:45', tasks: [], handover: { situation: 'Stable following IV antibiotics.', pending: 'Evening observations.', next: 'Prepare the evening team\'s handover note.', status: 'draft', savedAt: '12:52' } },
  { id: 'ruby', name: 'Ruby Chen', initials: 'RC', location: 'ED Bay 3', reason: 'Awaiting confirmation of an outpatient follow-up appointment.', lastUpdate: '13:05', tasks: [{ id: 'ru-call', description: 'Call back about the appointment time', dueDate: '2026-12-03', dueTime: '14:30', completed: false }], handover: { situation: '', pending: '', next: '', status: 'empty' } },
  { id: 'leo', name: 'Leo Martin', initials: 'LM', location: 'Ward 1, Bed 2', reason: 'Recovering after dehydration; discharge planning is in progress.', lastUpdate: '12:30', tasks: [], handover: { situation: 'Improving with oral fluids.', pending: 'Confirm family contact details.', next: 'Confirm the contact details for handover.', status: 'draft', savedAt: '12:36' } },
  { id: 'isla', name: 'Isla Reed', initials: 'IR', location: 'ED Bay 1', reason: 'Minor wound reviewed and ready for discharge when transport arrives.', lastUpdate: '13:22', tasks: [], handover: { situation: 'Wound cleaned and dressed.', pending: 'Transport only.', next: 'No clinical follow-up required.', status: 'ready', savedAt: '13:25' } },
]

function Icon({ name, size = 20 }: { name: string; size?: number }) {
  const paths: Record<string, React.ReactNode> = {
    today: <><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M8 3v4m8-4v4M3 10h18M8 14h3M8 17h6" /></>,
    patients: <><circle cx="9" cy="8" r="4" /><path d="M2 21c.5-5 2.8-7 7-7s6.5 2 7 7M16 7c3 .2 4.5 1.6 4.5 4S19 14.8 16 15" /></>,
    file: <><path d="M6 2h8l4 4v16H6z" /><path d="M14 2v5h5M9 12h6M9 16h6" /></>,
    briefcase: <><path d="M4 7h16v13H4zM9 7V4h6v3M4 12h16" /></>,
    check: <path d="m5 12 4 4L19 6" />, chevron: <path d="m9 18 6-6-6-6" />, back: <path d="m15 18-6-6 6-6" />,
    shield: <><path d="M12 3 5 6v5c0 4.8 2.9 8 7 10 4.1-2 7-5.2 7-10V6z" /><path d="m9 12 2 2 4-4" /></>,
    upload: <><path d="M12 16V4m0 0L7 9m5-5 5 5" /><path d="M5 15v5h14v-5" /></>,
    clock: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>, alert: <><path d="M12 3 2.5 20h19z" /><path d="M12 9v4m0 3h.01" /></>,
    close: <><path d="m6 6 12 12M18 6 6 18" /></>, plus: <><path d="M12 5v14M5 12h14" /></>, search: <><circle cx="10" cy="10" r="7" /><path d="m15 15 6 6" /></>,
    edit: <><path d="m4 20 4-.8L19 8.2 15.8 5 4.8 16zM14 6.8l3.2 3.2" /></>, note: <><path d="M5 3h14v18H5zM8 8h8M8 12h8M8 16h5" /></>,
    download: <><path d="M12 4v12m0 0 5-5m-5 5-5-5" /><path d="M5 17v3h14v-3" /></>,
    doc: <><path d="M6 2h8l4 4v16H6z" /><path d="M14 2v5h5" /></>,
  }
  return <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">{paths[name]}</svg>
}

function Brand() { return <div className="brand" role="img" aria-label="Credos Partner"><img src="/credos-logo.png" alt="" /><span>Partner</span></div> }
function Status({ tone, children }: { tone: 'good' | 'attention' | 'pending' | 'info'; children: React.ReactNode }) { return <span className={`status ${tone}`}><span className="status-dot" />{children}</span> }
function TopBar({ title, onBack, initials }: { title?: string; onBack?: () => void; initials?: string }) {
  return <header className="topbar">{onBack ? <button className="icon-button" onClick={onBack} aria-label="Go back"><Icon name="back" /></button> : <Brand />}{title && <div className="top-title">{title}</div>}{onBack ? <div className="top-spacer" /> : <div className="mini-avatar" aria-label="Signed in">{initials || '??'}</div>}</header>
}
function Page({ children, title, onBack, footer, initials }: { children: React.ReactNode; title?: string; onBack?: () => void; footer?: React.ReactNode; initials?: string }) { return <><TopBar title={title} onBack={onBack} initials={initials} /><main className={`content ${footer ? 'has-footer' : ''}`}>{children}</main>{footer && <div className="sticky-action">{footer}</div>}</> }
function BottomNav({ tab, go }: { tab: Tab; go: (tab: Tab) => void }) {
  const items: { id: Tab; label: string; icon: string }[] = [{ id: 'today', label: 'Today', icon: 'today' }, { id: 'patients', label: 'Patients', icon: 'patients' }, { id: 'credentials', label: 'Credentials', icon: 'file' }]
  return <nav className="bottom-nav" aria-label="Primary navigation">{items.map(item => <button key={item.id} className={tab === item.id ? 'active' : ''} onClick={() => go(item.id)}><Icon name={item.icon} /><span>{item.label}</span></button>)}</nav>
}
function formatTime(time?: string) { if (!time) return ''; const [h, m] = time.split(':').map(Number); return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h >= 12 ? 'pm' : 'am'}` }
function nextAction(patient: Patient) {
  const task = patient.tasks.find(t => !t.completed)
  if (task) return `${task.description}${task.dueTime ? ` · ${formatTime(task.dueTime)}` : ''}`
  if (patient.handover.status === 'draft') return patient.handover.next || 'Handover draft needs review'
  if (patient.handover.status === 'ready') return 'Handover note saved'
  return 'No open tasks'
}

function Today({ patients, phase, openPatient, updateInsurance, doctorName }: { patients: Patient[]; phase: Phase; openPatient: (id: string, section: PatientSection) => void; updateInsurance: () => void; doctorName: string }) {
  const openTasks = patients.flatMap(p => p.tasks.filter(t => !t.completed).map(task => ({ patient: p, task }))).sort((a, b) => (a.task.dueTime || '99:99').localeCompare(b.task.dueTime || '99:99'))
  const handovers = patients.filter(p => p.handover.status === 'draft')
  return <div className="tab-page">
    <div className="eyebrow">Thursday, 3 December</div><h1>Today</h1>
    <section className="shift-card"><div><span>ON SHIFT</span><h2>Wirra Creek Health Service</h2><p>08:00–18:00 · {doctorName}</p></div><div className="shift-live"><i />In progress</div></section>
    <div className="summary-grid"><div><b>{patients.length}</b><span>Assigned<br />patients</span></div><div><b>{openTasks.length}</b><span>Open<br />follow-ups</span></div><div><b>{handovers.length}</b><span>Outstanding<br />handovers</span></div></div>
    <DashboardSection label="Due today" title="Next up" count={openTasks.length}>
      {openTasks.length ? <div className="card shift-list">{openTasks.map(({ patient, task }) => <button key={task.id} className="shift-row" onClick={() => openPatient(patient.id, 'tasks')}><div className="time-badge">{formatTime(task.dueTime)}</div><div className="grow"><h3>{patient.name}</h3><span>{patient.location}</span><p>{task.description}</p></div><Icon name="chevron" size={18} /></button>)}</div> : <div className="quiet-state"><Icon name="check" /><span>All follow-ups are complete.</span></div>}
    </DashboardSection>
    <DashboardSection label="For the evening team" title="Handover" count={handovers.length}>
      {handovers.length ? <div className="card shift-list">{handovers.map(patient => <button key={patient.id} className="shift-row" onClick={() => openPatient(patient.id, 'handover')}><div className="patient-avatar">{patient.initials}</div><div className="grow"><h3>{patient.name}</h3><span>{patient.location}</span><Status tone="attention">Draft needs review</Status></div><Icon name="chevron" size={18} /></button>)}</div> : <div className="quiet-state"><Icon name="check" /><span>No handovers need attention.</span></div>}
    </DashboardSection>
    {phase === 'hospital' && <DashboardSection label="Placement paperwork" title="Credential actions" count={1}><button className="card credential-action" onClick={updateInsurance}><div className="card-icon amber-bg"><Icon name="alert" /></div><div className="grow"><Status tone="attention">Update requested</Status><h3>Wirra Creek Health Service requested updated insurance</h3><p>For the Emergency Department locum placement</p></div><Icon name="chevron" /></button></DashboardSection>}
  </div>
}
function DashboardSection({ label, title, count, children }: { label: string; title: string; count: number; children: React.ReactNode }) { return <section className="dashboard-section"><div className="section-heading"><div><span className="kicker">{label}</span><h2>{title}</h2></div><b>{count}</b></div>{children}</section> }

function Patients({ patients, search, setSearch, filter, setFilter, openPatient }: { patients: Patient[]; search: string; setSearch: (v: string) => void; filter: string; setFilter: (v: string) => void; openPatient: (id: string) => void }) {
  const filtered = patients.filter(p => {
    const matches = `${p.name} ${p.location}`.toLowerCase().includes(search.toLowerCase())
    const type = filter === 'all' || (filter === 'followup' && p.tasks.some(t => !t.completed)) || (filter === 'handover' && p.handover.status === 'draft')
    return matches && type
  })
  return <div className="tab-page"><div className="eyebrow">Wirra Creek Health Service</div><h1>Patients</h1>
    <label className="search-box"><Icon name="search" /><span className="sr-only">Search patients</span><input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search name or location" /><button aria-label="Clear search" onClick={() => setSearch('')} className={search ? '' : 'hidden'}><Icon name="close" size={17} /></button></label>
    <div className="filter-row" role="group" aria-label="Patient filters">{[['all', 'All assigned'], ['followup', 'Follow-up due'], ['handover', 'Handover pending']].map(([id, label]) => <button key={id} className={filter === id ? 'active' : ''} onClick={() => setFilter(id)}>{label}</button>)}</div>
    {filtered.length ? <div className="card patient-list">{filtered.map(p => <button className="patient-row" key={p.id} onClick={() => openPatient(p.id)}><div className="patient-avatar">{p.initials}</div><div className="grow"><div className="patient-name"><h2>{p.name}</h2>{p.handover.status !== 'empty' && <Status tone={p.handover.status === 'ready' ? 'good' : 'attention'}>{p.handover.status === 'ready' ? 'Handover ready' : 'Handover draft'}</Status>}</div><span>{p.location}</span><p>{nextAction(p)}</p></div><Icon name="chevron" size={18} /></button>)}</div> :
      <div className="empty-state compact-empty"><div className="large-icon"><Icon name="search" /></div><h2>No assigned patients found</h2><p>Try a different name, location or filter.</p><button className="secondary full" onClick={() => { setSearch(''); setFilter('all') }}>Clear search and filter</button></div>}
  </div>
}

function PatientRecord({ patient, section, setSection, update, back }: { patient: Patient; section: PatientSection; setSection: (v: PatientSection) => void; update: (patient: Patient) => void; back: () => void }) {
  const [showForm, setShowForm] = useState(false)
  const [editing, setEditing] = useState<string | null>(null)
  const [description, setDescription] = useState('')
  const [dueDate, setDueDate] = useState('')
  const [dueTime, setDueTime] = useState('')
  const [note, setNote] = useState(patient.handover)
  const openTasks = patient.tasks.filter(t => !t.completed)
  const saveTask = () => {
    if (!description.trim()) return
    const tasks = editing ? patient.tasks.map(t => t.id === editing ? { ...t, description: description.trim(), dueDate: dueDate || undefined, dueTime: dueTime || undefined } : t) : [...patient.tasks, { id: `task-${Date.now()}`, description: description.trim(), dueDate: dueDate || undefined, dueTime: dueTime || undefined, completed: false }]
    update({ ...patient, tasks }); setShowForm(false); setEditing(null); setDescription(''); setDueDate(''); setDueTime('')
  }
  const editTask = (task: Task) => { setEditing(task.id); setDescription(task.description); setDueDate(task.dueDate || ''); setDueTime(task.dueTime || ''); setShowForm(true) }
  const toggleTask = (id: string) => update({ ...patient, tasks: patient.tasks.map(t => t.id === id ? { ...t, completed: !t.completed, completedAt: !t.completed ? '3 December, 2:08 pm' : undefined } : t) })
  const saveNote = (status: 'draft' | 'ready') => { const saved = { ...note, status, savedAt: '14:10' } as Handover; setNote(saved); update({ ...patient, handover: saved }) }
  return <Page title="Patient record" onBack={back}>
    <div className="patient-header"><div className="patient-avatar large">{patient.initials}</div><div><h1>{patient.name}</h1><p>{patient.location}</p></div></div>
    <div className="record-tabs" role="tablist">{(['overview', 'tasks', 'handover'] as PatientSection[]).map(id => <button role="tab" aria-selected={section === id} className={section === id ? 'active' : ''} onClick={() => setSection(id)} key={id}>{id[0].toUpperCase() + id.slice(1)}</button>)}</div>
    {section === 'overview' && <div className="record-section"><InfoBlock label="Reason for visit"><p>{patient.reason}</p></InfoBlock><InfoBlock label="Last update"><p>Today at {formatTime(patient.lastUpdate)}</p></InfoBlock><InfoBlock label="Next outstanding task">{openTasks[0] ? <><h3>{openTasks[0].description}</h3><Status tone="attention">Due {formatTime(openTasks[0].dueTime)}</Status></> : patient.handover.status === 'draft' ? <><h3>Review handover note</h3><Status tone="attention">Draft</Status></> : <div className="inline-done"><Icon name="check" />No outstanding tasks</div>}</InfoBlock></div>}
    {section === 'tasks' && <div className="record-section"><div className="record-section-head"><div><span className="kicker">Patient follow-ups</span><h2>Tasks</h2></div><button className="small-action" onClick={() => { setShowForm(true); setEditing(null); setDescription(''); setDueDate(''); setDueTime('') }}><Icon name="plus" size={17} />Add task</button></div>
      {showForm && <div className="card task-form"><label>Description<input autoFocus value={description} onChange={e => setDescription(e.target.value)} placeholder="What needs doing?" /></label><div className="form-grid"><label>Due date <input type="date" value={dueDate} onChange={e => setDueDate(e.target.value)} /></label><label>Due time <input type="time" value={dueTime} onChange={e => setDueTime(e.target.value)} /></label></div><div className="form-actions"><button className="secondary" onClick={() => setShowForm(false)}>Cancel</button><button className="primary" disabled={!description.trim()} onClick={saveTask}>Save task</button></div></div>}
      <h3 className="subheading">Open · {openTasks.length}</h3>{openTasks.length ? <div className="card task-list">{openTasks.map(task => <div className="task-row" key={task.id}><button className="task-check" aria-label={`Mark ${task.description} complete`} onClick={() => toggleTask(task.id)} /><div className="grow"><h3>{task.description}</h3>{task.dueTime && <span>Due {formatTime(task.dueTime)}</span>}</div><button className="icon-button small" aria-label={`Edit ${task.description}`} onClick={() => editTask(task)}><Icon name="edit" size={17} /></button></div>)}</div> : <div className="quiet-state"><Icon name="check" /><span>No open tasks for {patient.name.split(' ')[0]}.</span></div>}
      {patient.tasks.some(t => t.completed) && <><h3 className="subheading">Completed</h3><div className="card task-list">{patient.tasks.filter(t => t.completed).map(task => <div className="task-row completed" key={task.id}><button className="task-check done" aria-label={`Reopen ${task.description}`} onClick={() => toggleTask(task.id)}><Icon name="check" size={15} /></button><div className="grow"><h3>{task.description}</h3><span>Completed {task.completedAt}</span><button className="inline-link" onClick={() => toggleTask(task.id)}>Reopen</button></div></div>)}</div></>}
    </div>}
    {section === 'handover' && <div className="record-section"><div className="record-section-head"><div><span className="kicker">Evening team</span><h2>Handover note</h2></div><Status tone={patient.handover.status === 'ready' ? 'good' : patient.handover.status === 'draft' ? 'attention' : 'pending'}>{patient.handover.status === 'ready' ? 'Ready' : patient.handover.status === 'draft' ? 'Draft' : 'Not started'}</Status></div>
      {patient.handover.savedAt && <p className="saved-time">Last saved today at {formatTime(patient.handover.savedAt)}</p>}
      <div className="handover-form"><label>Situation<textarea value={note.situation} onChange={e => setNote({ ...note, situation: e.target.value })} placeholder="What is happening now?" /></label><label>What's pending<textarea value={note.pending} onChange={e => setNote({ ...note, pending: e.target.value })} placeholder="Results, reviews or actions still pending" /></label><label>Next action<textarea value={note.next} onChange={e => setNote({ ...note, next: e.target.value })} placeholder="What should the next clinician do?" /></label></div>
      <div className="stack-actions"><button className="primary" disabled={!note.situation.trim()} onClick={() => saveNote('draft')}>Save draft</button><button className="secondary" disabled={!note.situation.trim()} onClick={() => saveNote('ready')}>{patient.handover.status === 'ready' ? 'Save changes as ready' : 'Mark ready for handover'}</button>{patient.handover.status === 'ready' && <button className="text-only" onClick={() => saveNote('draft')}>Reopen as draft</button>}</div>
    </div>}
  </Page>
}
function InfoBlock({ label, children }: { label: string; children: React.ReactNode }) { return <section className="card info-block"><span>{label}</span>{children}</section> }

function CredentialsTab({ phase, credentials, openEvidence, openDocument, openUpload, openApplication, updateInsurance, reset, doctorName, credSearch, setCredSearch, applications }: {
  phase: Phase; credentials: CredentialItem[]; openEvidence: (id: string) => void; openDocument: (id: string) => void; openUpload: (id: string) => void
  openApplication: (index?: number) => void; updateInsurance: () => void; reset: () => void; doctorName: string
  credSearch: string; setCredSearch: (v: string) => void; applications: AppInfo[]
}) {
  const filtered = credentials.filter(c =>
    !credSearch || `${c.title} ${c.value} ${c.source} ${c.type}`.toLowerCase().includes(credSearch.toLowerCase())
  )
  const verifiedCount = credentials.filter(c => c.tone === 'good').length
  const profileTone = verifiedCount === credentials.length ? 'good' as const : verifiedCount > 0 ? 'pending' as const : 'attention' as const
  const profileLabel = verifiedCount === credentials.length ? 'Complete' : `${verifiedCount}/${credentials.length} verified`

  return <div className="tab-page"><div className="eyebrow">{doctorName}</div><h1>Credentials</h1>
    <section className="credential-section">
      <div className="section-heading"><div><span className="kicker">Reusable evidence</span><h2>Credential profile</h2></div><Status tone={profileTone}>{profileLabel}</Status></div>
      <label className="search-box" style={{ marginBottom: 12 }}><Icon name="search" /><span className="sr-only">Search credentials</span><input value={credSearch} onChange={e => setCredSearch(e.target.value)} placeholder="Search credentials" /><button aria-label="Clear search" onClick={() => setCredSearch('')} className={credSearch ? '' : 'hidden'}><Icon name="close" size={17} /></button></label>
      <div className="card credential-list">{filtered.map(cred => <button className="credential-row credential-button" key={cred.id} onClick={() => openEvidence(cred.id)}>
        <div className="card-icon soft"><Icon name={cred.id === 'professional_indemnity' ? 'shield' : 'file'} /></div>
        <div className="grow">
          <h3>{cred.title}</h3>
          <p>{cred.value}</p>
          <Status tone={cred.tone}>{cred.type}</Status>
          <div className="credential-actions-row">
            {cred.hasDocument && <button className="inline-link" onClick={e => { e.stopPropagation(); openDocument(cred.id) }}>View document</button>}
            <button className="inline-link" onClick={e => { e.stopPropagation(); openUpload(cred.id) }}>Upload new</button>
          </div>
        </div>
        <Icon name="chevron" size={18} />
      </button>)}</div>
      {credSearch && filtered.length === 0 && <div className="quiet-state"><Icon name="search" /><span>No credentials match &ldquo;{credSearch}&rdquo;.</span></div>}
    </section>
    <section className="credential-section"><div className="section-heading"><div><span className="kicker">Placement paperwork</span><h2>Applications</h2></div></div>
      {applications.length > 0 ? applications.map((app, i) => (
        <button key={app.id} className="card application-card" onClick={() => openApplication(i)} style={{ marginBottom: 8 }}>
          <div className="application-top">
            <Status tone={app.status === 'ready_for_review' ? 'good' : app.status === 'action_required' ? 'attention' : app.status === 'blocked' ? 'attention' : 'info'}>
              {app.status.replace(/_/g, ' ')}
            </Status><Icon name="chevron" />
          </div>
          <h2>{app.scope}</h2>
          <p>{app.hospitalId}</p>
          <dl className="details-list"><div><dt>Applied</dt><dd>{app.appliedDate}</dd></div><div><dt>Match</dt><dd>{app.credentialMatch.replace(/_/g, ' ')}</dd></div></dl>
        </button>
      )) : <button className="card application-card" onClick={() => openApplication()}>
        <div className="application-top"><Status tone={phase === 'hospital' ? 'attention' : phase === 'updated' ? 'pending' : 'info'}>{phase === 'new' ? 'Agency request' : phase === 'shared' ? 'Evidence shared' : phase === 'hospital' ? 'Action needed' : 'Awaiting recheck'}</Status><Icon name="chevron" /></div>
        <h2>Emergency Department locum</h2><p>Wirra Creek Health Service</p>
        <dl className="details-list"><div><dt>Agency</dt><dd>Regional Medical Staffing</dd></div><div><dt>Proposed start</dt><dd>14 December 2026</dd></div></dl>
      </button>}
    </section>
    {phase === 'hospital' && <section className="credential-section"><div className="section-heading"><div><span className="kicker">Specific updates</span><h2>Requests</h2></div></div><button className="card credential-action" onClick={updateInsurance}><div className="card-icon amber-bg"><Icon name="alert" /></div><div className="grow"><Status tone="attention">Update requested</Status><h3>Professional indemnity insurance</h3><p>Wirra Creek Health Service · ED locum</p></div><Icon name="chevron" /></button></section>}
    <button className="reset-button" onClick={reset}>Reset demo</button>
  </div>
}

function DocumentViewer({ credentialId, doctorId, credential, back }: { credentialId: string; doctorId: string; credential: CredentialItem | undefined; back: () => void }) {
  const url = `/api/documents/${doctorId}/${credentialId}`
  return <Page title="Document" onBack={back}>
    <div className="document-hero"><div className="large-icon"><Icon name="doc" size={28} /></div><h1>{credential?.title || credentialId.replace(/_/g, ' ')}</h1><p className="simulated-label">Simulated · synthetic document</p></div>
    <div style={{ width: '100%', height: 'calc(100vh - 200px)', background: '#f0f0f0', borderRadius: 8, overflow: 'hidden' }}>
      <iframe src={url} style={{ width: '100%', height: '100%', border: 'none' }} title={`${credentialId} document`} />
    </div>
    <div style={{ padding: '12px 0', display: 'flex', gap: 8 }}>
      <a href={url} target="_blank" rel="noopener noreferrer" className="secondary full" style={{ textAlign: 'center', textDecoration: 'none' }}>Open in new tab</a>
    </div>
  </Page>
}

function UploadScreen({ credentialId, doctorId, credential, back }: { credentialId: string; doctorId: string; credential: CredentialItem | undefined; back: () => void }) {
  const [uploading, setUploading] = useState(false)
  const [result, setResult] = useState<{ filename: string; content_hash: string; uploaded_at: string } | null>(null)
  const [error, setError] = useState('')

  const handleFile = useCallback(async (file: File) => {
    setUploading(true); setError('')
    const form = new FormData()
    form.append('file', file)
    form.append('credential_type', credentialId)
    form.append('doctor_id', doctorId)
    try {
      const res = await fetch('/api/upload', { method: 'POST', body: form })
      if (!res.ok) throw new Error(await res.text())
      setResult(await res.json())
    } catch (e) { setError(e instanceof Error ? e.message : 'Upload failed') }
    setUploading(false)
  }, [credentialId, doctorId])

  return <Page title="Upload document" onBack={back}>
    <div className="document-hero"><div className="large-icon"><Icon name="upload" size={28} /></div><h1>{credential?.title || credentialId.replace(/_/g, ' ')}</h1><p>Upload a new document for this credential.</p></div>
    {!result ? <>
      <label className="upload-box" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8, padding: 32, border: '2px dashed var(--border)', borderRadius: 12, cursor: 'pointer', textAlign: 'center' }}>
        <Icon name="upload" size={32} />
        <b>{uploading ? 'Uploading…' : 'Choose file to upload'}</b>
        <span style={{ fontSize: 13, opacity: 0.7 }}>PDF, JPG or PNG</span>
        <input type="file" accept=".pdf,.jpg,.jpeg,.png" style={{ display: 'none' }} onChange={e => { const f = e.target.files?.[0]; if (f) handleFile(f) }} disabled={uploading} />
      </label>
      {error && <p style={{ color: 'var(--red, #c0392b)', marginTop: 8 }}>{error}</p>}
    </> : <div className="card" style={{ padding: 16 }}>
      <div className="success-hero" style={{ padding: '16px 0' }}>
        <div className="success-ring"><Icon name="check" size={24} /></div>
        <h2 style={{ margin: '8px 0 4px' }}>Uploaded</h2>
        <p style={{ fontSize: 13, opacity: 0.7 }}>{result.filename}</p>
      </div>
      <dl className="stacked-dl">
        <div><dt>SHA-256 hash</dt><dd style={{ fontFamily: 'monospace', fontSize: 11, wordBreak: 'break-all' }}>{result.content_hash}</dd></div>
        <div><dt>Uploaded at</dt><dd>{new Date(result.uploaded_at).toLocaleString('en-AU')}</dd></div>
      </dl>
      <p className="simulated-label">Simulated upload — file is not persisted.</p>
      <button className="primary full" style={{ marginTop: 12 }} onClick={back}>Done</button>
    </div>}
  </Page>
}

function Evidence({ id, credentials, phase, back }: { id: string; credentials: CredentialItem[]; phase: Phase; back: () => void }) {
  const item = credentials.find(c => c.id === id)
  if (!item) return <Page title="Credential details" onBack={back}><p>Credential not found.</p></Page>
  return <Page title="Credential details" onBack={back}><div className="document-hero"><div className="large-icon"><Icon name={id === 'professional_indemnity' ? 'shield' : 'file'} size={28} /></div><Status tone={item.tone}>{item.type}</Status><h1>{item.title}</h1></div><section className="card evidence-card"><h2>Important facts</h2><div className="value-box">{item.value}</div><dl className="stacked-dl"><div><dt>Source</dt><dd>{item.source}</dd></div><div><dt>Check or document date</dt><dd>{item.checked}</dd></div><div><dt>Current status</dt><dd>{item.type}</dd></div>{item.validUntil && <div><dt>Valid until</dt><dd>{item.validUntil}</dd></div>}{item.contentHash && <div><dt>Content hash</dt><dd style={{ fontFamily: 'monospace', fontSize: 11, wordBreak: 'break-all' }}>{item.contentHash}</dd></div>}{item.proofType && <div><dt>Proof type</dt><dd>{item.proofType}</dd></div>}</dl></section><section className="card sample-doc"><span>SYNTHETIC EVIDENCE · NOT A REAL RECORD</span><h3>{item.title}</h3><p>{item.evidence}</p><div className="doc-lines"><i /><i /><i /></div></section><p className="simulated-label">All checks and evidence shown here are simulated.</p></Page>
}

function Request({ credentials, review, back, openEvidence }: { credentials: CredentialItem[]; review: () => void; back: () => void; openEvidence: (id: string) => void }) {
  return <Page title="Agency request" onBack={back} footer={<button className="primary" onClick={review}>Review what I'm sharing</button>}><div className="intro"><Status tone="info">New request</Status><h1>Emergency Department locum</h1><p>Regional Medical Staffing wants credential evidence for this placement.</p></div><section className="placement-card"><span>PLACEMENT FOR</span><h2>Wirra Creek Health Service</h2><div><Icon name="briefcase" size={18} /><p><b>Emergency Department locum</b>Proposed start 14 December 2026</p></div></section><div className="section-heading"><div><span className="kicker">Already on file</span><h2>Requested credentials</h2></div><b>{credentials.length} items</b></div><div className="card credential-list">{credentials.map(cred => <div className="credential-row detailed" key={cred.id}><div className="card-icon soft"><Icon name={cred.id === 'professional_indemnity' ? 'shield' : 'file'} /></div><div className="grow"><h3>{cred.title}</h3><p>Simulated verification summary</p><button className="inline-link" onClick={() => openEvidence(cred.id)}>View details</button></div><Status tone={cred.tone}>{cred.tone === 'good' ? 'On file' : cred.type}</Status></div>)}</div><p className="privacy-note"><Icon name="shield" size={17} />Patient records are never included.</p></Page>
}

function ShareReview({ phase, share, back, credentials }: { phase: Phase; share: () => void; back: () => void; credentials: CredentialItem[] }) {
  return <Page title="Confirm sharing" onBack={back} footer={<button className="primary" disabled={phase !== 'new'} onClick={share}>{phase === 'new' ? 'Share for this placement' : 'Already shared'}</button>}><div className="intro"><span className="step">FINAL REVIEW</span><h1>Review your permission</h1><p>This is a one-time share for the named placement only.</p></div><section className="recipient-card"><span>RECEIVING EVIDENCE</span><h2>Regional Medical Staffing</h2><div className="flow-line"><i /><Icon name="chevron" size={16} /><i /></div><span>MAY FORWARD TO</span><h2>Wirra Creek Health Service</h2><p>Emergency Department locum · starts 14 December 2026</p></section><h2 className="list-title">Evidence included</h2><div className="card credential-list">{credentials.map(cred => <div className="credential-row" key={cred.id}><Icon name="check" size={18} /><div className="grow"><h3>{cred.title}</h3><p>Simulated verification summary</p></div></div>)}</div><div className="consent-note"><Icon name="shield" /><p><b>No patient information is shared.</b> Permission covers these credential items only.</p></div></Page>
}

function Receipt({ openApp }: { openApp: () => void }) { return <Page title="Share receipt"><div className="success-hero"><div className="success-ring"><Icon name="check" size={31} /></div><span>PERMISSION RECORDED</span><h1>Evidence shared</h1><p>Regional Medical Staffing can now prepare the placement pack.</p></div><section className="card receipt-card"><div><span>PLACEMENT</span><b>Emergency Department locum</b></div><div><span>SHARED WITH</span><b>Regional Medical Staffing</b></div><div><span>EVIDENCE</span><b>Credential items · no patient records</b></div><small>3 December 2026 · 9:42 am</small></section><button className="primary full" onClick={openApp}>Open application timeline</button><p className="privacy-note centered"><Icon name="check" size={17} />A duplicate share cannot be created.</p></Page> }

function TimelineEvent({ actor, time, children, last = false }: { actor: string; time: string; children: React.ReactNode; last?: boolean }) { return <div className={`timeline-event ${last ? 'last' : ''}`}><div className="timeline-marker"><Icon name="check" size={14} /></div><div><span>{actor} · {time}</span><p>{children}</p></div></div> }
function ReviewRow({ title, status, tone, detail, onClick }: { title: string; status: string; tone: 'good' | 'attention' | 'pending'; detail?: string; onClick?: () => void }) { return <button className="review-row" onClick={onClick} disabled={!onClick}><div><h3>{title}</h3><Status tone={tone}>{status}</Status>{detail && <p>{detail}</p>}</div>{onClick && <Icon name="chevron" size={18} />}</button> }

function ApplicationView({ phase, showResponse, updateInsurance, openEvidence, back, app }: { phase: Phase; showResponse: () => void; updateInsurance: () => void; openEvidence: (id: string) => void; back: () => void; app?: AppInfo }) {
  if (app) {
    return <Page title="Application" onBack={back}>
      <div className="case-heading">
        <Status tone={app.status === 'ready_for_review' ? 'good' : app.status === 'action_required' ? 'attention' : 'info'}>{app.status.replace(/_/g, ' ')}</Status>
        <h1>{app.scope}</h1><p>{app.hospitalId}</p>
        <div><span>{app.id}</span><span>Applied {app.appliedDate}</span></div>
      </div>
      <section className="section-block"><div className="section-heading"><div><span className="kicker">Details</span><h2>Application notes</h2></div></div>
        <div className="card" style={{ padding: 16 }}><p>{app.notes}</p><dl className="stacked-dl"><div><dt>Credential match</dt><dd>{app.credentialMatch.replace(/_/g, ' ')}</dd></div></dl></div>
      </section>
      <p className="simulated-label">All application data is simulated.</p>
    </Page>
  }
  const reviewed = phase === 'hospital' || phase === 'updated'
  return <Page title="Application" onBack={back}><div className="case-heading"><Status tone={phase === 'hospital' ? 'attention' : phase === 'updated' ? 'pending' : 'info'}>{phase === 'hospital' ? '1 update requested' : phase === 'updated' ? 'Awaiting hospital recheck' : 'Evidence shared'}</Status><h1>Emergency Department locum</h1><p>Wirra Creek Health Service</p><div><span>RMS–WC–1214</span><span>Starts 14 Dec 2026</span></div></div><section className="section-block"><div className="section-heading"><div><span className="kicker">Activity</span><h2>Application timeline</h2></div></div><div className="timeline"><TimelineEvent actor="Doctor" time="3 Dec, 9:42 am" last={!reviewed}>shared evidence with Regional Medical Staffing.</TimelineEvent>{reviewed && <><TimelineEvent actor="Regional Medical Staffing" time="3 Dec, 10:18 am">forwarded the placement pack to Wirra Creek Health Service.</TimelineEvent><TimelineEvent actor="Wirra Creek Health Service" time="3 Dec, 11:06 am" last={phase === 'hospital'}>reviewed the evidence and requested one update.</TimelineEvent></>}{phase === 'updated' && <TimelineEvent actor="Doctor" time="3 Dec, 11:24 am" last>sent updated insurance for this placement.</TimelineEvent>}</div>{phase === 'shared' && <button className="demo-control" onClick={showResponse}><Icon name="clock" /><span><b>Demo control</b>Show hospital response</span><Icon name="chevron" /></button>}</section>{reviewed && <section className="section-block"><div className="section-heading"><div><span className="kicker">Simulated review</span><h2>Hospital findings</h2></div></div><div className="card review-list"><ReviewRow title="Medical registration" status="Accepted for this placement" tone="good" onClick={() => openEvidence('ahpra_registration')} /><ReviewRow title="Primary qualification" status="Accepted for this placement" tone="good" onClick={() => openEvidence('qualifications')} /><ReviewRow title="Professional indemnity" status={phase === 'updated' ? 'Awaiting hospital recheck' : 'Update requested'} tone={phase === 'updated' ? 'pending' : 'attention'} onClick={phase === 'hospital' ? updateInsurance : () => openEvidence('professional_indemnity')} detail={phase === 'hospital' ? 'Certificate ends before the proposed start date.' : 'Replacement sent · original version retained'} /><ReviewRow title="Scope of practice" status="Hospital decision pending" tone="pending" detail="No action required." /></div></section>}<p className="simulated-label">Agency and hospital actions are simulated.</p></Page>
}

function FilePicker({ choose, cancel }: { choose: () => void; cancel: () => void }) { return <div className="sheet-overlay" role="dialog" aria-modal="true" aria-label="Choose updated certificate"><button className="sheet-scrim" aria-label="Close file picker" onClick={cancel} /><div className="file-sheet"><div className="sheet-handle" /><div className="sheet-head"><h2>Choose updated certificate</h2><button onClick={cancel}>Cancel</button></div><span className="source-app">RECENT FILES</span><button className="file-choice" onClick={choose}><div className="pdf-icon">PDF</div><div><b>MDA_National_Certificate_2027.pdf</b><span>238 KB · Synthetic replacement</span></div><Icon name="chevron" /></button><p>Simulated phone file picker</p></div></div> }
function UpdateInsurance({ step, selected, setSelected, saveToProfile, setSave, choose, cancelPicker, pickerOpen, next, send, back, today, application }: { step: 'details' | 'confirm' | 'sent'; selected: boolean; setSelected: (v: boolean) => void; saveToProfile: boolean; setSave: (v: boolean) => void; choose: () => void; cancelPicker: () => void; pickerOpen: boolean; next: () => void; send: () => void; back: () => void; today: () => void; application: () => void }) {
  if (step === 'sent') return <Page title="Insurance update"><div className="success-hero"><div className="success-ring"><Icon name="check" size={31} /></div><span>UPDATE SENT</span><h1>Insurance update sent</h1><Status tone="pending">Awaiting hospital recheck</Status><p>Wirra Creek Health Service can now review the replacement certificate.</p></div><section className="card receipt-card"><div><span>REPLACEMENT</span><b>MDA National · cover to 31 Dec 2027</b></div><div><span>RECIPIENTS</span><b>Regional Medical Staffing and Wirra Creek Health Service</b></div></section><button className="primary full" onClick={today}>Return to Today</button><button className="secondary full" onClick={application}>View application timeline</button></Page>
  if (step === 'confirm') return <Page title="Confirm update" onBack={back} footer={<button className="primary" onClick={send}>Send insurance update</button>}><div className="intro"><span className="step">FINAL REVIEW</span><h1>Share updated insurance for this placement</h1><p>Only the replacement item below will be sent.</p></div><section className="recipient-card compact"><span>AUTHORISED RECIPIENTS</span><h2>Regional Medical Staffing</h2><p>May forward to Wirra Creek Health Service</p><small>Emergency Department locum · 14 December 2026</small></section><h2 className="list-title">Replacement item</h2><div className="card selected-file"><div className="pdf-icon">PDF</div><div><h3>Professional indemnity insurance</h3><p>MDA National · Cover ends 31 December 2027</p><Status tone="good">Ready to send</Status></div></div></Page>
  return <Page title="Update insurance" onBack={back} footer={<button className="primary" disabled={!selected} onClick={next}>Review insurance update</button>}><div className="intro"><Status tone="attention">Update requested</Status><h1>A current certificate is needed</h1><p>Wirra Creek Health Service requested this for the Emergency Department locum placement.</p></div><section className="explanation"><div className="card-icon amber-bg"><Icon name="alert" /></div><div><h2>Why it needs updating</h2><p>Your earlier certificate ends on <b>30 November 2026</b>, before the proposed start on <b>14 December 2026</b>.</p></div></section>{!selected ? <button className="upload-box" onClick={choose}><Icon name="upload" size={25} /><b>Choose updated certificate</b><span>Open simulated phone file picker</span></button> : <section className="card selected-file"><div className="pdf-icon">PDF</div><div className="grow"><h3>MDA National Certificate 2027</h3><p>Cover ends: <b>31 December 2027</b></p></div><button className="icon-button small" onClick={() => setSelected(false)} aria-label="Remove selected file"><Icon name="close" size={17} /></button></section>}<p className="simulated-label">This upload and certificate are simulated.</p>{pickerOpen && <FilePicker choose={() => { setSelected(true); cancelPicker() }} cancel={cancelPicker} />}</Page>
}
function ConfirmReset({ cancel, confirm }: { cancel: () => void; confirm: () => void }) { return <div className="sheet-overlay" role="dialog" aria-modal="true" aria-label="Reset demo"><button className="sheet-scrim" aria-label="Cancel reset" onClick={cancel} /><div className="confirm-sheet"><div className="sheet-handle" /><h2>Reset the demo?</h2><p>This clears patient task changes, handover notes and credential progress.</p><button className="danger-button" onClick={confirm}>Reset all demo data</button><button className="secondary full" onClick={cancel}>Cancel</button></div></div> }

function loadState() {
  try { const value = localStorage.getItem(STORAGE_KEY); if (value) return JSON.parse(value) } catch { /* use seed */ }
  return { phase: 'new' as Phase, saveToProfile: true, patients: seedPatients }
}

export default function App({ doctorId }: PartnerAppProps) {
  const initial = useMemo(loadState, [])
  const [phase, setPhase] = useState<Phase>(initial.phase)
  const [patients, setPatients] = useState<Patient[]>(initial.patients)
  const [saveToProfile, setSaveToProfile] = useState<boolean>(initial.saveToProfile)
  const [screen, setScreen] = useState<Screen>({ name: 'tab', tab: 'today' })
  const [search, setSearch] = useState(''); const [filter, setFilter] = useState('all')
  const [credSearch, setCredSearch] = useState('')
  const [selected, setSelected] = useState(false); const [pickerOpen, setPickerOpen] = useState(false); const [resetOpen, setResetOpen] = useState(false)

  const [doctor, setDoctor] = useState<DoctorInfo>(fallbackDoctor)
  const [credentials, setCredentials] = useState<CredentialItem[]>(fallbackCredentials)
  const [applications, setApplications] = useState<AppInfo[]>([])
  const [loading, setLoading] = useState(!!doctorId)

  useEffect(() => {
    if (!doctorId) return
    setLoading(true)
    fetch(`/api/partner-workspace?doctor=${doctorId}`)
      .then(r => r.ok ? r.json() : null)
      .then(data => {
        if (data) {
          setDoctor(data.doctor)
          setCredentials(data.credentials)
          setApplications(data.applications)
        }
      })
      .catch(() => {})
      .finally(() => setLoading(false))
  }, [doctorId])

  useEffect(() => { localStorage.setItem(STORAGE_KEY, JSON.stringify({ phase, saveToProfile, patients })) }, [phase, saveToProfile, patients])
  useEffect(() => { window.scrollTo(0, 0) }, [screen])

  const goTab = (tab: Tab) => setScreen({ name: 'tab', tab })
  const openPatient = (id: string, section: PatientSection, from: 'today' | 'patients') => setScreen({ name: 'patient', id, section, from })
  const updatePatient = (patient: Patient) => setPatients(list => list.map(p => p.id === patient.id ? patient : p))
  const reset = () => { setPhase('new'); setPatients(seedPatients); setSaveToProfile(true); setSelected(false); setResetOpen(false); setSearch(''); setFilter('all'); setCredSearch(''); goTab('today') }
  const updateInsurance = () => setScreen({ name: 'update-insurance', step: 'details' })

  const activeDoctorId = doctorId || doctor.id

  if (loading) return <div className="app-shell"><div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100vh', color: 'var(--blue)' }}>Loading&hellip;</div></div>

  let body: React.ReactNode
  if (screen.name === 'tab') body = <><TopBar initials={doctor.initials} /><main className="content with-nav">{screen.tab === 'today' && <Today patients={patients} phase={phase} openPatient={(id, section) => openPatient(id, section, 'today')} updateInsurance={updateInsurance} doctorName={doctor.name} />}{screen.tab === 'patients' && <Patients patients={patients} search={search} setSearch={setSearch} filter={filter} setFilter={setFilter} openPatient={id => openPatient(id, 'overview', 'patients')} />}{screen.tab === 'credentials' && <CredentialsTab phase={phase} credentials={credentials} openEvidence={id => setScreen({ name: 'evidence', id, from: 'profile' })} openDocument={id => setScreen({ name: 'document-viewer', credentialId: id })} openUpload={id => setScreen({ name: 'upload', credentialId: id })} openApplication={(i) => setScreen({ name: 'application', appIndex: i })} updateInsurance={updateInsurance} reset={() => setResetOpen(true)} doctorName={doctor.name} credSearch={credSearch} setCredSearch={setCredSearch} applications={applications} />}</main><BottomNav tab={screen.tab} go={goTab} />{resetOpen && <ConfirmReset cancel={() => setResetOpen(false)} confirm={reset} />}</>
  else if (screen.name === 'patient') { const patient = patients.find(p => p.id === screen.id)!; body = <PatientRecord key={patient.id} patient={patient} section={screen.section} setSection={section => setScreen({ ...screen, section })} update={updatePatient} back={() => goTab(screen.from)} /> }
  else if (screen.name === 'request') body = <Request back={() => goTab('credentials')} credentials={credentials} openEvidence={id => setScreen({ name: 'evidence', id, from: 'request' })} review={() => setScreen({ name: 'share-review' })} />
  else if (screen.name === 'evidence') body = <Evidence id={screen.id} credentials={credentials} phase={phase} back={() => screen.from === 'request' ? setScreen({ name: 'request' }) : screen.from === 'application' ? setScreen({ name: 'application' }) : goTab('credentials')} />
  else if (screen.name === 'share-review') body = <ShareReview phase={phase} back={() => setScreen({ name: 'request' })} share={() => { if (phase === 'new') { setPhase('shared'); setScreen({ name: 'receipt' }) } }} credentials={credentials} />
  else if (screen.name === 'receipt') body = <Receipt openApp={() => setScreen({ name: 'application' })} />
  else if (screen.name === 'application') body = <ApplicationView phase={phase} back={() => goTab('credentials')} showResponse={() => setPhase('hospital')} updateInsurance={updateInsurance} openEvidence={id => setScreen({ name: 'evidence', id, from: 'application' })} app={screen.appIndex !== undefined ? applications[screen.appIndex] : undefined} />
  else if (screen.name === 'document-viewer') body = <DocumentViewer credentialId={screen.credentialId} doctorId={activeDoctorId} credential={credentials.find(c => c.id === screen.credentialId)} back={() => goTab('credentials')} />
  else if (screen.name === 'upload') body = <UploadScreen credentialId={screen.credentialId} doctorId={activeDoctorId} credential={credentials.find(c => c.id === screen.credentialId)} back={() => goTab('credentials')} />
  else body = <UpdateInsurance step={screen.step} selected={selected} setSelected={setSelected} saveToProfile={saveToProfile} setSave={setSaveToProfile} choose={() => setPickerOpen(true)} cancelPicker={() => setPickerOpen(false)} pickerOpen={pickerOpen} next={() => setScreen({ name: 'update-insurance', step: 'confirm' })} send={() => { setPhase('updated'); setScreen({ name: 'update-insurance', step: 'sent' }) }} back={() => screen.step === 'confirm' ? setScreen({ name: 'update-insurance', step: 'details' }) : setScreen({ name: 'application' })} today={() => goTab('today')} application={() => setScreen({ name: 'application' })} />
  return <div className="app-shell">{body}</div>
}
