export type TaskType = 'ASSIGNMENT' | 'EXAM' | 'READING' | 'PROJECT' | 'OTHER';
export type TaskStatus = 'NOT_STARTED' | 'IN_PROGRESS' | 'COMPLETED';
export type BlockStatus = 'PLANNED' | 'COMPLETED' | 'MISSED';

export interface User {
  id: number;
  name: string;
  email: string;
  avatarUrl?: string | null;
}

export interface Badge {
  id: string;
  title: string;
  description: string;
  earned: boolean;
  progress?: number;
}

export interface ProfileStats {
  totalHours: number;
  sessions: number;
  completionRate: number | null;
  currentStreak: number;
  longestStreak: number;
  tasksCompleted: number;
  earlyFinishes: number;
  thisWeekHours: number;
  weeklyGoalHours: number;
  heatmap: { date: string; minutes: number }[];
  badges: Badge[];
}

export interface Profile {
  id: number;
  name: string;
  email: string;
  bio: string | null;
  university: string | null;
  major: string | null;
  studyYear: string | null;
  weeklyGoalHours: number;
  createdAt: string;
  avatarUrl: string | null;
  coverUrl: string | null;
  stats: ProfileStats;
}

export interface CourseRef {
  id: number;
  name: string;
  color: string;
  code?: string | null;
}

export interface Course extends CourseRef {
  taskCount: number;
  completedCount: number;
}

export interface Task {
  id: number;
  courseId: number;
  title: string;
  type: TaskType;
  dueDate: string;
  estimatedHours: number;
  progress: number;
  status: TaskStatus;
  notes?: string | null;
  course: CourseRef;
  remainingHours: number;
  scheduledHours: number;
  overdue: boolean;
  atRisk: boolean;
}

export interface StudyBlock {
  id: number;
  taskId: number;
  start: string;
  end: string;
  status: BlockStatus;
  isManual: boolean;
  reason?: string | null;
  task: {
    id: number;
    title: string;
    type: TaskType;
    dueDate: string;
    progress: number;
    status: TaskStatus;
    course: CourseRef;
  };
}

export interface AvailabilitySlot {
  id?: number;
  dayOfWeek: number;
  startTime: string;
  endTime: string;
}

export interface PlanWarning {
  type: 'INSUFFICIENT_TIME' | 'OVERDUE' | 'NO_AVAILABILITY';
  taskId?: number;
  taskTitle?: string;
  dueDate?: string;
  hours?: number;
  message: string;
}

export interface ProposedBlock {
  taskId: number;
  taskTitle: string;
  taskType: TaskType;
  courseName: string;
  courseColor: string;
  start: string;
  end: string;
  reason: string;
}

export interface Proposal {
  id: number;
  trigger: string;
  message: string;
  status: string;
  blocks: ProposedBlock[];
  warnings: PlanWarning[];
  summary: { added: number; removed: number; kept: number };
  createdAt: string;
}

export interface DeadlineItem {
  id: number;
  title: string;
  type: TaskType;
  dueDate: string;
  progress: number;
  remainingHours: number;
  atRisk: boolean;
  course: CourseRef;
}

export interface Overview {
  today: StudyBlock[];
  stats: { total: number; upcoming: number; inProgress: number; completed: number; atRisk: number; overdue: number };
  week: {
    start: string;
    end: string;
    availableHours: number;
    plannedHours: number;
    completedHours: number;
    missedHours: number;
    requiredHours: number;
    overloaded: boolean;
  };
  completionRate: number | null;
  warnings: PlanWarning[];
  upcomingDeadlines: DeadlineItem[];
  pendingProposal: Proposal | null;
  hasSchedule: boolean;
}

export interface WeekData {
  start: string;
  end: string;
  days: { date: string; blocks: StudyBlock[]; deadlines: (Omit<Task, 'remainingHours' | 'scheduledHours' | 'overdue' | 'atRisk'>)[] }[];
}

export interface PlanResult {
  blocks: ProposedBlock[];
  warnings: PlanWarning[];
  availableHours: number;
}
