import { useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  CheckCircle2,
  ExternalLink,
  FolderKanban,
  LayoutDashboard,
  ListTodo,
  Pencil,
  Plus,
  Sparkles,
  Trash2,
  UsersRound,
} from "lucide-react";
import {
  Link,
  Navigate,
  NavLink,
  Route,
  Routes,
  useParams,
  useNavigate,
} from "react-router-dom";
import {
  clearSession,
  createTask as createTaskRequest,
  deleteTask as deleteTaskRequest,
  getCurrentUser,
  getTasks as fetchTasks,
  getTaskReportUrl,
  getUsers,
  logoutUser,
  summarizeTaskDescription,
  updateUserRole,
  updateTask as updateTaskRequest,
} from "./lib/api.js";

const navigation = [
  { to: "/workspace/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { to: "/workspace/tasks", label: "Tasks", icon: ListTodo },
  { to: "/workspace/team", label: "Team", icon: UsersRound },
  { to: "/workspace/projects", label: "Projects", icon: FolderKanban },
];

const reportTypes = ["application/pdf", "image/png", "image/jpeg"];
const maxReportSize = 10 * 1024 * 1024;
const canManageTasks = (user) => ["Admin", "Manager"].includes(user?.role);

function getSelectedReport(formData) {
  const file = formData.get("report");
  if (!file || typeof file === "string" || file.size === 0) return null;
  if (!reportTypes.includes(file.type)) {
    throw new Error("Choose a PDF, PNG, or JPG report.");
  }
  if (file.size > maxReportSize) {
    throw new Error("Report must be 10 MB or smaller.");
  }
  return file;
}

function TaskDescriptionField({ defaultValue = "", placeholder }) {
  const descriptionRef = useRef(null);
  const [isSummarizing, setIsSummarizing] = useState(false);
  const [feedback, setFeedback] = useState("");
  const [hasError, setHasError] = useState(false);

  async function handleSummarize() {
    const description = descriptionRef.current?.value.trim() || "";
    if (!description) {
      setFeedback("Add a task description before asking Gemini to summarize it.");
      setHasError(true);
      return;
    }

    setFeedback("");
    setHasError(false);
    setIsSummarizing(true);
    try {
      const { summary } = await summarizeTaskDescription(description);
      if (descriptionRef.current) descriptionRef.current.value = summary;
      setFeedback("Summary added. Review it before saving.");
    } catch (error) {
      setFeedback(error.message);
      setHasError(true);
    } finally {
      setIsSummarizing(false);
    }
  }

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label className="text-sm font-semibold text-slate-700" htmlFor="task-description">Description</label>
        <button
          className="inline-flex items-center gap-1.5 rounded-lg border border-brand-200 px-3 py-1.5 text-xs font-semibold text-brand-700 transition hover:bg-brand-50 disabled:cursor-wait disabled:opacity-60"
          type="button"
          onClick={handleSummarize}
          disabled={isSummarizing}
        >
          <Sparkles size={14} />
          {isSummarizing ? "Summarizing…" : "Summarize with Gemini"}
        </button>
      </div>
      <textarea
        ref={descriptionRef}
        className="mt-2 block w-full rounded-xl border border-slate-200 px-3.5 py-3 text-sm font-normal outline-none transition focus:border-brand-500 focus:ring-2 focus:ring-brand-100"
        id="task-description"
        name="description"
        rows={3}
        defaultValue={defaultValue}
        placeholder={placeholder}
      />
      {feedback && <p className={`mt-2 text-xs ${hasError ? "text-rose-700" : "text-slate-500"}`} role={hasError ? "alert" : "status"}>{feedback}</p>}
    </div>
  );
}

