import { useEffect, useMemo, useState } from 'react'
import { apiRequest, loadWorkspace } from './lib/api.js'
import './App.css'

const TOKEN_KEY = 'clientflowApiToken'
const NAV_ITEMS = [
  { id: 'dashboard', label: 'Dashboard', icon: 'dashboard' },
  { id: 'projects', label: 'Projects', icon: 'projects' },
  { id: 'tasks', label: 'Tasks', icon: 'tasks' },
  { id: 'deliverables', label: 'Deliverables', icon: 'deliverables' },
]

const ICONS = {
  dashboard: <><rect x="3" y="3" width="7" height="7" rx="1.5" /><rect x="14" y="3" width="7" height="7" rx="1.5" /><rect x="3" y="14" width="7" height="7" rx="1.5" /><rect x="14" y="14" width="7" height="7" rx="1.5" /></>,
  projects: <><path d="M3 7.5A1.5 1.5 0 0 1 4.5 6H10l2 2h7.5A1.5 1.5 0 0 1 21 9.5v8a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 17.5z" /><path d="M3 10h18" /></>,
  tasks: <><path d="m8 6 2 2 4-4" /><path d="M3 7h2M3 13h2M3 19h2" /><path d="M8 13h13M8 19h13" /></>,
  deliverables: <><path d="m12 3 8 4.5v9L12 21l-8-4.5v-9z" /><path d="m4.5 7.8 7.5 4.3 7.5-4.3M12 12v9" /></>,
  plus: <><path d="M12 5v14M5 12h14" /></>,
  search: <><circle cx="10.8" cy="10.8" r="6.8" /><path d="m16 16 4.5 4.5" /></>,
  calendar: <><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M16 3v4M8 3v4M3 10h18" /></>,
  arrow: <><path d="M5 12h14M13 6l6 6-6 6" /></>,
  edit: <><path d="m15 5 4 4M4 20l4-.8L19 8a2.1 2.1 0 0 0-3-3L5 16z" /></>,
  trash: <><path d="M4 7h16M10 11v6M14 11v6M5 7l1 14h12l1-14M9 7V4h6v3" /></>,
  close: <><path d="m6 6 12 12M18 6 6 18" /></>,
  check: <><path d="m5 12 4 4L19 6" /></>,
  clock: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>,
  chevron: <><path d="m9 18 6-6-6-6" /></>,
  alert: <><path d="M12 3 2.8 19h18.4z" /><path d="M12 9v4M12 16h.01" /></>,
  menu: <><path d="M4 6h16M4 12h16M4 18h16" /></>,
  spark: <><path d="m12 3 1.9 5.8L20 11l-6.1 2.2L12 19l-1.9-5.8L4 11l6.1-2.2z" /><path d="m19 14 1 2.5 2 1-2 1-1 2.5-1-2.5-2-1 2-1z" /></>,
  logout: <><path d="M10 17l5-5-5-5M15 12H3" /><path d="M12 3h6a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-6" /></>,
  briefcase: <><rect x="3" y="7" width="18" height="14" rx="2" /><path d="M8 7V4h8v3M3 12h18M10 12v2h4v-2" /></>,
}

function Icon({ name, size = 18, className = '' }) {
  return (
    <svg
      aria-hidden="true"
      className={className}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {ICONS[name] || ICONS.spark}
    </svg>
  )
}

function initials(value = '') {
  return value
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || '')
    .join('') || 'P'
}

function humanize(value = '') {
  return value
    .replaceAll('_', ' ')
    .replaceAll('-', ' ')
    .replace(/\b\w/g, (letter) => letter.toUpperCase())
}

function isComplete(status = '') {
  return ['completed', 'done', 'delivered', 'approved'].includes(status.toLowerCase())
}

function formatDate(value) {
  if (!value) return 'No due date'
  const date = new Date(`${value}T00:00:00`)
  return Number.isNaN(date.getTime())
    ? value
    : date.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })
}

function StatusBadge({ status }) {
  const className = (status || 'unknown').toLowerCase().replace(/[^a-z0-9]+/g, '-')
  return <span className={`status-badge status-${className}`}>{humanize(status || 'Unknown')}</span>
}

function EmptyState({ icon = 'projects', title, description, action }) {
  return (
    <div className="empty-state">
      <div className="empty-icon"><Icon name={icon} size={22} /></div>
      <h3>{title}</h3>
      <p>{description}</p>
      {action}
    </div>
  )
}

function Spinner({ label = 'Loading workspace' }) {
  return (
    <div className="loading-state" role="status">
      <span className="spinner" />
      <span>{label}</span>
    </div>
  )
}

function AccessScreen({ onConnect, message, busy }) {
  const [value, setValue] = useState('')

  function submit(event) {
    event.preventDefault()
    onConnect(value.trim())
  }

  return (
    <main className="access-screen">
      <section className="access-card">
        <div className="brand-mark brand-mark-large"><Icon name="briefcase" size={25} /></div>
        <p className="eyebrow">CLIENTFLOW WORKSPACE</p>
        <h1>Welcome to your workspace</h1>
        <p className="access-copy">Connect securely with your ClientFlow access key to view and manage your projects.</p>
        {message && <div className="inline-error" role="alert">{message}</div>}
        <form className="access-form" onSubmit={submit}>
          <label htmlFor="access-token">Bearer access key</label>
          <input
            autoComplete="off"
            id="access-token"
            minLength={32}
            onChange={(event) => setValue(event.target.value)}
            placeholder="Paste your ClientFlow token"
            required
            type="password"
            value={value}
          />
          <p className="field-hint">The key stays in this browser tab and is sent only to your ClientFlow API.</p>
          <button className="button button-primary button-full" disabled={busy} type="submit">
            {busy ? <><span className="spinner spinner-light" /> Connecting…</> : 'Connect workspace'}
          </button>
        </form>
      </section>
      <span className="access-footer">ClientFlow · Projects, tasks, and deliverables</span>
    </main>
  )
}

