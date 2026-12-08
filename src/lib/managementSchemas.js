import { z } from "zod";

const userId = z.string().regex(/^[a-f\d]{24}$/i, "Choose a valid user.");
const dateOnly = z.string().refine((value) => {
  if (!value) return true;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}, "Enter a valid date.");

const userFields = {
  fullName: z.string().trim().min(2, "Name must be at least 2 characters.").max(120),
  email: z.string().trim().email("Enter a valid email address.").max(254),
  role: z.enum(["Admin", "Manager", "Employee"]),
  isActive: z.boolean(),
};

export const createUserSchema = z.object({
  ...userFields,
  password: z.string().min(8, "Password must be at least 8 characters.").max(72),
});

export const updateUserSchema = z.object({
  ...userFields,
  password: z.union([
    z.literal(""),
    z.string().min(8, "Password must be at least 8 characters.").max(72),
  ]),
});

export const teamSchema = z.object({
  name: z.string().trim().min(2, "Team name must be at least 2 characters.").max(120),
  description: z.string().trim().max(1200),
  leaderId: userId,
  memberIds: z.array(userId).refine((ids) => new Set(ids).size === ids.length, "A team cannot include duplicate members."),
});

export const projectSchema = z.object({
  name: z.string().trim().min(2, "Project name must be at least 2 characters.").max(160),
  description: z.string().trim().max(4000),
  startDate: dateOnly.refine((value) => Boolean(value), "Choose a start date."),
  endDate: dateOnly,
  managerId: userId,
  teamIds: z.array(userId).refine((ids) => new Set(ids).size === ids.length, "A project cannot include the same team twice."),
  status: z.enum(["Planning", "Active", "On Hold", "Completed"]),
}).refine(
  (project) => !project.endDate || project.endDate >= project.startDate,
  { message: "End date must be on or after the start date.", path: ["endDate"] },
);

export const taskSchema = z.object({
  title: z.string().trim().min(3, "Task title must be at least 3 characters.").max(160),
  description: z.string().trim().max(4000),
  assignedTo: z.union([z.literal(""), userId]),
  projectId: z.union([z.literal(""), userId]),
  teamId: z.union([z.literal(""), userId]),
  deadline: dateOnly,
  priority: z.enum(["Low", "Medium", "High"]),
  status: z.enum(["Pending", "In Progress", "In Review", "Completed"]),
}).refine(
  (task) => !task.assignedTo || task.projectId || task.teamId,
  { message: "Choose a project or team before assigning this task.", path: ["assignedTo"] },
);