function AssigneeField({ defaultValue = "" }) {
  const [users, setUsers] = useState([]);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    getUsers()
      .then((team) => {
        if (active) setUsers(team);
      })
      .catch((requestError) => {
        if (active) setError(requestError.message);
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <label className="block text-sm font-semibold text-slate-700">Assign to employee
      <select className="mt-2 block w-full rounded-xl border border-slate-200 bg-white px-3.5 py-3 text-sm font-normal outline-none transition focus:border-brand-500 focus:ring-2 focus:ring-brand-100" name="assignedTo" defaultValue={defaultValue}>
        <option value="">Unassigned</option>
        {users.map((member) => <option key={member.id} value={member.id}>{member.fullName}</option>)}
      </select>
      {error && <span className="mt-1 block text-xs font-normal text-rose-700" role="alert">{error}</span>}
      {!error && users.length === 0 && <span className="mt-1 block text-xs font-normal text-slate-500">No team members available to assign.</span>}
    </label>
  );
}

function ReportLink({ taskId, report }) {
  const [url, setUrl] = useState("");
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  async function prepareLink() {
    setError("");
    setIsLoading(true);
    try {
      const result = await getTaskReportUrl(taskId);
      setUrl(result.url);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setIsLoading(false);
    }
  }

  if (!report) return null;
  return (
    <div className="flex flex-wrap items-center gap-2 text-xs">
      <span className="text-slate-500">{report.originalName}</span>
      {url ? (
        <a className="inline-flex items-center gap-1 font-semibold text-brand-700 hover:text-brand-800" href={url} target="_blank" rel="noopener noreferrer">
          Open report <ExternalLink size={13} />
        </a>
      ) : (
        <button className="font-semibold text-brand-700 hover:text-brand-800 disabled:opacity-60" type="button" onClick={prepareLink} disabled={isLoading}>
          {isLoading ? "Preparing link…" : "Get secure link"}
        </button>
      )}
      {error && <span className="text-rose-700" role="alert">{error}</span>}
    </div>
  );
}

function PageHeading({ eyebrow, title, description, action }) {
  return (
    <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
      <div>
        <p className="text-xs font-bold uppercase tracking-[0.16em] text-brand-700">{eyebrow}</p>
        <h1 className="mt-2 font-display text-3xl font-bold tracking-tight text-ink sm:text-4xl">{title}</h1>
        <p className="mt-2 text-sm text-slate-500">{description}</p>
      </div>
      {action}
    </div>
  );
}

function DashboardPage({ tasks, user }) {
  const openTasks = tasks.filter((task) => task.status === "Open").length;
  const inProgressTasks = tasks.filter((task) => task.status === "In Progress").length;
  const completedTasks = tasks.filter((task) => task.status === "Completed").length;

  return (
    <>
      <PageHeading
        eyebrow="Your workspace"
        title={`Good morning${user?.fullName ? `, ${user.fullName.split(" ")[0]}` : ""}.`}
        description="Here’s what’s happening across your team."
        action={canManageTasks(user) && <Link className="inline-flex items-center gap-2 rounded-xl bg-brand-700 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-brand-800" to="/workspace/tasks/new"><Plus size={16} /> New task</Link>}
      />
      <div className="grid gap-4 sm:grid-cols-3">
        {[
          { label: "Open tasks", value: openTasks, icon: ListTodo },
          { label: "In progress", value: inProgressTasks, icon: ArrowRight },
          { label: "Completed", value: completedTasks, icon: CheckCircle2 },
        ].map(({ label, value, icon: Icon }) => (
          <article key={label} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between text-sm text-slate-500">
              <span>{label}</span>
              <Icon size={17} className="text-brand-600" />
            </div>
            <p className="mt-4 font-display text-3xl font-bold text-ink">{value}</p>
          </article>
        ))}
      </div>
      <section className="mt-8 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-bold text-ink">Recent tasks</h2>
            <p className="mt-1 text-sm text-slate-500">Keep the next steps visible and moving.</p>
          </div>
          <Link className="text-sm font-semibold text-brand-700 hover:text-brand-800" to="/workspace/tasks">View all</Link>
        </div>
        {tasks.length ? (
          <div className="mt-5 divide-y divide-slate-100">
            {tasks.slice(0, 5).map((task) => (
              <div key={task.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                <div>
                  <p className="text-sm font-semibold text-slate-800">{task.title}</p>
                  <p className="mt-1 text-xs text-slate-500">{task.assignee || "Unassigned"} · {task.priority} priority · Due {task.deadline || "not set"}</p>
                  {task.report && <div className="mt-2"><ReportLink taskId={task.id} report={task.report} /></div>}
                </div>
                <span className="rounded-full bg-amber-50 px-2.5 py-1 text-xs font-medium text-amber-800">{task.status}</span>
              </div>
            ))}
          </div>
        ) : (
          <div className="mt-5 rounded-xl bg-slate-50 px-5 py-8 text-center">
            <p className="text-sm font-medium text-slate-700">No tasks yet</p>
            <p className="mt-1 text-sm text-slate-500">{canManageTasks(user) ? "Create your first task to get started." : "Tasks assigned to you will appear here."}</p>
            {canManageTasks(user) && <Link className="mt-4 inline-flex items-center gap-2 text-sm font-semibold text-brand-700 hover:text-brand-800" to="/workspace/tasks/new">Create a task <ArrowRight size={15} /></Link>}
          </div>
        )}
      </section>
    </>
  );
}

function TasksPage({ tasks, onDelete, user }) {
  return (
    <>
      <PageHeading
        eyebrow="Workspace"
        title="Tasks"
        description="Keep the next steps visible and moving."
        action={canManageTasks(user) && <Link className="inline-flex items-center gap-2 rounded-xl bg-brand-700 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-brand-800" to="/workspace/tasks/new"><Plus size={16} /> New task</Link>}
      />
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
        {tasks.length ? tasks.map((task) => (
          <article key={task.id} className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 py-4 last:border-0">
            <div className="min-w-[220px] flex-1">
              <h2 className="text-sm font-semibold text-slate-800">{task.title}</h2>
              <p className="mt-1 text-sm text-slate-500">{task.description || "No description"} · {task.assignee || "Unassigned"}</p>
              <p className="mt-1 text-xs text-slate-500">{task.priority} priority · Due {task.deadline || "not set"}</p>
              {task.report && <div className="mt-2"><ReportLink taskId={task.id} report={task.report} /></div>}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-amber-50 px-2.5 py-1 text-xs font-medium text-amber-800">{task.status}</span>
              <Link className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600 transition hover:bg-slate-50 hover:text-slate-900" to={`/workspace/tasks/${task.id}/edit`} aria-label={`Edit ${task.title}`}>
                <Pencil size={14} /> Edit
              </Link>
              {user?.role === "Admin" && <button className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 px-3 py-2 text-xs font-semibold text-rose-700 transition hover:bg-rose-50" type="button" aria-label={`Delete ${task.title}`} onClick={() => {
                  if (window.confirm(`Delete "${task.title}"? This can't be undone.`)) void onDelete(task.id);
                }}>
                  <Trash2 size={14} /> Delete
                </button>}
            </div>
          </article>
        )) : (
          <div className="py-10 text-center">
            <p className="text-sm font-medium text-slate-700">No tasks yet</p>
            <p className="mt-1 text-sm text-slate-500">{canManageTasks(user) ? "Create your first task to get started." : "Tasks assigned to you will appear here."}</p>
          </div>
        )}
      </section>
    </>
  );
}