function Sidebar({ page, onNavigate, onDisconnect }) {
  const activePage = page === 'project' ? 'projects' : page
  return (
    <aside className="sidebar">
      <button className="brand-button" onClick={() => onNavigate('dashboard')} type="button">
        <span className="brand-mark"><Icon name="briefcase" size={20} /></span>
        <span className="brand-name">Client<span>Flow</span></span>
      </button>
      <div className="workspace-switcher">
        <span className="workspace-avatar">CF</span>
        <span className="workspace-copy"><strong>My workspace</strong><small>Freelance studio</small></span>
        <Icon className="workspace-chevron" name="chevron" size={15} />
      </div>
      <nav className="sidebar-nav" aria-label="Main navigation">
        <p className="nav-section-label">Workspace</p>
        {NAV_ITEMS.map((item) => (
          <button
            aria-current={activePage === item.id ? 'page' : undefined}
            className={`nav-link ${activePage === item.id ? 'nav-link-active' : ''}`}
            key={item.id}
            onClick={() => onNavigate(item.id)}
            type="button"
          >
            <Icon name={item.icon} size={18} />
            <span>{item.label}</span>
          </button>
        ))}
      </nav>
      <div className="sidebar-bottom">
        <div className="sidebar-help">
          <div className="help-mark"><Icon name="spark" size={17} /></div>
          <div><strong>Stay on top of work</strong><small>Keep projects moving forward.</small></div>
        </div>
        <button className="profile-button" onClick={onDisconnect} type="button">
          <span className="profile-avatar">CF</span>
          <span className="profile-copy"><strong>Workspace access</strong><small>Connected securely</small></span>
          <Icon name="logout" size={16} />
        </button>
      </div>
    </aside>
  )
}

function StatCard({ label, value, note, icon, tone }) {
  return (
    <article className="stat-card">
      <div className={`stat-icon stat-icon-${tone}`}><Icon name={icon} size={18} /></div>
      <p className="stat-label">{label}</p>
      <strong className="stat-value">{value}</strong>
      <span className="stat-note">{note}</span>
    </article>
  )
}

function ProgressBar({ value }) {
  return (
    <div className="progress-track" aria-label={`${value}% complete`} role="img">
      <span className="progress-fill" style={{ width: `${value}%` }} />
    </div>
  )
}

function projectProgress(project, tasks) {
  if (isComplete(project.status)) return 100
  const projectTasks = tasks.filter((task) => task.projectId === project.id)
  if (!projectTasks.length) return 0
  return Math.round((projectTasks.filter((task) => isComplete(task.status)).length / projectTasks.length) * 100)
}

function ProjectMark({ project, small = false }) {
  return <span className={`project-mark ${small ? 'project-mark-small' : ''}`}>{initials(project.name)}</span>
}

