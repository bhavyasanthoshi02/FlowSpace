import type { NavItem } from "@/types/navigation";

export const APP_IDENTITY = {
  name: "Flowspace",
  tagline: "Your Personal Workspace.",
} as const;

export const NAVIGATION_ITEMS: readonly NavItem[] = [
  {
    id: "dashboard",
    label: "Dashboard",
    href: "/dashboard",
    icon: "layout-dashboard",
    description: "Your calm daily overview and quick access to active work.",
  },
  {
    id: "tasks",
    label: "My Tasks",
    href: "/tasks",
    icon: "check-square",
    description: "Manage daily tasks, priorities, and recurring activities.",
  },
  {
    id: "calendar",
    label: "Calendar",
    href: "/calendar",
    icon: "calendar",
    description: "Organize schedules, academic deadlines, and reminders.",
  },
  {
    id: "my-days",
    label: "My Days",
    href: "/my-days",
    icon: "smile",
    description: "Track your daily mood, work satisfaction, and reflections in a scrapbook journal.",
  },
  {
    id: "semester",
    label: "My Semester",
    href: "/semester",
    icon: "graduation-cap",
    description: "Track semesters, subjects, syllabus progress, and study materials.",
  },
  {
    id: "courses",
    label: "Courses",
    href: "/courses",
    icon: "book-open",
    description: "Organize independent courses, paste syllabi, and track topic confidence.",
  },
  {
    id: "notes",
    label: "My Notes",
    href: "/notes",
    icon: "file-text",
    description: "Write and organize structured rich-text notes.",
  },
  {
    id: "resources",
    label: "Resource Library",
    href: "/resources",
    icon: "book-open",
    description: "Curate learning resources, bookmarks, and reference documents.",
  },
  {
    id: "hackathons",
    label: "Hackathons & Open Source",
    href: "/hackathons",
    icon: "folder-git-2",
    description: "Track hackathons, open-source contributions, deadlines, and outcomes.",
  },
  {
    id: "competitive-coding",
    label: "Competitive Coding",
    href: "/competitive-coding",
    icon: "code-2",
    description: "Track LeetCode and CodeChef problem-solving progress.",
  },
  {
    id: "settings",
    label: "Settings",
    href: "/settings",
    icon: "settings",
    description: "Configure workspace preferences, integrations, and account settings.",
  },
] as const;