function EditTaskPage({ tasks, onUpdate, user }) {
  const { taskId } = useParams();
  const navigate = useNavigate();
  const [notice, setNotice] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const task = tasks.find((item) => String(item.id) === taskId);

  if (!task) {
    return (
      <>
        <PageHeading eyebrow="Tasks / Edit" title="Task not found" description="This task may have been removed." />
        <Link className="text-sm font-semibold text-brand-700 hover:text-brand-800" to="/workspace/tasks">Back to tasks</Link>
      </>
    );
  }

  async function handleSubmit(event) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    setNotice("");
    setIsSaving(true);
    try {
      const updates = { status: String(formData.get("status") || "") };
      let report = null;
      if (user.role !== "Employee") {
        Object.assign(updates, {
          title: String(formData.get("title") || "").trim(),
          description: String(formData.get("description") || "").trim(),
          assignedTo: String(formData.get("assignedTo") || ""),
          deadline: String(formData.get("deadline") || ""),
          priority: String(formData.get("priority") || ""),
        });
        report = getSelectedReport(formData);
      }
      await onUpdate(task.id, updates, report);
      navigate("/workspace/tasks");
    } catch (error) {
      setNotice(error.message);
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <>
      <PageHeading eyebrow="Tasks / Edit" title="Edit task" description="Update the task details." />
      <form className="max-w-2xl space-y-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7" onSubmit={handleSubmit}>
        {user.role === "Employee" ? (
          <div className="rounded-xl bg-slate-50 p-4">
            <p className="text-sm font-semibold text-slate-800">{task.title}</p>
            <p className="mt-1 text-sm text-slate-600">{task.description || "No description"}</p>
            <p className="mt-2 text-xs text-slate-500">Due {task.deadline || "not set"} · {task.priority} priority</p>
          </div>
        ) : (
          <>
            <label className="block text-sm font-semibold text-slate-700">Task title
              <input className="mt-2 block w-full rounded-xl border border-slate-200 px-3.5 py-3 text-sm font-normal outline-none transition focus:border-brand-500 focus:ring-2 focus:ring-brand-100" name="title" defaultValue={task.title} required minLength={3} />
            </label>
            <TaskDescriptionField defaultValue={task.description} />
            <AssigneeField defaultValue={task.assignedTo} />
            <div className="grid gap-5 sm:grid-cols-2">
              <label className="block text-sm font-semibold text-slate-700">Deadline
                <input className="mt-2 block w-full rounded-xl border border-slate-200 px-3.5 py-3 text-sm font-normal outline-none transition focus:border-brand-500 focus:ring-2 focus:ring-brand-100" name="deadline" type="date" defaultValue={task.deadline || ""} required />
              </label>
              <label className="block text-sm font-semibold text-slate-700">Priority
                <select className="mt-2 block w-full rounded-xl border border-slate-200 bg-white px-3.5 py-3 text-sm font-normal outline-none transition focus:border-brand-500 focus:ring-2 focus:ring-brand-100" name="priority" defaultValue={task.priority || "Medium"} required>
                  <option value="Low">Low</option>
                  <option value="Medium">Medium</option>
                  <option value="High">High</option>
                </select>
              </label>
            </div>
          </>
        )}
        {user.role !== "Employee" && (
          <>
            {task.report && <ReportLink taskId={task.id} report={task.report} />}
            <label className="block text-sm font-semibold text-slate-700">Replace task report
              <input className="mt-2 block w-full rounded-xl border border-slate-200 bg-white px-3.5 py-3 text-sm font-normal file:mr-3 file:rounded-lg file:border-0 file:bg-brand-50 file:px-3 file:py-2 file:text-xs file:font-semibold file:text-brand-700" name="report" type="file" accept=".pdf,.png,.jpg,.jpeg,application/pdf,image/png,image/jpeg" />
              <span className="mt-1 block text-xs font-normal text-slate-500">PDF, PNG, or JPG · maximum 10 MB. Uploading replaces the current report.</span>
            </label>
          </>
        )}
        <label className="block text-sm font-semibold text-slate-700">Status
          <select className="mt-2 block w-full rounded-xl border border-slate-200 bg-white px-3.5 py-3 text-sm font-normal outline-none transition focus:border-brand-500 focus:ring-2 focus:ring-brand-100" name="status" defaultValue={task.status || "Open"} required>
            <option value="Open">Open</option>
            <option value="In Progress">In Progress</option>
            <option value="Completed">Completed</option>
          </select>
        </label>
        {notice && <p className="text-sm text-rose-700" role="alert">{notice}</p>}
        <div className="flex flex-wrap gap-3 pt-1">
          <button className="rounded-xl bg-brand-700 px-5 py-3 text-sm font-semibold text-white transition hover:bg-brand-800 disabled:opacity-60" type="submit" disabled={isSaving}>{isSaving ? "Saving…" : "Save changes"}</button>
          <Link className="rounded-xl border border-slate-200 px-5 py-3 text-sm font-semibold text-slate-600 transition hover:bg-slate-50" to="/workspace/tasks">Cancel</Link>
        </div>
      </form>
    </>
  );
}