function DashboardPage({ projects, tasks, deliverables, onOpenProject, onCreate }) {
  const activeProjects = projects.filter((project) => ['active', 'in_progress'].includes((project.status || '').toLowerCase()))
  const completedProjects = projects.filter((project) => isComplete(project.status))
  const pendingTasks = tasks.filter((task) => !isComplete(task.status))
  const recentProjects = [...projects]
    .sort((a, b) => new Date(b.updatedAt || b.createdAt || 0) - new Date(a.updatedAt || a.createdAt || 0))
    .slice(0, 4)
  const deadlines = [
    ...projects.filter((project) => project.dueDate).map((project) => ({ ...project, kind: 'Project', label: project.name, due: project.dueDate })),
    ...tasks.filter((task) => task.dueDate && !isComplete(task.status)).map((task) => ({ ...task, kind: 'Task', label: task.title, due: task.dueDate })),
  ].sort((a, b) => a.due.localeCompare(b.due)).slice(0, 5)

  return (
    <div className="page-stack">
      <section className="welcome-banner">
        <div>
          <p className="eyebrow">YOUR STUDIO AT A GLANCE</p>
          <h2>Make room for great work.</h2>
          <p>Keep every client, deadline, and deliverable moving in one place.</p>
        </div>
        <div className="welcome-art" aria-hidden="true">
          <span className="welcome-art-orbit orbit-one" />
          <span className="welcome-art-orbit orbit-two" />
          <span className="welcome-art-card card-one"><i /><i /><i /></span>
          <span className="welcome-art-card card-two"><i /><i /></span>
          <span className="welcome-art-dot" />
        </div>
      </section>

      <section className="stats-grid" aria-label="Workspace summary">
        <StatCard label="Total projects" value={projects.length} note="Across your workspace" icon="projects" tone="violet" />
        <StatCard label="Active projects" value={activeProjects.length} note="Currently in progress" icon="spark" tone="blue" />
        <StatCard label="Completed" value={completedProjects.length} note="Projects wrapped up" icon="check" tone="green" />
        <StatCard label="Total tasks" value={tasks.length} note="Across all projects" icon="tasks" tone="amber" />
        <StatCard label="Pending tasks" value={pendingTasks.length} note="Still to be completed" icon="clock" tone="rose" />
      </section>

      <div className="dashboard-grid">
        <section className="panel recent-panel">
          <div className="panel-heading">
            <div><h3>Recent projects</h3><p>Your latest client work</p></div>
            <button className="text-button" onClick={() => onCreate('project')} type="button">
              New project <Icon name="plus" size={15} />
            </button>
          </div>
          {recentProjects.length ? (
            <div className="recent-list">
              {recentProjects.map((project) => {
                const progress = projectProgress(project, tasks)
                return (
                  <button className="recent-project" key={project.id} onClick={() => onOpenProject(project.id)} type="button">
                    <ProjectMark project={project} />
                    <span className="recent-project-main">
                      <strong>{project.name}</strong>
                      <small>{project.clientName || 'Client'} · {tasks.filter((task) => task.projectId === project.id).length} tasks</small>
                      <ProgressBar value={progress} />
                    </span>
                    <span className="recent-project-side"><StatusBadge status={project.status} /><Icon name="chevron" size={16} /></span>
                  </button>
                )
              })}
            </div>
          ) : (
            <EmptyState
              icon="projects"
              title="Your first project starts here"
              description="Create a project to bring client work and deadlines together."
              action={<button className="button button-secondary" onClick={() => onCreate('project')} type="button"><Icon name="plus" size={16} /> Create a project</button>}
            />
          )}
        </section>

        <section className="panel deadlines-panel">
          <div className="panel-heading">
            <div><h3>Upcoming deadlines</h3><p>A little forward planning goes a long way</p></div>
            <span className="panel-heading-icon"><Icon name="calendar" size={18} /></span>
          </div>
          {deadlines.length ? (
            <div className="deadline-list">
              {deadlines.map((item) => {
                const overdue = new Date(`${item.due}T23:59:59`) < new Date()
                return (
                  <div className="deadline-item" key={`${item.kind}-${item.id}`}>
                    <span className={`deadline-date ${overdue ? 'deadline-overdue' : ''}`}>
                      <small>{new Date(`${item.due}T00:00:00`).toLocaleDateString(undefined, { month: 'short' })}</small>
                      <strong>{new Date(`${item.due}T00:00:00`).getDate()}</strong>
                    </span>
                    <span className="deadline-copy"><strong>{item.label}</strong><small>{item.kind} · {overdue ? 'Past due' : formatDate(item.due)}</small></span>
                    {overdue && <span className="overdue-dot" aria-label="Overdue" />}
                  </div>
                )
              })}
            </div>
          ) : (
            <EmptyState icon="calendar" title="No deadlines on the horizon" description="Add due dates to projects and tasks to see them here." />
          )}
        </section>
      </div>

      <section className="panel progress-panel">
        <div className="panel-heading">
          <div><h3>Project progress</h3><p>A quick pulse on work in motion</p></div>
          <button className="text-button" onClick={() => onCreate('project')} type="button"><Icon name="plus" size={15} /> Add project</button>
        </div>
        {projects.length ? (
          <div className="progress-list">
            {projects.slice(0, 5).map((project) => (
              <button className="progress-row" key={project.id} onClick={() => onOpenProject(project.id)} type="button">
                <ProjectMark project={project} small />
                <span className="progress-project-copy"><strong>{project.name}</strong><small>{project.clientName || 'Client'}</small></span>
                <ProgressBar value={projectProgress(project, tasks)} />
                <strong className="progress-percent">{projectProgress(project, tasks)}%</strong>
              </button>
            ))}
          </div>
        ) : (
          <p className="muted-copy">Projects you create will appear here.</p>
        )}
      </section>
      <span className="dashboard-footnote">{deliverables.length} deliverable{deliverables.length === 1 ? '' : 's'} tracked across your projects</span>
    </div>
  )
}

function FilterBar({ query, onQuery, children, placeholder = 'Search…' }) {
  return (
    <div className="filter-bar">
      <label className="search-field">
        <Icon name="search" size={17} />
        <input aria-label={placeholder} onChange={(event) => onQuery(event.target.value)} placeholder={placeholder} value={query} />
      </label>
      {children}
    </div>
  )
}

function ProjectCard({ project, tasks, onOpen, onEdit, onDelete }) {
  const progress = projectProgress(project, tasks)
  return (
    <article className="project-card">
      <div className="project-card-top">
        <ProjectMark project={project} />
        <div className="project-card-actions">
          <button aria-label={`Edit ${project.name}`} className="icon-button" onClick={() => onEdit(project)} type="button"><Icon name="edit" size={16} /></button>
          <button aria-label={`Delete ${project.name}`} className="icon-button icon-button-danger" onClick={() => onDelete(project)} type="button"><Icon name="trash" size={16} /></button>
        </div>
      </div>
      <button className="project-card-title" onClick={() => onOpen(project.id)} type="button">{project.name}</button>
      <p className="project-client">{project.clientName || 'No client specified'}</p>
      <p className="project-description">{project.description || 'No project description yet.'}</p>
      <div className="project-card-meta"><StatusBadge status={project.status} /><span>{tasks.filter((task) => task.projectId === project.id).length} tasks</span></div>
      <div className="project-card-progress">
        <div><span>Progress</span><strong>{progress}%</strong></div>
        <ProgressBar value={progress} />
      </div>
      <div className="project-card-bottom">
        <span><Icon name="calendar" size={14} /> {project.dueDate ? formatDate(project.dueDate) : 'No deadline'}</span>
        <button aria-label={`View ${project.name}`} className="round-arrow" onClick={() => onOpen(project.id)} type="button"><Icon name="arrow" size={16} /></button>
      </div>
    </article>
  )
}

