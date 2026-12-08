import { useEffect, useState } from "react";
import {
  ArrowDown,
  ArrowRight,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  FolderKanban,
  ListTodo,
  MessageCircle,
  Pencil,
  Plus,
  Search,
  Sparkles,
  Trash2,
  UsersRound,
  UserRound,
} from "lucide-react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  createProject,
  createTask,
  createTeam,
  createUser,
  deleteProject,
  deleteTask,
  deleteTeam,
  deleteUser,
  getDashboard,
  getTaskComments,
  getProjects,
  getTaskReportUrl,
  getTasks,
  getTeams,
  getUsers,
  addTaskComment,
  summarizeTaskDescription,
  updateProject,
  updateTask,
  updateTeam,
  updateUser,
} from "../lib/api.js";
import {
  createUserSchema,
  projectSchema,
  taskSchema,
  teamSchema,
  updateUserSchema,
} from "../lib/managementSchemas.js";
import { ActivityFeed } from "./RealtimeActivity.jsx";

const pageSize = 10;
const taskStatuses = ["Pending", "In Progress", "In Review", "Completed"];
const projectStatuses = ["Planning", "Active", "On Hold", "Completed"];
const priorities = ["Low", "Medium", "High"];
const fieldClass = "mt-1.5 block w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-normal text-slate-800 outline-none transition focus:border-brand-500 focus:ring-2 focus:ring-brand-100";
const labelClass = "block text-sm font-semibold text-slate-700";

function PageHeading({ eyebrow = "Workspace", title, description, action }) {
  return (
    <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
      <div>
        <p className="text-xs font-bold uppercase tracking-[0.16em] text-brand-700">{eyebrow}</p>
        <h1 className="mt-2 font-display text-3xl font-bold tracking-tight text-ink sm:text-4xl">{title}</h1>
        <p className="mt-2 max-w-2xl text-sm text-slate-500">{description}</p>
      </div>
      {action}
    </div>
  );
}
function Alert({ children, kind = "error" }) {
  if (!children) return null;
  const styles = kind === "success"
    ? "border-emerald-100 bg-emerald-50 text-emerald-800"
    : "border-rose-100 bg-rose-50 text-rose-700";
  return <p className={`mb-4 rounded-xl border px-4 py-3 text-sm ${styles}`} role={kind === "error" ? "alert" : "status"}>{children}</p>;
}

function FieldError({ error }) {
  return error ? <span className="mt-1 block text-xs font-normal text-rose-700">{error.message}</span> : null;
}

function Modal({ title, onClose, children }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/40 p-4" role="presentation" onMouseDown={(event) => {
      if (event.target === event.currentTarget) onClose();
    }}>
      <section className="my-auto max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-5 shadow-2xl sm:p-7" role="dialog" aria-modal="true" aria-label={title}>
        <div className="mb-5 flex items-start justify-between gap-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.14em] text-brand-700">Workspace management</p>
            <h2 className="mt-1 font-display text-xl font-bold text-ink">{title}</h2>
          </div>
          <button type="button" className="rounded-lg px-2 py-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700" onClick={onClose} aria-label="Close dialog">✕</button>
        </div>
        {children}
      </section>
    </div>
  );
}

function Pagination({ value, onChange }) {
  if (!value || value.totalPages < 2) {
    return <p className="text-xs text-slate-500">{value?.total || 0} result{value?.total === 1 ? "" : "s"}</p>;
  }
  return (
    <div className="flex items-center justify-between gap-3 border-t border-slate-100 px-4 py-3">
      <span className="text-xs text-slate-500">{value.total} results · Page {value.page} of {value.totalPages}</span>
      <div className="flex gap-2">
        <button type="button" className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600 disabled:opacity-40" disabled={value.page <= 1} onClick={() => onChange(value.page - 1)}><ChevronLeft size={14} /> Previous</button>
        <button type="button" className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600 disabled:opacity-40" disabled={value.page >= value.totalPages} onClick={() => onChange(value.page + 1)}>Next <ChevronRight size={14} /></button>
      </div>
    </div>
  );
}

function SearchBox({ value, onChange, placeholder = "Search..." }) {
  return (
    <label className="relative block min-w-[220px] flex-1">
      <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
      <input className={`${fieldClass} mt-0 pl-9`} type="search" value={value} onChange={(event) => onChange(event.target.value)} placeholder={placeholder} />
    </label>
  );
}

function EmptyState({ icon: Icon = ListTodo, title, description }) {
  return (
    <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-5 py-12 text-center">
      <Icon size={28} className="mx-auto text-brand-600" />
      <p className="mt-3 text-sm font-semibold text-slate-700">{title}</p>
      <p className="mx-auto mt-1 max-w-md text-sm text-slate-500">{description}</p>
    </div>
  );
}

function MetricCard({ label, value, icon: Icon, tone = "brand" }) {
  const iconTone = tone === "rose" ? "bg-rose-50 text-rose-600" : tone === "amber" ? "bg-amber-50 text-amber-700" : "bg-brand-50 text-brand-700";
  return (
    <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm font-medium text-slate-500">{label}</p>
        <span className={`grid size-9 place-items-center rounded-xl ${iconTone}`}><Icon size={17} /></span>
      </div>
      <p className="mt-4 font-display text-3xl font-bold text-ink">{value}</p>
    </article>
  );
}