function CreateTaskPage({ onCreate }) {
  const navigate = useNavigate();
  const [notice, setNotice] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    setNotice("");
    setIsSaving(true);
    try {
      const report = getSelectedReport(formData);
      await onCreate({
        title: String(formData.get("title") || "").trim(),
        description: String(formData.get("description") || "").trim(),
        assignedTo: String(formData.get("assignedTo") || ""),
        deadline: String(formData.get("deadline") || ""),
        priority: String(formData.get("priority") || ""),
        status: String(formData.get("status") || ""),
      }, report);
      navigate("/workspace/tasks");
    } catch (error) {
      setNotice(error.message);
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <>
      <PageHeading eyebrow="Tasks / New" title="Create a task" description="Add a task to your workspace." />
      <form className="max-w-2xl space-y-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7" onSubmit={handleSubmit}>
        <label className="block text-sm font-semibold text-slate-700">Task title
          <input className="mt-2 block w-full rounded-xl border border-slate-200 px-3.5 py-3 text-sm font-normal outline-none transition focus:border-brand-500 focus:ring-2 focus:ring-brand-100" name="title" placeholder="e.g. Prepare launch notes" required minLength={3} />
        </label>
        <TaskDescriptionField placeholder="Add a few details about this task." />
        <AssigneeField />
        <div className="grid gap-5 sm:grid-cols-2">
          <label className="block text-sm font-semibold text-slate-700">Deadline
            <input className="mt-2 block w-full rounded-xl border border-slate-200 px-3.5 py-3 text-sm font-normal outline-none transition focus:border-brand-500 focus:ring-2 focus:ring-brand-100" name="deadline" type="date" required />
          </label>
          <label className="block text-sm font-semibold text-slate-700">Priority
            <select className="mt-2 block w-full rounded-xl border border-slate-200 bg-white px-3.5 py-3 text-sm font-normal outline-none transition focus:border-brand-500 focus:ring-2 focus:ring-brand-100" name="priority" defaultValue="Medium" required>
              <option value="Low">Low</option>
              <option value="Medium">Medium</option>
              <option value="High">High</option>
            </select>
          </label>
        </div>
        <label className="block text-sm font-semibold text-slate-700">Status
          <select className="mt-2 block w-full rounded-xl border border-slate-200 bg-white px-3.5 py-3 text-sm font-normal outline-none transition focus:border-brand-500 focus:ring-2 focus:ring-brand-100" name="status" defaultValue="Open" required>
            <option value="Open">Open</option>
            <option value="In Progress">In Progress</option>
            <option value="Completed">Completed</option>
          </select>
        </label>
        <label className="block text-sm font-semibold text-slate-700">Task report
          <input className="mt-2 block w-full rounded-xl border border-slate-200 bg-white px-3.5 py-3 text-sm font-normal file:mr-3 file:rounded-lg file:border-0 file:bg-brand-50 file:px-3 file:py-2 file:text-xs file:font-semibold file:text-brand-700" name="report" type="file" accept=".pdf,.png,.jpg,.jpeg,application/pdf,image/png,image/jpeg" />
          <span className="mt-1 block text-xs font-normal text-slate-500">PDF, PNG, or JPG · maximum 10 MB. Stored privately in Cloudinary.</span>
        </label>
        {notice && <p className="text-sm text-rose-700" role="alert">{notice}</p>}
        <div className="flex flex-wrap gap-3 pt-1">
          <button className="rounded-xl bg-brand-700 px-5 py-3 text-sm font-semibold text-white transition hover:bg-brand-800 disabled:opacity-60" type="submit" disabled={isSaving}>{isSaving ? "Creating…" : "Create task"}</button>
          <Link className="rounded-xl border border-slate-200 px-5 py-3 text-sm font-semibold text-slate-600 transition hover:bg-slate-50" to="/workspace/tasks">Cancel</Link>
        </div>
      </form>
    </>
  );
}