function ProjectsPage({ projects, tasks, onOpen, onCreate, onEdit, onDelete }) {
  const [query, setQuery] = useState('')
  const [status, setStatus] = useState('all')
  const filtered = projects.filter((project) => {
    const matchesText = `${project.name} ${project.clientName} ${project.description}`.toLowerCase().includes(query.toLowerCase())
    return matchesText && (status === 'all' || project.status === status)
  })

  return (
    <div className="page-stack">
      <FilterBar onQuery={setQuery} placeholder="Search projects…" query={query}>
        <select aria-label="Filter projects by status" className="filter-select" onChange={(event) => setStatus(event.target.value)} value={status}>
          <option value="all">All statuses</option>
          <option value="active">Active</option>
          <option value="in_progress">In progress</option>
          <option value="completed">Completed</option>
          <option value="on_hold">On hold</option>
        </select>
      </FilterBar>
      {filtered.length ? (
        <div className="project-grid">
          {filtered.map((project) => (
            <ProjectCard key={project.id} onDelete={onDelete} onEdit={onEdit} onOpen={onOpen} project={project} tasks={tasks} />
          ))}
        </div>
      ) : (
        <EmptyState
          icon="projects"
          title={projects.length ? 'No matching projects' : 'Start with a project'}
          description={projects.length ? 'Try another search or status filter.' : 'Create a project to organize client work, tasks, and deliverables.'}
          action={!projects.length && <button className="button button-primary" onClick={() => onCreate('project')} type="button"><Icon name="plus" size={17} /> Create project</button>}
        />
      )}
    </div>
  )
}

function ProjectDetailsPage({ project, projects, tasks, deliverables, onBack, onEdit, onDelete, onCreate, onEditRecord, onDeleteRecord, onTaskStatus, onDeliverableStatus }) {
  if (!project) {
    return <EmptyState icon="projects" title="Project not found" description="It may have been removed from the workspace." action={<button className="button button-secondary" onClick={onBack} type="button">Back to projects</button>} />
  }

  const projectTasks = tasks.filter((task) => task.projectId === project.id)
  const projectDeliverables = deliverables.filter((item) => item.projectId === project.id)
  const progress = projectProgress(project, tasks)
  return (
    <div className="page-stack">
      <button className="back-link" onClick={onBack} type="button"><Icon name="arrow" size={16} /> All projects</button>
      <section className="project-detail-hero">
        <ProjectMark project={project} />
        <div className="project-detail-heading">
          <div className="detail-title-line"><h2>{project.name}</h2><StatusBadge status={project.status} /></div>
          <p>{project.clientName || 'No client specified'}{project.clientEmail ? ` · ${project.clientEmail}` : ''}</p>
        </div>
        <div className="detail-actions">
          <button className="button button-secondary" onClick={() => onEdit(project)} type="button"><Icon name="edit" size={16} /> Edit project</button>
          <button className="button button-quiet-danger" onClick={() => onDelete(project)} type="button"><Icon name="trash" size={16} /> Delete</button>
        </div>
      </section>

      <div className="detail-summary-grid">
        <article className="detail-summary-card"><span>Progress</span><strong>{progress}%</strong><ProgressBar value={progress} /></article>
        <article className="detail-summary-card"><span>Tasks</span><strong>{projectTasks.length}</strong><small>{projectTasks.filter((task) => isComplete(task.status)).length} completed</small></article>
        <article className="detail-summary-card"><span>Deliverables</span><strong>{projectDeliverables.length}</strong><small>{projectDeliverables.filter((item) => isComplete(item.status)).length} delivered</small></article>
        <article className="detail-summary-card"><span>Project deadline</span><strong className="date-summary">{project.dueDate ? formatDate(project.dueDate) : 'Not set'}</strong><small>{project.startDate ? `Started ${formatDate(project.startDate)}` : 'Start date not set'}</small></article>
      </div>

      <section className="panel detail-section">
        <div className="panel-heading">
          <div><h3>Tasks</h3><p>Work planned for this project</p></div>
          <button className="button button-secondary button-small" onClick={() => onCreate('task', { projectId: project.id })} type="button"><Icon name="plus" size={15} /> Add task</button>
        </div>
        {projectTasks.length ? (
          <TaskTable tasks={projectTasks} projects={projects} onDelete={onDeleteRecord} onEdit={onEditRecord} onStatus={onTaskStatus} compact />
        ) : <EmptyState icon="tasks" title="No tasks yet" description="Break this project into clear next steps." action={<button className="text-button" onClick={() => onCreate('task', { projectId: project.id })} type="button">Create a task <Icon name="arrow" size={15} /></button>} />}
      </section>

      <section className="panel detail-section">
        <div className="panel-heading">
          <div><h3>Deliverables</h3><p>Things you’ll hand over to your client</p></div>
          <button className="button button-secondary button-small" onClick={() => onCreate('deliverable', { projectId: project.id })} type="button"><Icon name="plus" size={15} /> Add deliverable</button>
        </div>
        {projectDeliverables.length ? (
          <DeliverableTable deliverables={projectDeliverables} projects={projects} onDelete={onDeleteRecord} onEdit={onEditRecord} onStatus={onDeliverableStatus} compact />
        ) : <EmptyState icon="deliverables" title="No deliverables yet" description="Track the work your client is expecting." action={<button className="text-button" onClick={() => onCreate('deliverable', { projectId: project.id })} type="button">Add a deliverable <Icon name="arrow" size={15} /></button>} />}
      </section>
    </div>
  )
}