export function DashboardPage({ user, activities = [], activitiesLoading = false, isLive = false }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    getDashboard()
      .then((result) => {
        if (active) setData(result);
      })
      .catch((requestError) => {
        if (active) setError(requestError.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, []);

  const stats = data ? [
    { label: user?.role === "Employee" ? "People in your teams" : "Users", value: data.users.total, icon: UserRound },
    { label: "Active users", value: data.users.active, icon: CheckCircle2 },
    { label: "Teams", value: data.teams.total, icon: UsersRound },
    { label: "Projects", value: data.projects.total, icon: FolderKanban },
    { label: "Active projects", value: data.projects.active, icon: ArrowRight },
    { label: "Completed projects", value: data.projects.completed, icon: CheckCircle2 },
    { label: "Assigned to you", value: data.tasks.assigned, icon: ListTodo },
    { label: "Overdue tasks", value: data.tasks.overdue, icon: ArrowDown, tone: "rose" },
  ] : [];

  return (
    <>
      <PageHeading
        title={`Good morning${user?.fullName ? `, ${user.fullName.split(" ")[0]}` : ""}.`}
        description="A live view of the people, projects, and work you can access."
      />
      <Alert>{error}</Alert>
      {loading ? <p className="py-10 text-center text-sm text-slate-500" role="status">Loading dashboard…</p> : data && (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {stats.map((item) => <MetricCard key={item.label} {...item} />)}
          </div>
          <div className="mt-6 grid gap-6 xl:grid-cols-[0.8fr_1.2fr]">
            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <h2 className="font-display text-lg font-bold text-ink">Task status</h2>
              <p className="mt-1 text-sm text-slate-500">{data.tasks.total} visible tasks across your workspace.</p>
              <div className="mt-5 space-y-4">
                {taskStatuses.map((status) => {
                  const count = data.tasks.byStatus[status] || 0;
                  const percent = data.tasks.total ? Math.round((count / data.tasks.total) * 100) : 0;
                  return (
                    <div key={status}>
                      <div className="mb-1.5 flex justify-between text-xs"><span className="font-medium text-slate-700">{status}</span><span className="text-slate-500">{count}</span></div>
                      <div className="h-2 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-brand-600 transition-all" style={{ width: `${percent}%` }} /></div>
                    </div>
                  );
                })}
              </div>
            </section>
            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between gap-3">
                <div><h2 className="font-display text-lg font-bold text-ink">Project progress</h2><p className="mt-1 text-sm text-slate-500">Completion is calculated from finished tasks.</p></div>
                <FolderKanban size={18} className="text-brand-600" />
              </div>
              {data.projectProgress.length ? (
                <div className="mt-4 divide-y divide-slate-100">
                  {data.projectProgress.map((project) => (
                    <div key={project.id} className="py-3">
                      <div className="flex items-center justify-between gap-3"><p className="truncate text-sm font-semibold text-slate-800">{project.name}</p><span className="text-xs font-semibold text-brand-700">{project.progress.percent}%</span></div>
                      <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-brand-600" style={{ width: `${project.progress.percent}%` }} /></div>
                      <p className="mt-1 text-xs text-slate-500">{project.progress.completed} of {project.progress.total} tasks complete · {project.status}</p>
                    </div>
                  ))}
                </div>
              ) : <p className="py-8 text-center text-sm text-slate-500">No projects are available in your view yet.</p>}
            </section>
          </div>
          <div className="mt-6">
            <ActivityFeed activities={activities} isLoading={activitiesLoading} isConnected={isLive} />
          </div>
        </>
      )}
    </>
  );
}

export function UsersPage({ user }) {
  const [items, setItems] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [search, setSearch] = useState("");
  const [role, setRole] = useState("");
  const [active, setActive] = useState("");
  const [page, setPage] = useState(1);
  const [revision, setRevision] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingUser, setEditingUser] = useState(null);
  const form = useForm({
    resolver: zodResolver(editingUser ? updateUserSchema : createUserSchema),
    defaultValues: { fullName: "", email: "", role: "Employee", isActive: true, password: "" },
  });

  useEffect(() => {
    let mounted = true;
    const params = { page, limit: pageSize };
    if (search.trim()) params.q = search.trim();
    if (role) params.role = role;
    if (active) params.active = active;
    setLoading(true);
    setError("");
    getUsers(params)
      .then((result) => {
        if (!mounted) return;
        setItems(result.items);
        setPagination(result.pagination);
      })
      .catch((requestError) => {
        if (mounted) setError(requestError.message);
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });
    return () => { mounted = false; };
  }, [search, role, active, page, revision]);

  function openForm(member = null) {
    setEditingUser(member);
    form.reset(member
      ? { fullName: member.fullName, email: member.email, role: member.role, isActive: member.isActive, password: "" }
      : { fullName: "", email: "", role: "Employee", isActive: true, password: "" });
    setError("");
    setDialogOpen(true);
  }

  async function submitUser(values) {
    setError("");
    setNotice("");
    try {
      if (editingUser) {
        const updates = { ...values };
        if (!updates.password) delete updates.password;
        await updateUser(editingUser.id, updates);
        setNotice("User details updated.");
      } else {
        await createUser(values);
        setNotice("User created.");
      }
      setDialogOpen(false);
      setRevision((value) => value + 1);
    } catch (requestError) {
      setError(requestError.message);
    }
  }

  async function toggleActive(member) {
    setError("");
    setNotice("");
    try {
      await updateUser(member.id, {
        fullName: member.fullName,
        email: member.email,
        role: member.role,
        isActive: !member.isActive,
        password: "",
      });
      setNotice(`${member.fullName} ${member.isActive ? "deactivated" : "activated"}.`);
      setRevision((value) => value + 1);
    } catch (requestError) {
      setError(requestError.message);
    }
  }

  async function removeUser(member) {
    if (!window.confirm(`Delete ${member.fullName}? Accounts connected to teams, projects, or tasks must be deactivated instead.`)) return;
    setError("");
    setNotice("");
    try {
      await deleteUser(member.id);
      setNotice("User deleted.");
      setRevision((value) => value + 1);
    } catch (requestError) {
      setError(requestError.message);
    }
  }

  return (
    <>
      <PageHeading
        title="User management"
        description="Create accounts, assign roles, and control access to this workspace."
        action={<button type="button" onClick={() => openForm()} className="inline-flex items-center gap-2 rounded-xl bg-brand-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-brand-800"><Plus size={16} /> Add user</button>}
      />
      <Alert>{error}</Alert>
      <Alert kind="success">{notice}</Alert>
      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-wrap gap-3 border-b border-slate-100 p-4">
          <SearchBox value={search} onChange={(value) => { setSearch(value); setPage(1); }} placeholder="Search name or email" />
          <select className={fieldClass + " mt-0 w-auto min-w-36"} value={role} onChange={(event) => { setRole(event.target.value); setPage(1); }} aria-label="Filter by role">
            <option value="">All roles</option><option>Admin</option><option>Manager</option><option>Employee</option>
          </select>
          <select className={fieldClass + " mt-0 w-auto min-w-36"} value={active} onChange={(event) => { setActive(event.target.value); setPage(1); }} aria-label="Filter by account state">
            <option value="">All states</option><option value="true">Active</option><option value="false">Inactive</option>
          </select>
        </div>
        {loading ? <p className="px-5 py-10 text-center text-sm text-slate-500" role="status">Loading users…</p> : items.length ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500"><tr><th className="px-5 py-3">User</th><th className="px-4 py-3">Role</th><th className="px-4 py-3">Status</th><th className="px-5 py-3 text-right">Actions</th></tr></thead>
              <tbody className="divide-y divide-slate-100">
                {items.map((member) => (
                  <tr key={member.id}>
                    <td className="px-5 py-4"><p className="font-semibold text-slate-800">{member.fullName}</p><p className="mt-1 text-xs text-slate-500">{member.email}</p></td>
                    <td className="px-4 py-4"><span className="rounded-full bg-brand-50 px-2.5 py-1 text-xs font-semibold text-brand-800">{member.role}</span></td>
                    <td className="px-4 py-4"><span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${member.isActive ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-500"}`}>{member.isActive ? "Active" : "Inactive"}</span></td>
                    <td className="px-5 py-4"><div className="flex justify-end gap-2">
                      <button type="button" onClick={() => openForm(member)} className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"><Pencil size={13} className="mr-1 inline" /> Edit</button>
                      <button type="button" disabled={member.id === user.id} onClick={() => void toggleActive(member)} className="rounded-lg border border-amber-200 px-3 py-2 text-xs font-semibold text-amber-800 hover:bg-amber-50 disabled:opacity-40">{member.isActive ? "Deactivate" : "Activate"}</button>
                      <button type="button" disabled={member.id === user.id} onClick={() => void removeUser(member)} className="rounded-lg border border-rose-200 px-3 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-50 disabled:opacity-40"><Trash2 size={13} className="mr-1 inline" /> Delete</button>
                    </div></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : !error && <EmptyState icon={UsersRound} title="No users found" description="Adjust your search or create the first user account." />}
        <Pagination value={pagination} onChange={setPage} />
      </section>
      {dialogOpen && (
        <Modal title={editingUser ? "Edit user" : "Create user"} onClose={() => setDialogOpen(false)}>
          <form className="space-y-4" onSubmit={form.handleSubmit(submitUser)}>
            <label className={labelClass}>Full name<input className={fieldClass} {...form.register("fullName")} /> <FieldError error={form.formState.errors.fullName} /></label>
            <label className={labelClass}>Email<input className={fieldClass} type="email" autoComplete="email" {...form.register("email")} /> <FieldError error={form.formState.errors.email} /></label>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className={labelClass}>Role<select className={fieldClass} {...form.register("role")}><option>Admin</option><option>Manager</option><option>Employee</option></select><FieldError error={form.formState.errors.role} /></label>
              <label className={labelClass}>Account status<select className={fieldClass} {...form.register("isActive", { setValueAs: (value) => value === "true" })}><option value="true">Active</option><option value="false">Inactive</option></select></label>
            </div>
            <label className={labelClass}>Password<input className={fieldClass} type="password" autoComplete="new-password" {...form.register("password")} placeholder={editingUser ? "Leave blank to keep current password" : "At least 8 characters"} /><FieldError error={form.formState.errors.password} /></label>
            <Alert>{error}</Alert>
            <div className="flex justify-end gap-3 pt-2">
              <button type="button" className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-600" onClick={() => setDialogOpen(false)}>Cancel</button>
              <button type="submit" disabled={form.formState.isSubmitting} className="rounded-xl bg-brand-700 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50">{form.formState.isSubmitting ? "Saving…" : editingUser ? "Save changes" : "Create user"}</button>
            </div>
          </form>
        </Modal>
      )}
    </>
  );
}

export function TeamsPage({ user }) {
  const [items, setItems] = useState([]);
  const [managers, setManagers] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [revision, setRevision] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingTeam, setEditingTeam] = useState(null);
  const form = useForm({
    resolver: zodResolver(teamSchema),
    defaultValues: { name: "", description: "", leaderId: "", memberIds: [] },
  });

  useEffect(() => {
    let mounted = true;
    const params = { page, limit: pageSize };
    if (search.trim()) params.q = search.trim();
    setLoading(true);
    setError("");
    const teamRequest = getTeams(params);
    const optionRequest = user.role === "Admin"
      ? Promise.all([
        getUsers({ role: "Manager", active: "true", limit: 100 }),
        getUsers({ role: "Employee", active: "true", limit: 100 }),
      ])
      : Promise.resolve(null);
    Promise.all([teamRequest, optionRequest])
      .then(([result, options]) => {
        if (!mounted) return;
        setItems(result.items);
        setPagination(result.pagination);
        if (options) {
          setManagers(options[0].items);
          setEmployees(options[1].items);
        }
      })
      .catch((requestError) => {
        if (mounted) setError(requestError.message);
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });
    return () => { mounted = false; };
  }, [user.role, search, page, revision]);

  function openForm(team = null) {
    setEditingTeam(team);
    form.reset(team ? {
      name: team.name,
      description: team.description || "",
      leaderId: team.leader?.id || team.leader || "",
      memberIds: team.members.map((member) => member.id || member),
    } : { name: "", description: "", leaderId: "", memberIds: [] });
    setError("");
    setDialogOpen(true);
  }

  async function submitTeam(values) {
    setError("");
    setNotice("");
    try {
      if (editingTeam) {
        await updateTeam(editingTeam.id, values);
        setNotice("Team updated.");
      } else {
        await createTeam(values);
        setNotice("Team created.");
      }
      setDialogOpen(false);
      setRevision((value) => value + 1);
    } catch (requestError) {
      setError(requestError.message);
    }
  }

  async function removeTeam(team) {
    if (!window.confirm(`Delete the ${team.name} team? Teams linked to projects or tasks cannot be deleted.`)) return;
    setError("");
    setNotice("");
    try {
      await deleteTeam(team.id);
      setNotice("Team deleted.");
      setRevision((value) => value + 1);
    } catch (requestError) {
      setError(requestError.message);
    }
  }

  const canManage = user.role === "Admin";
  return (
    <>
      <PageHeading
        title="Teams"
        description={canManage ? "Build teams, appoint a Manager as leader, and add employees." : "Review the teams you lead or belong to."}
        action={canManage && <button type="button" onClick={() => openForm()} className="inline-flex items-center gap-2 rounded-xl bg-brand-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-brand-800"><Plus size={16} /> Create team</button>}
      />
      <Alert>{error}</Alert>
      <Alert kind="success">{notice}</Alert>
      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-100 p-4"><SearchBox value={search} onChange={(value) => { setSearch(value); setPage(1); }} placeholder="Search teams" /></div>
        {loading ? <p className="px-5 py-10 text-center text-sm text-slate-500" role="status">Loading teams…</p> : items.length ? (
          <div className="grid gap-4 p-4 md:grid-cols-2">
            {items.map((team) => (
              <article key={team.id} className="rounded-xl border border-slate-200 p-4">
                <div className="flex items-start justify-between gap-3">
                  <div><h2 className="font-display text-lg font-bold text-ink">{team.name}</h2><p className="mt-1 text-sm text-slate-500">{team.description || "No description"}</p></div>
                  {canManage && <div className="flex gap-1">
                    <button type="button" onClick={() => openForm(team)} className="rounded-lg p-2 text-slate-500 hover:bg-slate-100" aria-label={`Edit ${team.name}`}><Pencil size={15} /></button>
                    <button type="button" onClick={() => void removeTeam(team)} className="rounded-lg p-2 text-rose-600 hover:bg-rose-50" aria-label={`Delete ${team.name}`}><Trash2 size={15} /></button>
                  </div>}
                </div>
                <div className="mt-4 rounded-lg bg-brand-50/70 px-3 py-2.5">
                  <p className="text-[11px] font-bold uppercase tracking-wide text-brand-700">Team leader</p>
                  <p className="mt-1 text-sm font-semibold text-slate-800">{team.leader?.fullName || "No leader"}</p>
                  {team.leader?.email && <p className="text-xs text-slate-500">{team.leader.email}</p>}
                </div>
                <div className="mt-4">
                  <p className="text-xs font-bold uppercase tracking-wide text-slate-500">Employees · {team.members.length}</p>
                  {team.members.length ? <div className="mt-2 flex flex-wrap gap-2">{team.members.map((member) => <span key={member.id || member} className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700">{member.fullName || "Member"}</span>)}</div> : <p className="mt-2 text-sm text-slate-500">No employees assigned yet.</p>}
                </div>
              </article>
            ))}
          </div>
        ) : !error && <div className="p-4"><EmptyState icon={UsersRound} title="No teams yet" description={canManage ? "Create your first team to connect employees to projects." : "You are not assigned to a team yet."} /></div>}
        <Pagination value={pagination} onChange={setPage} />
      </section>
      {dialogOpen && (
        <Modal title={editingTeam ? "Edit team" : "Create team"} onClose={() => setDialogOpen(false)}>
          <form className="space-y-4" onSubmit={form.handleSubmit(submitTeam)}>
            <label className={labelClass}>Team name<input className={fieldClass} {...form.register("name")} /><FieldError error={form.formState.errors.name} /></label>
            <label className={labelClass}>Description<textarea className={fieldClass} rows={3} {...form.register("description")} /><FieldError error={form.formState.errors.description} /></label>
            <label className={labelClass}>Team leader
              <select className={fieldClass} {...form.register("leaderId")}><option value="">Select a Manager</option>{managers.map((manager) => <option key={manager.id} value={manager.id}>{manager.fullName} · {manager.email}</option>)}</select>
              <FieldError error={form.formState.errors.leaderId} />
            </label>
            <fieldset>
              <legend className={labelClass}>Employees</legend>
              <div className="mt-2 max-h-48 space-y-2 overflow-y-auto rounded-xl border border-slate-200 p-3">
                {employees.length ? employees.map((employee) => (
                  <label key={employee.id} className="flex items-center gap-2 text-sm text-slate-700">
                    <input type="checkbox" value={employee.id} className="size-4 accent-brand-700" {...form.register("memberIds")} />
                    <span>{employee.fullName}<span className="ml-1 text-xs text-slate-400">{employee.email}</span></span>
                  </label>
                )) : <p className="text-sm text-slate-500">Create active Employee accounts before adding team members.</p>}
              </div>
              <FieldError error={form.formState.errors.memberIds} />
            </fieldset>
            <Alert>{error}</Alert>
            <div className="flex justify-end gap-3 pt-2">
              <button type="button" className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-600" onClick={() => setDialogOpen(false)}>Cancel</button>
              <button type="submit" disabled={form.formState.isSubmitting} className="rounded-xl bg-brand-700 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50">{form.formState.isSubmitting ? "Saving…" : editingTeam ? "Save team" : "Create team"}</button>
            </div>
          </form>
        </Modal>
      )}
    </>
  );
}

export function ProjectsPage({ user }) {
  const [items, setItems] = useState([]);
  const [managers, setManagers] = useState([]);
  const [teams, setTeams] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [page, setPage] = useState(1);
  const [revision, setRevision] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingProject, setEditingProject] = useState(null);
  const form = useForm({
    resolver: zodResolver(projectSchema),
    defaultValues: {
      name: "",
      description: "",
      startDate: new Date().toISOString().slice(0, 10),
      endDate: "",
      managerId: user.id,
      teamIds: [],
      status: "Planning",
    },
  });

  useEffect(() => {
    let mounted = true;
    const params = { page, limit: pageSize };
    if (search.trim()) params.q = search.trim();
    if (statusFilter) params.status = statusFilter;
    setLoading(true);
    setError("");
    const requests = [
      getProjects(params),
      getTeams({ page: 1, limit: 100 }),
      user.role === "Admin"
        ? getUsers({ role: "Manager", active: "true", limit: 100 })
        : Promise.resolve(null),
    ];
    Promise.all(requests)
      .then(([projects, teamResult, managerResult]) => {
        if (!mounted) return;
        setItems(projects.items);
        setPagination(projects.pagination);
        setTeams(teamResult.items);
        if (managerResult) setManagers(managerResult.items);
      })
      .catch((requestError) => {
        if (mounted) setError(requestError.message);
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });
    return () => { mounted = false; };
  }, [user.id, user.role, search, statusFilter, page, revision]);

  function openForm(project = null) {
    setEditingProject(project);
    form.reset(project ? {
      name: project.name,
      description: project.description || "",
      startDate: project.startDate,
      endDate: project.endDate || "",
      managerId: project.manager?.id || user.id,
      teamIds: project.teams.map((team) => team.id || team),
      status: project.status,
    } : {
      name: "",
      description: "",
      startDate: new Date().toISOString().slice(0, 10),
      endDate: "",
      managerId: user.id,
      teamIds: [],
      status: "Planning",
    });
    setError("");
    setDialogOpen(true);
  }

  async function submitProject(values) {
    setError("");
    setNotice("");
    try {
      if (editingProject) {
        await updateProject(editingProject.id, values);
        setNotice("Project updated.");
      } else {
        await createProject(values);
        setNotice("Project created.");
      }
      setDialogOpen(false);
      setRevision((value) => value + 1);
    } catch (requestError) {
      setError(requestError.message);
    }
  }

  async function removeProject(project) {
    if (!window.confirm(`Delete "${project.name}"? Projects with tasks must be cleared first.`)) return;
    setError("");
    setNotice("");
    try {
      await deleteProject(project.id);
      setNotice("Project deleted.");
      setRevision((value) => value + 1);
    } catch (requestError) {
      setError(requestError.message);
    }
  }

  const canManage = ["Admin", "Manager"].includes(user.role);
  return (
    <>
      <PageHeading
        title="Projects"
        description="Plan work, connect teams, and track progress from completed tasks."
        action={canManage && <button type="button" onClick={() => openForm()} className="inline-flex items-center gap-2 rounded-xl bg-brand-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-brand-800"><Plus size={16} /> New project</button>}
      />
      <Alert>{error}</Alert>
      <Alert kind="success">{notice}</Alert>
      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-wrap gap-3 border-b border-slate-100 p-4">
          <SearchBox value={search} onChange={(value) => { setSearch(value); setPage(1); }} placeholder="Search projects" />
          <select className={fieldClass + " mt-0 w-auto min-w-40"} value={statusFilter} onChange={(event) => { setStatusFilter(event.target.value); setPage(1); }} aria-label="Filter projects by status">
            <option value="">All statuses</option>{projectStatuses.map((status) => <option key={status}>{status}</option>)}
          </select>
        </div>
        {loading ? <p className="px-5 py-10 text-center text-sm text-slate-500" role="status">Loading projects…</p> : items.length ? (
          <div className="grid gap-4 p-4 lg:grid-cols-2">
            {items.map((project) => (
              <article key={project.id} className="rounded-xl border border-slate-200 p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0"><h2 className="truncate font-display text-lg font-bold text-ink">{project.name}</h2><p className="mt-1 text-sm text-slate-500">{project.description || "No description"}</p></div>
                  {canManage && <div className="flex shrink-0 gap-1">
                    <button type="button" onClick={() => openForm(project)} className="rounded-lg p-2 text-slate-500 hover:bg-slate-100" aria-label={`Edit ${project.name}`}><Pencil size={15} /></button>
                    <button type="button" onClick={() => void removeProject(project)} className="rounded-lg p-2 text-rose-600 hover:bg-rose-50" aria-label={`Delete ${project.name}`}><Trash2 size={15} /></button>
                  </div>}
                </div>
                <div className="mt-4 flex flex-wrap items-center gap-2 text-xs">
                  <span className="rounded-full bg-brand-50 px-2.5 py-1 font-semibold text-brand-800">{project.status}</span>
                  <span className="text-slate-500">{project.startDate}{project.endDate ? ` – ${project.endDate}` : ""}</span>
                </div>
                <div className="mt-4">
                  <div className="flex justify-between gap-3 text-xs"><span className="font-semibold text-slate-700">Task progress</span><span className="text-slate-500">{project.progress.completed}/{project.progress.total} · {project.progress.percent}%</span></div>
                  <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-brand-600" style={{ width: `${project.progress.percent}%` }} /></div>
                </div>
                <div className="mt-4 flex flex-wrap justify-between gap-3 border-t border-slate-100 pt-3">
                  <p className="text-xs text-slate-500">Manager: <span className="font-medium text-slate-700">{project.manager?.name || "Unassigned"}</span></p>
                  <p className="text-xs text-slate-500">Teams: {project.teams.length ? project.teams.map((team) => team.name || "Team").join(", ") : "None"}</p>
                </div>
              </article>
            ))}
          </div>
        ) : !error && <div className="p-4"><EmptyState icon={FolderKanban} title="No projects found" description={canManage ? "Create a project and assign its manager and teams." : "Projects assigned to your teams will appear here."} /></div>}
        <Pagination value={pagination} onChange={setPage} />
      </section>
      {dialogOpen && (
        <Modal title={editingProject ? "Edit project" : "Create project"} onClose={() => setDialogOpen(false)}>
          <form className="space-y-4" onSubmit={form.handleSubmit(submitProject)}>
            <label className={labelClass}>Project name<input className={fieldClass} {...form.register("name")} /><FieldError error={form.formState.errors.name} /></label>
            <label className={labelClass}>Description<textarea className={fieldClass} rows={3} {...form.register("description")} /><FieldError error={form.formState.errors.description} /></label>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className={labelClass}>Start date<input className={fieldClass} type="date" {...form.register("startDate")} /><FieldError error={form.formState.errors.startDate} /></label>
              <label className={labelClass}>End date<input className={fieldClass} type="date" {...form.register("endDate")} /><FieldError error={form.formState.errors.endDate} /></label>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              {user.role === "Admin" ? (
                <label className={labelClass}>Project manager<select className={fieldClass} {...form.register("managerId")}><option value="">Choose a Manager</option>{managers.map((manager) => <option key={manager.id} value={manager.id}>{manager.fullName}</option>)}</select><FieldError error={form.formState.errors.managerId} /></label>
              ) : <div className={labelClass}>Project manager<div className={`${fieldClass} bg-slate-50`}>{user.fullName} (you)</div></div>}
              <label className={labelClass}>Status<select className={fieldClass} {...form.register("status")}>{projectStatuses.map((status) => <option key={status}>{status}</option>)}</select></label>
            </div>
            <fieldset>
              <legend className={labelClass}>Project teams</legend>
              <div className="mt-2 max-h-40 space-y-2 overflow-y-auto rounded-xl border border-slate-200 p-3">
                {teams.length ? teams.map((team) => <label key={team.id} className="flex items-center gap-2 text-sm text-slate-700"><input type="checkbox" value={team.id} className="size-4 accent-brand-700" {...form.register("teamIds")} />{team.name}</label>) : <p className="text-sm text-slate-500">Create or join a team first.</p>}
              </div>
              <FieldError error={form.formState.errors.teamIds} />
            </fieldset>
            <Alert>{error}</Alert>
            <div className="flex justify-end gap-3 pt-2">
              <button type="button" className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-600" onClick={() => setDialogOpen(false)}>Cancel</button>
              <button type="submit" disabled={form.formState.isSubmitting} className="rounded-xl bg-brand-700 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50">{form.formState.isSubmitting ? "Saving…" : editingProject ? "Save project" : "Create project"}</button>
            </div>
          </form>
        </Modal>
      )}
    </>
  );
}

function TaskDescriptionEditor({ form }) {
  const [summarizing, setSummarizing] = useState(false);
  const [feedback, setFeedback] = useState("");
  const [hasError, setHasError] = useState(false);

  async function summarize() {
    const description = form.getValues("description").trim();
    if (!description) {
      setFeedback("Add a task description before asking Gemini to summarize it.");
      setHasError(true);
      return;
    }
    setFeedback("");
    setHasError(false);
    setSummarizing(true);
    try {
      const result = await summarizeTaskDescription(description);
      form.setValue("description", result.summary, { shouldDirty: true, shouldValidate: true });
      setFeedback("Summary added. Review it before saving.");
    } catch (requestError) {
      setFeedback(requestError.message);
      setHasError(true);
    } finally {
      setSummarizing(false);
    }
  }

  return (
    <div>
      <div className="flex items-center justify-between gap-3">
        <label className={labelClass} htmlFor="task-description">Description</label>
        <button type="button" className="inline-flex items-center gap-1.5 rounded-lg border border-brand-200 px-3 py-1.5 text-xs font-semibold text-brand-700 hover:bg-brand-50 disabled:opacity-50" onClick={() => void summarize()} disabled={summarizing}><Sparkles size={14} />{summarizing ? "Summarizing…" : "Summarize with Gemini"}</button>
      </div>
      <textarea id="task-description" className={fieldClass} rows={4} {...form.register("description")} />
      <FieldError error={form.formState.errors.description} />
      {feedback && <p className={`mt-2 text-xs ${hasError ? "text-rose-700" : "text-slate-500"}`} role={hasError ? "alert" : "status"}>{feedback}</p>}
    </div>
  );
}

function TaskReportLink({ task }) {
  const [url, setUrl] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  if (!task.report) return null;

  async function prepareLink() {
    setLoading(true);
    setError("");
    try {
      const result = await getTaskReportUrl(task.id);
      setUrl(result.url);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
      <span className="text-slate-500">{task.report.originalName}</span>
      {url ? <a href={url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 font-semibold text-brand-700">Open report <ExternalLink size={12} /></a> : <button type="button" disabled={loading} onClick={() => void prepareLink()} className="font-semibold text-brand-700 disabled:opacity-50">{loading ? "Preparing link…" : "Get secure link"}</button>}
      {error && <span className="text-rose-700" role="alert">{error}</span>}
    </div>
  );
}

function TaskCommentsDialog({ task, onClose, onCommentAdded }) {
  const [comments, setComments] = useState([]);
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    getTaskComments(task.id)
      .then((result) => {
        if (active) setComments(result.items);
      })
      .catch((requestError) => {
        if (active) setError(requestError.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, [task.id]);

  async function submitComment(event) {
    event.preventDefault();
    const cleanMessage = message.trim();
    if (!cleanMessage) {
      setError("Enter a comment before posting.");
      return;
    }
    setError("");
    setSubmitting(true);
    try {
      const result = await addTaskComment(task.id, cleanMessage);
      setComments((current) => [...current, result.comment]);
      setMessage("");
      onCommentAdded(result.commentCount);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Modal title={`Comments · ${task.title}`} onClose={onClose}>
      <Alert>{error}</Alert>
      <div className="max-h-80 space-y-3 overflow-y-auto rounded-xl border border-slate-100 bg-slate-50 p-3">
        {loading ? <p className="py-6 text-center text-sm text-slate-500" role="status">Loading comments…</p> : comments.length ? comments.map((comment) => (
          <article key={comment.id} className="rounded-lg bg-white p-3">
            <div className="flex items-center justify-between gap-3"><p className="text-xs font-semibold text-slate-700">{comment.author.fullName}</p><time className="text-[11px] text-slate-400">{new Date(comment.createdAt).toLocaleString()}</time></div>
            <p className="mt-2 whitespace-pre-wrap break-words text-sm text-slate-600">{comment.message}</p>
          </article>
        )) : <p className="py-6 text-center text-sm text-slate-500">No comments yet. Start the conversation.</p>}
      </div>
      <form className="mt-4 space-y-3" onSubmit={(event) => void submitComment(event)}>
        <label className={labelClass} htmlFor="task-comment">Add a comment
          <textarea id="task-comment" className={fieldClass} rows={3} maxLength={2000} value={message} onChange={(event) => setMessage(event.target.value)} placeholder="Share an update with the task team…" />
        </label>
        <div className="flex justify-end gap-3">
          <button type="button" className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-600" onClick={onClose}>Close</button>
          <button type="submit" disabled={submitting || !message.trim()} className="rounded-xl bg-brand-700 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50">{submitting ? "Posting…" : "Post comment"}</button>
        </div>
      </form>
    </Modal>
  );
}

export function TasksPage({ user }) {
  const [items, setItems] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [teams, setTeams] = useState([]);
  const [projects, setProjects] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [priorityFilter, setPriorityFilter] = useState("");
  const [page, setPage] = useState(1);
  const [revision, setRevision] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingTask, setEditingTask] = useState(null);
  const [commentTask, setCommentTask] = useState(null);
  const [reportFile, setReportFile] = useState(null);
  const [statusUpdatingId, setStatusUpdatingId] = useState("");
  const form = useForm({
    resolver: zodResolver(taskSchema),
    defaultValues: {
      title: "",
      description: "",
      assignedTo: "",
      projectId: "",
      teamId: "",
      deadline: "",
      priority: "Medium",
      status: "Pending",
    },
  });
  const selectedProjectId = form.watch("projectId");
  const selectedProject = projects.find((project) => project.id === selectedProjectId);
  const formTeams = selectedProject?.teams?.length
    ? teams.filter((team) => selectedProject.teams.some((projectTeam) => (projectTeam.id || projectTeam) === team.id))
    : teams;

  useEffect(() => {
    let mounted = true;
    const params = { page, limit: pageSize };
    if (search.trim()) params.q = search.trim();
    if (statusFilter) params.status = statusFilter;
    if (priorityFilter) params.priority = priorityFilter;
    setLoading(true);
    setError("");
    getTasks(params)
      .then((result) => {
        if (mounted) {
          setItems(result.items);
          setPagination(result.pagination);
        }
      })
      .catch((requestError) => {
        if (mounted) setError(requestError.message);
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });
    return () => { mounted = false; };
  }, [search, statusFilter, priorityFilter, page, revision]);

  useEffect(() => {
    let mounted = true;
    const requests = [
      getTeams({ page: 1, limit: 100 }),
      getProjects({ page: 1, limit: 100 }),
      ["Admin", "Manager"].includes(user.role)
        ? getUsers({ role: "Employee", active: "true", limit: 100 })
        : Promise.resolve(null),
    ];
    Promise.all(requests)
      .then(([teamResult, projectResult, userResult]) => {
        if (!mounted) return;
        setTeams(teamResult.items);
        setProjects(projectResult.items);
        if (userResult) setEmployees(userResult.items);
      })
      .catch((requestError) => {
        if (mounted) setError(requestError.message);
      });
    return () => { mounted = false; };
  }, [user.id, user.role]);

  function openForm(task = null) {
    setEditingTask(task);
    setReportFile(null);
    form.reset(task ? {
      title: task.title,
      description: task.description || "",
      assignedTo: task.assignedTo || "",
      projectId: task.projectId || "",
      teamId: task.teamId || "",
      deadline: task.deadline || "",
      priority: task.priority || "Medium",
      status: task.status,
    } : {
      title: "",
      description: "",
      assignedTo: "",
      projectId: "",
      teamId: "",
      deadline: "",
      priority: "Medium",
      status: "Pending",
    });
    setError("");
    setDialogOpen(true);
  }

  async function submitTask(values) {
    setError("");
    setNotice("");
    try {
      if (editingTask) {
        const result = await updateTask(editingTask.id, values, reportFile);
        if (result.warning) setNotice(result.warning);
      } else {
        await createTask(values, reportFile);
        setNotice("Task created.");
      }
      setDialogOpen(false);
      setRevision((value) => value + 1);
    } catch (requestError) {
      setError(requestError.message);
    }
  }

  async function changeStatus(task, status) {
    setStatusUpdatingId(task.id);
    setError("");
    setNotice("");
    try {
      const updated = await updateTask(task.id, { status });
      setItems((current) => current.map((item) => item.id === task.id ? { ...item, ...updated } : item));
      setNotice("Task status updated.");
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setStatusUpdatingId("");
    }
  }

  async function removeTask(task) {
    if (!window.confirm(`Delete "${task.title}"? This cannot be undone.`)) return;
    setError("");
    setNotice("");
    try {
      await deleteTask(task.id);
      setNotice("Task deleted.");
      setRevision((value) => value + 1);
    } catch (requestError) {
      setError(requestError.message);
    }
  }

  const canManage = ["Admin", "Manager"].includes(user.role);
  return (
    <>
      <PageHeading
        title="Tasks"
        description="Plan, assign, and track work across your projects and teams."
        action={canManage && <button type="button" onClick={() => openForm()} className="inline-flex items-center gap-2 rounded-xl bg-brand-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-brand-800"><Plus size={16} /> New task</button>}
      />
      <Alert>{error}</Alert>
      <Alert kind="success">{notice}</Alert>
      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-wrap gap-3 border-b border-slate-100 p-4">
          <SearchBox value={search} onChange={(value) => { setSearch(value); setPage(1); }} placeholder="Search task title or description" />
          <select className={fieldClass + " mt-0 w-auto min-w-36"} value={statusFilter} onChange={(event) => { setStatusFilter(event.target.value); setPage(1); }} aria-label="Filter by task status"><option value="">All statuses</option>{taskStatuses.map((status) => <option key={status}>{status}</option>)}</select>
          <select className={fieldClass + " mt-0 w-auto min-w-32"} value={priorityFilter} onChange={(event) => { setPriorityFilter(event.target.value); setPage(1); }} aria-label="Filter by priority"><option value="">All priorities</option>{priorities.map((priority) => <option key={priority}>{priority}</option>)}</select>
        </div>
        {loading ? <p className="px-5 py-10 text-center text-sm text-slate-500" role="status">Loading tasks…</p> : items.length ? (
          <div className="divide-y divide-slate-100">
            {items.map((task) => (
              <article key={task.id} className="flex flex-wrap items-center justify-between gap-4 px-4 py-4 sm:px-5">
                <div className="min-w-[220px] flex-1">
                  <h2 className="text-sm font-bold text-slate-800">{task.title}</h2>
                  <p className="mt-1 text-sm text-slate-500">{task.description || "No description"}</p>
                  <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-xs text-slate-500">
                    <span>{task.assignee || "Unassigned"}</span><span>{task.priority} priority</span><span>Due {task.deadline || "not set"}</span>
                    {task.projectName && <span>Project: {task.projectName}</span>}{task.teamName && <span>Team: {task.teamName}</span>}
                  </div>
                  <TaskReportLink task={task} />
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {user.role === "Employee" ? (
                    <select className={fieldClass + " mt-0 w-auto min-w-36"} value={task.status} disabled={statusUpdatingId === task.id} onChange={(event) => void changeStatus(task, event.target.value)} aria-label={`Update status for ${task.title}`}>{taskStatuses.map((status) => <option key={status}>{status}</option>)}</select>
                  ) : <span className="rounded-full bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-800">{task.status}</span>}
                  <button type="button" onClick={() => setCommentTask(task)} className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50" aria-label={`Comments for ${task.title}`}><MessageCircle size={13} className="mr-1 inline" /> Comments {task.commentCount || 0}</button>
                  {canManage && <button type="button" onClick={() => openForm(task)} className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"><Pencil size={13} className="mr-1 inline" /> Edit</button>}
                  {canManage && <button type="button" onClick={() => void removeTask(task)} className="rounded-lg border border-rose-200 px-3 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-50"><Trash2 size={13} className="mr-1 inline" /> Delete</button>}
                </div>
              </article>
            ))}
          </div>
        ) : !error && <div className="p-4"><EmptyState icon={ListTodo} title="No tasks found" description={canManage ? "Create a task and assign it to a project or team member." : "Tasks assigned to you will appear here."} /></div>}
        <Pagination value={pagination} onChange={setPage} />
      </section>
      {dialogOpen && (
        <Modal title={editingTask ? "Edit task" : "Create task"} onClose={() => setDialogOpen(false)}>
          <form className="space-y-4" onSubmit={form.handleSubmit(submitTask)}>
            <label className={labelClass}>Task title<input className={fieldClass} {...form.register("title")} /><FieldError error={form.formState.errors.title} /></label>
            <TaskDescriptionEditor form={form} />
            <div className="grid gap-4 sm:grid-cols-2">
              <label className={labelClass}>Project
                <select className={fieldClass} {...form.register("projectId", {
                  onChange: (event) => {
                    const project = projects.find((item) => item.id === event.target.value);
                    const selectedTeamId = form.getValues("teamId");
                    if (project?.teams.length && !project.teams.some((team) => (team.id || team) === selectedTeamId)) {
                      form.setValue("teamId", "", { shouldValidate: true });
                    }
                  },
                })}><option value="">No project</option>{projects.map((project) => <option key={project.id} value={project.id}>{project.name}</option>)}</select>
                <FieldError error={form.formState.errors.projectId} />
              </label>
              <label className={labelClass}>Team
                <select className={fieldClass} {...form.register("teamId")}><option value="">No team</option>{formTeams.map((team) => <option key={team.id} value={team.id}>{team.name}</option>)}</select>
                <FieldError error={form.formState.errors.teamId} />
              </label>
            </div>
            <label className={labelClass}>Assign to employee
              <select className={fieldClass} {...form.register("assignedTo")}><option value="">Unassigned</option>{employees.map((employee) => <option key={employee.id} value={employee.id}>{employee.fullName}</option>)}</select>
              <FieldError error={form.formState.errors.assignedTo} />
            </label>
            <div className="grid gap-4 sm:grid-cols-3">
              <label className={labelClass}>Deadline<input className={fieldClass} type="date" {...form.register("deadline")} /><FieldError error={form.formState.errors.deadline} /></label>
              <label className={labelClass}>Priority<select className={fieldClass} {...form.register("priority")}>{priorities.map((priority) => <option key={priority}>{priority}</option>)}</select></label>
              <label className={labelClass}>Status<select className={fieldClass} {...form.register("status")}>{taskStatuses.map((status) => <option key={status}>{status}</option>)}</select></label>
            </div>
            <label className={labelClass}>Task report<input className={fieldClass} type="file" accept=".pdf,.png,.jpg,.jpeg,application/pdf,image/png,image/jpeg" onChange={(event) => setReportFile(event.target.files?.[0] || null)} /><span className="mt-1 block text-xs font-normal text-slate-500">PDF, PNG, or JPG · maximum 10 MB.</span></label>
            {editingTask && <TaskReportLink task={editingTask} />}
            <FieldError error={form.formState.errors.root} />
            <Alert>{error}</Alert>
            <div className="flex justify-end gap-3 pt-2">
              <button type="button" className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-600" onClick={() => setDialogOpen(false)}>Cancel</button>
              <button type="submit" disabled={form.formState.isSubmitting} className="rounded-xl bg-brand-700 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50">{form.formState.isSubmitting ? "Saving…" : editingTask ? "Save task" : "Create task"}</button>
            </div>
          </form>
        </Modal>
      )}
      {commentTask && (
        <TaskCommentsDialog
          task={commentTask}
          onClose={() => setCommentTask(null)}
          onCommentAdded={(commentCount) => {
            setItems((current) => current.map((item) => item.id === commentTask.id ? { ...item, commentCount } : item));
            setCommentTask((current) => current ? { ...current, commentCount } : current);
          }}
        />
      )}
    </>
  );
}