function TeamPage({ user }) {
  const [users, setUsers] = useState([]);
  const [error, setError] = useState("");
  const [updatingUserId, setUpdatingUserId] = useState("");

  useEffect(() => {
    let active = true;
    getUsers()
      .then((team) => {
        if (active) setUsers(team);
      })
      .catch((requestError) => {
        if (active) setError(requestError.message);
      });
    return () => {
      active = false;
    };
  }, []);

  async function handleRoleChange(userId, role) {
    setError("");
    setUpdatingUserId(userId);
    try {
      const { user: updatedUser } = await updateUserRole(userId, role);
      setUsers((currentUsers) => currentUsers.map((member) => (
        member.id === updatedUser.id ? updatedUser : member
      )));
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setUpdatingUserId("");
    }
  }

  return (
    <>
      <PageHeading eyebrow="Workspace" title="Your team" description="People with accounts in this workspace." />
      {error && <p className="mb-4 rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-700" role="alert">{error}</p>}
      <section className="divide-y divide-slate-100 rounded-2xl border border-slate-200 bg-white px-5 shadow-sm">
        {users.length ? users.map((member) => (
          <article key={member.id} className="flex items-center gap-3 py-4">
            <span className="grid size-10 place-items-center rounded-full bg-brand-50 text-sm font-bold text-brand-700">
              {member.fullName.split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase()}
            </span>
            <div className="min-w-0 flex-1"><h2 className="text-sm font-semibold text-slate-800">{member.fullName}</h2><p className="mt-1 text-sm text-slate-500">{member.email}</p></div>
            {user?.role === "Admin" ? (
              <label className="flex items-center gap-2 text-xs text-slate-500">Role
                <select id={`role-${member.id}`} className="rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs font-medium text-slate-700" value={member.role} disabled={updatingUserId === member.id || member.id === user.id} onChange={(event) => void handleRoleChange(member.id, event.target.value)}>
                <option value="Admin">Admin</option>
                <option value="Manager">Manager</option>
                <option value="Employee">Employee</option>
                </select>
              </label>
            ) : <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-600">{member.role}</span>}
          </article>
        )) : !error && <p className="py-10 text-center text-sm text-slate-500">No team members found.</p>}
      </section>
    </>
  );
}

function EmptyPage({ type, title, description, icon: Icon }) {
  return (
    <>
      <PageHeading eyebrow="Workspace" title={title} description={description} />
      <section className="rounded-2xl border border-dashed border-slate-300 bg-white px-5 py-14 text-center">
        <Icon size={28} className="mx-auto text-brand-600" />
        <p className="mt-3 text-sm font-semibold text-slate-700">No {type} yet</p>
        <p className="mt-1 text-sm text-slate-500">Your {type} will appear here when you add them.</p>
      </section>
    </>
  );
}

export default function Workspace() {
  const [tasks, setTasks] = useState([]);
  const [user, setUser] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const navigate = useNavigate();

  useEffect(() => {
    let active = true;
    Promise.all([getCurrentUser(), fetchTasks()])
      .then(([currentUser, storedTasks]) => {
        if (!active) return;
        setUser(currentUser);
        setTasks(storedTasks);
      })
      .catch((requestError) => {
        if (!active) return;
        if (requestError.status === 401) {
          clearSession();
          navigate("/login", { replace: true });
          return;
        }
        setError(requestError.message);
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [navigate]);

  async function handleLogout() {
    setError("");
    try {
      await logoutUser();
      clearSession();
      navigate("/login", { replace: true });
    } catch (requestError) {
      setError(requestError.message);
    }
  }

  async function createWorkspaceTask(task, report) {
    setError("");
    try {
      const createdTask = await createTaskRequest(task, report);
      setTasks((currentTasks) => [createdTask, ...currentTasks]);
      return createdTask;
    } catch (requestError) {
      setError(requestError.message);
      throw requestError;
    }
  }

  async function saveTaskChanges(taskId, updates, report) {
    setError("");
    try {
      const updatedTask = await updateTaskRequest(taskId, updates, report);
      setTasks((currentTasks) => currentTasks.map((task) => (
        task.id === taskId ? updatedTask : task
      )));
      if (updatedTask.warning) setError(updatedTask.warning);
      return updatedTask;
    } catch (requestError) {
      setError(requestError.message);
      throw requestError;
    }
  }

  async function removeTask(taskId) {
    setError("");
    try {
      const result = await deleteTaskRequest(taskId);
      setTasks((currentTasks) => currentTasks.filter((task) => task.id !== taskId));
      if (result.warning) setError(result.warning);
    } catch (requestError) {
      setError(requestError.message);
    }
  }

  return (
    <div className="min-h-screen bg-[#f7faf8] text-slate-800">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-5 py-4 sm:px-8">
          <Link to="/workspace/dashboard" className="flex items-center gap-2.5 font-display text-lg font-extrabold tracking-tight text-ink">
            <span className="grid size-9 place-items-center rounded-xl bg-brand-700 text-white">P</span>
            pulseworks<span className="-ml-2 text-brand-700">.</span>
          </Link>
              <nav className="flex flex-wrap items-center gap-1" aria-label="Workspace navigation">
                {navigation.filter(({ to }) => to !== "/workspace/team" || ["Admin", "Manager"].includes(user?.role)).map(({ to, label, icon: Icon }) => (
              <NavLink key={to} to={to} className={({ isActive }) => `inline-flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-medium transition ${isActive ? "bg-brand-50 text-brand-800" : "text-slate-500 hover:bg-slate-50 hover:text-slate-800"}`}>
                <Icon size={16} />{label}
              </NavLink>
            ))}
          </nav>
          <div className="flex items-center gap-3">
            {user?.fullName && <span className="hidden text-sm font-medium text-slate-600 sm:block">{user.fullName}</span>}
            <button className="rounded-xl border border-slate-200 px-3.5 py-2 text-sm font-semibold text-slate-600 transition hover:bg-slate-50" type="button" onClick={() => void handleLogout()}>Log out</button>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-7xl px-5 py-8 sm:px-8 sm:py-12">
        {error && <p className="mb-5 rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-700" role="alert">{error}</p>}
        {isLoading ? <p className="text-sm text-slate-500" role="status">Loading workspace…</p> : user ? (
        <Routes>
          <Route index element={<Navigate to="dashboard" replace />} />
          <Route path="dashboard" element={<DashboardPage tasks={tasks} user={user} />} />
          <Route path="tasks" element={<TasksPage tasks={tasks} onDelete={removeTask} user={user} />} />
          <Route path="tasks/new" element={canManageTasks(user) ? <CreateTaskPage onCreate={createWorkspaceTask} /> : <Navigate to="/workspace/tasks" replace />} />
          <Route path="tasks/:taskId/edit" element={<EditTaskPage tasks={tasks} onUpdate={saveTaskChanges} user={user} />} />
          <Route path="team" element={user?.role === "Admin" || user?.role === "Manager" ? <TeamPage user={user} /> : <Navigate to="/workspace/tasks" replace />} />
          <Route path="projects" element={<EmptyPage type="projects" title="Projects" description="Your projects will appear here when you add them." icon={FolderKanban} />} />
          <Route path="*" element={<Navigate to="dashboard" replace />} />
        </Routes>
        ) : <p className="text-sm text-slate-500" role="status">Unable to load your session. Please sign in again.</p>}
      </main>
    </div>
  );
}