function TableActions({ onEdit, onDelete, label }) {
  return (
    <div className="table-actions">
      <button aria-label={`Edit ${label}`} className="icon-button" onClick={onEdit} type="button"><Icon name="edit" size={15} /></button>
      <button aria-label={`Delete ${label}`} className="icon-button icon-button-danger" onClick={onDelete} type="button"><Icon name="trash" size={15} /></button>
    </div>
  )
}

function TaskTable({ tasks, projects, onEdit, onDelete, onStatus, compact = false }) {
  const projectById = useMemo(() => new Map(projects.map((project) => [project.id, project])), [projects])
  return (
    <div className={`table-scroll ${compact ? 'table-scroll-compact' : ''}`}>
      <table className="data-table">
        <thead><tr><th>Task</th><th>Project</th><th>Assignee</th><th>Priority</th><th>Due date</th><th>Status</th><th><span className="sr-only">Actions</span></th></tr></thead>
        <tbody>
          {tasks.map((task) => (
            <tr key={task.id}>
              <td><strong className="table-primary">{task.title}</strong>{task.description && <small className="table-secondary">{task.description}</small>}</td>
              <td>{projectById.get(task.projectId)?.name || 'Unknown project'}</td>
              <td>{task.assignedTo || '—'}</td>
              <td><span className={`priority-label priority-${(task.priority || 'normal').toLowerCase()}`}><i />{humanize(task.priority || 'normal')}</span></td>
              <td>{task.dueDate ? formatDate(task.dueDate) : '—'}</td>
              <td><select aria-label={`Status for ${task.title}`} className={`inline-select inline-status-${(task.status || '').toLowerCase()}`} onChange={(event) => onStatus(task, event.target.value)} value={task.status || 'todo'}><option value="todo">To do</option><option value="in_progress">In progress</option><option value="done">Done</option></select></td>
              <td><TableActions label={task.title} onDelete={() => onDelete('task', task)} onEdit={() => onEdit('task', task)} /></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function TasksPage({ tasks, projects, onCreate, onEdit, onDelete, onStatus }) {
  const [query, setQuery] = useState('')
  const [status, setStatus] = useState('all')
  const [priority, setPriority] = useState('all')
  const filtered = tasks.filter((task) => {
    const term = `${task.title} ${task.description || ''} ${task.assignedTo || ''}`.toLowerCase()
    return term.includes(query.toLowerCase())
      && (status === 'all' || task.status === status)
      && (priority === 'all' || task.priority === priority)
  })
  return (
    <div className="page-stack">
      <FilterBar onQuery={setQuery} placeholder="Search tasks…" query={query}>
        <select aria-label="Filter tasks by status" className="filter-select" onChange={(event) => setStatus(event.target.value)} value={status}>
          <option value="all">All statuses</option><option value="todo">To do</option><option value="in_progress">In progress</option><option value="done">Done</option>
        </select>
        <select aria-label="Filter tasks by priority" className="filter-select" onChange={(event) => setPriority(event.target.value)} value={priority}>
          <option value="all">All priorities</option><option value="urgent">Urgent</option><option value="high">High</option><option value="normal">Normal</option><option value="low">Low</option>
        </select>
      </FilterBar>
      <section className="panel table-panel">
        <div className="panel-heading"><div><h3>All tasks</h3><p>{filtered.length} task{filtered.length === 1 ? '' : 's'} shown</p></div><button className="button button-primary button-small" disabled={!projects.length} onClick={() => onCreate('task')} type="button"><Icon name="plus" size={15} /> New task</button></div>
        {filtered.length ? <TaskTable tasks={filtered} projects={projects} onDelete={onDelete} onEdit={onEdit} onStatus={onStatus} /> : <EmptyState icon="tasks" title={tasks.length ? 'No matching tasks' : 'No tasks yet'} description={tasks.length ? 'Try a different search or filter.' : projects.length ? 'Create a task to plan the next step.' : 'Create a project first, then add tasks to it.'} action={projects.length && !tasks.length && <button className="button button-secondary" onClick={() => onCreate('task')} type="button"><Icon name="plus" size={16} /> Create task</button>} />}
      </section>
    </div>
  )
}

function DeliverableTable({ deliverables, projects, onEdit, onDelete, onStatus, compact = false }) {
  const projectById = useMemo(() => new Map(projects.map((project) => [project.id, project])), [projects])
  return (
    <div className={`table-scroll ${compact ? 'table-scroll-compact' : ''}`}>
      <table className="data-table deliverable-table">
        <thead><tr><th>Deliverable</th><th>Project</th><th>Status</th><th>Approval notes</th><th>Review</th><th><span className="sr-only">Actions</span></th></tr></thead>
        <tbody>
          {deliverables.map((item) => (
            <tr key={item.id}>
              <td><strong className="table-primary">{item.title}</strong>{item.description && <small className="table-secondary">{item.description}</small>}</td>
              <td>{projectById.get(item.projectId)?.name || 'Unknown project'}</td>
              <td><StatusBadge status={item.status} /></td>
              <td className="notes-cell">{item.approvalNotes || '—'}</td>
              <td><div className="review-actions"><button className="review-button review-approve" onClick={() => onStatus(item, 'approved')} type="button"><Icon name="check" size={14} /> Approve</button><button className="review-button review-reject" onClick={() => onStatus(item, 'rejected')} type="button">Request changes</button></div></td>
              <td><TableActions label={item.title} onDelete={() => onDelete('deliverable', item)} onEdit={() => onEdit('deliverable', item)} /></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function DeliverablesPage({ deliverables, projects, onCreate, onEdit, onDelete, onStatus }) {
  const [query, setQuery] = useState('')
  const [status, setStatus] = useState('all')
  const filtered = deliverables.filter((item) => `${item.title} ${item.description || ''} ${item.approvalNotes || ''}`.toLowerCase().includes(query.toLowerCase())
    && (status === 'all' || item.status === status))
  return (
    <div className="page-stack">
      <FilterBar onQuery={setQuery} placeholder="Search deliverables…" query={query}>
        <select aria-label="Filter deliverables by status" className="filter-select" onChange={(event) => setStatus(event.target.value)} value={status}>
          <option value="all">All statuses</option><option value="planned">Planned</option><option value="in_progress">In progress</option><option value="submitted">Submitted</option><option value="approved">Approved</option><option value="rejected">Needs changes</option><option value="delivered">Delivered</option>
        </select>
      </FilterBar>
      <section className="panel table-panel">
        <div className="panel-heading"><div><h3>All deliverables</h3><p>{filtered.length} deliverable{filtered.length === 1 ? '' : 's'} shown</p></div><button className="button button-primary button-small" disabled={!projects.length} onClick={() => onCreate('deliverable')} type="button"><Icon name="plus" size={15} /> New deliverable</button></div>
        {filtered.length ? <DeliverableTable deliverables={filtered} projects={projects} onDelete={onDelete} onEdit={onEdit} onStatus={onStatus} /> : <EmptyState icon="deliverables" title={deliverables.length ? 'No matching deliverables' : 'No deliverables yet'} description={deliverables.length ? 'Try another search or status filter.' : projects.length ? 'Add a deliverable to track work you’ll hand over.' : 'Create a project before adding deliverables.'} action={projects.length && !deliverables.length && <button className="button button-secondary" onClick={() => onCreate('deliverable')} type="button"><Icon name="plus" size={16} /> Add deliverable</button>} />}
      </section>
    </div>
  )
}

function RecordModal({ type, record, projects, onClose, onSubmit, busy }) {
  const isEditing = Boolean(record?.id)
  const config = {
    project: {
      title: isEditing ? 'Edit project' : 'Create project',
      description: 'Keep client details and important dates close at hand.',
      fields: [
        { name: 'name', label: 'Project name', required: true, placeholder: 'e.g. Website redesign' },
        { name: 'clientName', label: 'Client name', required: true, placeholder: 'e.g. Northstar Studio' },
        { name: 'clientEmail', label: 'Client email', type: 'email', placeholder: 'client@example.com' },
        { name: 'status', label: 'Status', type: 'select', options: [['active', 'Active'], ['in_progress', 'In progress'], ['on_hold', 'On hold'], ['completed', 'Completed']] },
        { name: 'startDate', label: 'Start date', type: 'date' },
        { name: 'dueDate', label: 'Due date', type: 'date' },
        { name: 'description', label: 'Description', type: 'textarea', wide: true, placeholder: 'What are you working on together?' },
      ],
      defaults: { status: 'active' },
    },
    task: {
      title: isEditing ? 'Edit task' : 'Create task',
      description: 'Make the next steps clear for everyone involved.',
      fields: [
        { name: 'title', label: 'Task title', required: true, placeholder: 'e.g. Draft homepage concepts' },
        { name: 'projectId', label: 'Project', type: 'select', required: true, options: projects.map((project) => [project.id, project.name]) },
        { name: 'status', label: 'Status', type: 'select', options: [['todo', 'To do'], ['in_progress', 'In progress'], ['done', 'Done']] },
        { name: 'priority', label: 'Priority', type: 'select', options: [['low', 'Low'], ['normal', 'Normal'], ['high', 'High'], ['urgent', 'Urgent']] },
        { name: 'assignedTo', label: 'Assigned to', placeholder: 'Name or email' },
        { name: 'dueDate', label: 'Due date', type: 'date' },
        { name: 'description', label: 'Description', type: 'textarea', wide: true, placeholder: 'Add helpful context…' },
      ],
      defaults: { status: 'todo', priority: 'normal' },
    },
    deliverable: {
      title: isEditing ? 'Edit deliverable' : 'Add deliverable',
      description: 'Track a piece of work your client is expecting.',
      fields: [
        { name: 'title', label: 'Deliverable name', required: true, placeholder: 'e.g. Final brand guidelines' },
        { name: 'projectId', label: 'Project', type: 'select', required: true, options: projects.map((project) => [project.id, project.name]) },
        { name: 'status', label: 'Status', type: 'select', options: [['planned', 'Planned'], ['in_progress', 'In progress'], ['submitted', 'Submitted'], ['approved', 'Approved'], ['rejected', 'Needs changes'], ['delivered', 'Delivered']] },
        { name: 'description', label: 'Description', type: 'textarea', wide: true, placeholder: 'What will be delivered?' },
        { name: 'approvalNotes', label: 'Approval notes', type: 'textarea', wide: true, placeholder: 'Feedback, approval details, or requested changes…' },
      ],
      defaults: { status: 'planned' },
    },
  }[type]
  const [values, setValues] = useState(() => Object.fromEntries(
    config.fields.map((field) => [field.name, record?.[field.name] ?? config.defaults[field.name] ?? '']),
  ))

  function change(name, value) {
    setValues((current) => ({ ...current, [name]: value }))
  }

  function submit(event) {
    event.preventDefault()
    onSubmit(values)
  }

  return (
    <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget && !busy) onClose() }}>
      <section aria-labelledby="modal-title" aria-modal="true" className="modal-card" role="dialog">
        <div className="modal-heading">
          <div><h2 id="modal-title">{config.title}</h2><p>{config.description}</p></div>
          <button aria-label="Close dialog" className="icon-button" disabled={busy} onClick={onClose} type="button"><Icon name="close" size={19} /></button>
        </div>
        <form className="record-form" onSubmit={submit}>
          <div className="form-grid">
            {config.fields.map((field) => (
              <label className={`form-field ${field.wide ? 'form-field-wide' : ''}`} key={field.name}>
                <span>{field.label}{field.required && <i> *</i>}</span>
                {field.type === 'textarea' ? (
                  <textarea maxLength={2000} onChange={(event) => change(field.name, event.target.value)} placeholder={field.placeholder} required={field.required} rows={3} value={values[field.name] || ''} />
                ) : field.type === 'select' ? (
                  <select onChange={(event) => change(field.name, event.target.value)} required={field.required} value={values[field.name] || ''}>
                    {field.name === 'projectId' && !values.projectId && <option value="">Choose a project</option>}
                    {field.options.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                  </select>
                ) : (
                  <input
                    maxLength={field.type === 'email' ? 254 : 160}
                    onChange={(event) => change(field.name, event.target.value)}
                    placeholder={field.placeholder}
                    required={field.required}
                    type={field.type || 'text'}
                    value={values[field.name] || ''}
                  />
                )}
              </label>
            ))}
          </div>
          <div className="modal-actions">
            <button className="button button-quiet" disabled={busy} onClick={onClose} type="button">Cancel</button>
            <button className="button button-primary" disabled={busy} type="submit">
              {busy ? <><span className="spinner spinner-light" /> Saving…</> : isEditing ? 'Save changes' : `Create ${type}`}
            </button>
          </div>
        </form>
      </section>
    </div>
  )
}

function pageTitle(page) {
  return {
    dashboard: ['Dashboard', 'A clear view of everything moving in your studio.'],
    projects: ['Projects', 'Manage client work from kickoff to handoff.'],
    project: ['Project details', 'Project plan and deliverables.'],
    tasks: ['Tasks', 'Keep the next actions visible and moving.'],
    deliverables: ['Deliverables', 'Track what’s being prepared, reviewed, and delivered.'],
  }[page]
}

function App() {
  const [token, setToken] = useState('')
  const [projects, setProjects] = useState([])
  const [tasks, setTasks] = useState([])
  const [deliverables, setDeliverables] = useState([])
  const [page, setPage] = useState('dashboard')
  const [selectedProjectId, setSelectedProjectId] = useState('')
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [connectionMessage, setConnectionMessage] = useState('')
  const [modal, setModal] = useState(null)
  const [toast, setToast] = useState('')
  const [refreshing, setRefreshing] = useState(false)

  function applyWorkspace(data) {
    setProjects(data.projects)
    setTasks(data.tasks)
    setDeliverables(data.deliverables)
  }

  function disconnect(message = '') {
    sessionStorage.removeItem(TOKEN_KEY)
    setToken('')
    setProjects([])
    setTasks([])
    setDeliverables([])
    setConnectionMessage(message)
  }

  function handleError(apiError) {
    if (apiError.status === 401) {
      disconnect('This access key is invalid or has expired. Enter a valid key to reconnect.')
      return
    }
    if (apiError.status === 503 && apiError.code === 'AUTH_NOT_CONFIGURED') {
      setConnectionMessage('The backend has no access key configured. Set MCP_BEARER_TOKEN in the server environment, then reconnect.')
      return
    }
    setError(apiError.message || 'Something went wrong. Please try again.')
  }

  async function connect(accessKey) {
    setConnectionMessage('')
    setError('')
    setBusy(true)
    try {
      const data = await loadWorkspace(accessKey)
      sessionStorage.setItem(TOKEN_KEY, accessKey)
      setToken(accessKey)
      applyWorkspace(data)
      setConnectionMessage('')
    } catch (apiError) {
      if (apiError.status === 503 && apiError.code === 'AUTH_NOT_CONFIGURED') {
        setConnectionMessage('The backend has no access key configured. Set MCP_BEARER_TOKEN in the server environment, then reconnect.')
      } else if (apiError.status === 401) {
        setConnectionMessage('That key was not accepted. Check it and try again.')
      } else {
        setConnectionMessage(apiError.message)
      }
    } finally {
      setBusy(false)
      setLoading(false)
    }
  }

  async function refreshData(currentToken = token, showSpinner = false) {
    if (!currentToken) return
    if (showSpinner) setRefreshing(true)
    setError('')
    try {
      applyWorkspace(await loadWorkspace(currentToken))
      return true
    } catch (apiError) {
      handleError(apiError)
      return false
    } finally {
      setRefreshing(false)
      setLoading(false)
    }
  }

  useEffect(() => {
    const savedToken = sessionStorage.getItem(TOKEN_KEY)
    if (savedToken) {
      setToken(savedToken)
      void refreshData(savedToken, true)
    } else {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    if (!toast) return undefined
    const timeout = window.setTimeout(() => setToast(''), 3200)
    return () => window.clearTimeout(timeout)
  }, [toast])

  async function runMutation(action, successMessage, afterSuccess) {
    setBusy(true)
    setError('')
    try {
      await action()
      if (!(await refreshData(token))) return
      setModal(null)
      if (afterSuccess) afterSuccess()
      setToast(successMessage)
    } catch (apiError) {
      handleError(apiError)
    } finally {
      setBusy(false)
    }
  }

  function openCreate(type, preset = {}) {
    setModal({ type, record: preset })
  }

  function openEdit(type, record) {
    setModal({ type, record })
  }

  function openProject(projectId) {
    setSelectedProjectId(projectId)
    setPage('project')
  }

  function removeRecord(type, record) {
    const label = type === 'project' ? 'project' : type
    if (!window.confirm(`Delete “${record.name || record.title}”? This cannot be undone.`)) return
    void runMutation(
      () => apiRequest(`/api/${type === 'project' ? 'projects' : type === 'task' ? 'tasks' : 'deliverables'}/${record.id}`, token, { method: 'DELETE' }),
      `${humanize(label)} deleted.`,
      type === 'project' && page === 'project' ? () => setPage('projects') : undefined,
    )
  }

  function saveRecord(values) {
    if (!modal) return
    const { type, record } = modal
    const collection = type === 'project' ? 'projects' : type === 'task' ? 'tasks' : 'deliverables'
    const isEditing = Boolean(record.id)
    void runMutation(
      () => apiRequest(`/api/${collection}${isEditing ? `/${record.id}` : ''}`, token, { method: isEditing ? 'PUT' : 'POST', body: values }),
      `${humanize(type)} ${isEditing ? 'updated' : 'created'}.`,
    )
  }

  function updateTaskStatus(task, status) {
    void runMutation(() => apiRequest(`/api/tasks/${task.id}`, token, { method: 'PUT', body: { status } }), 'Task status updated.')
  }

  function updateDeliverableStatus(item, status) {
    void runMutation(() => apiRequest(`/api/deliverables/${item.id}`, token, { method: 'PUT', body: { status } }), status === 'approved' ? 'Deliverable approved.' : 'Changes requested.')
  }

  function navigate(nextPage) {
    setPage(nextPage)
    setError('')
  }

  if (loading) {
    return <main className="access-screen"><Spinner label="Connecting to ClientFlow" /></main>
  }

  if (!token) {
    return <AccessScreen busy={busy} message={connectionMessage} onConnect={connect} />
  }

  const currentProject = projects.find((project) => project.id === selectedProjectId)
  const [title, subtitle] = pageTitle(page)
  const addAction = page === 'tasks'
    ? { label: 'New task', type: 'task' }
    : page === 'deliverables'
      ? { label: 'New deliverable', type: 'deliverable' }
      : page === 'project'
        ? { label: 'Add task', type: 'task', preset: { projectId: selectedProjectId } }
        : { label: 'New project', type: 'project' }

  return (
    <div className="app-shell">
      <Sidebar onDisconnect={() => disconnect()} onNavigate={navigate} page={page} />
      <main className="main-area">
        <header className="topbar">
          <div className="topbar-title">
            <p className="breadcrumb">ClientFlow <Icon name="chevron" size={13} /> Workspace</p>
            <h1>{title}</h1>
            <p>{subtitle}</p>
          </div>
          <div className="topbar-actions">
            <button aria-label="Refresh workspace data" className={`icon-button refresh-button ${refreshing ? 'is-spinning' : ''}`} disabled={refreshing} onClick={() => void refreshData(token, true)} type="button"><Icon name="clock" size={17} /></button>
            <button className="button button-primary topbar-create" onClick={() => openCreate(addAction.type, addAction.preset)} type="button"><Icon name="plus" size={17} /> {addAction.label}</button>
            <span className="topbar-avatar" title="Connected workspace">CF</span>
          </div>
        </header>

        <div className="page-content">
          {error && <div className="error-banner" role="alert"><Icon name="alert" size={17} /><span>{error}</span><button aria-label="Dismiss error" onClick={() => setError('')} type="button"><Icon name="close" size={16} /></button></div>}
          {page === 'dashboard' && <DashboardPage deliverables={deliverables} onCreate={openCreate} onOpenProject={openProject} projects={projects} tasks={tasks} />}
          {page === 'projects' && <ProjectsPage onCreate={openCreate} onDelete={(record) => removeRecord('project', record)} onEdit={(record) => openEdit('project', record)} onOpen={openProject} projects={projects} tasks={tasks} />}
          {page === 'project' && (
            <ProjectDetailsPage
              deliverables={deliverables}
              onBack={() => navigate('projects')}
              onCreate={openCreate}
              onDelete={(record) => removeRecord('project', record)}
              onDeleteRecord={removeRecord}
              onDeliverableStatus={updateDeliverableStatus}
              onEdit={(record) => openEdit('project', record)}
              onEditRecord={openEdit}
              onTaskStatus={updateTaskStatus}
              project={currentProject}
              projects={projects}
              tasks={tasks}
            />
          )}
          {page === 'tasks' && <TasksPage onCreate={openCreate} onDelete={removeRecord} onEdit={openEdit} onStatus={updateTaskStatus} projects={projects} tasks={tasks} />}
          {page === 'deliverables' && <DeliverablesPage deliverables={deliverables} onCreate={openCreate} onDelete={removeRecord} onEdit={openEdit} onStatus={updateDeliverableStatus} projects={projects} />}
        </div>
        <footer className="main-footer"><span>ClientFlow</span><span>Built for thoughtful client work</span></footer>
      </main>

      {modal && <RecordModal busy={busy} key={`${modal.type}-${modal.record.id || 'new'}`} onClose={() => setModal(null)} onSubmit={saveRecord} projects={projects} record={modal.record} type={modal.type} />}
      {toast && <div className="toast-message" role="status"><span className="toast-check"><Icon name="check" size={16} /></span>{toast}</div>}
    </div>
  )
}

export default App
