import {
  BookOpen,
  Calendar,
  CheckSquare,
  Code2,
  FileText,
  FolderGit2,
  GraduationCap,
  LayoutDashboard,
  Settings,
  Smile,
  type LucideProps,
} from "lucide-react";
import type { NavIconName } from "@/types/navigation";

interface NavIconProps extends LucideProps {
  name: NavIconName;
}

export function NavIcon({
  name,
  size = 18,
  strokeWidth = 1.85,
  ...props
}: NavIconProps) {
  switch (name) {
    case "layout-dashboard":
      return <LayoutDashboard size={size} strokeWidth={strokeWidth} {...props} />;
    case "check-square":
      return <CheckSquare size={size} strokeWidth={strokeWidth} {...props} />;
    case "calendar":
      return <Calendar size={size} strokeWidth={strokeWidth} {...props} />;
    case "smile":
      return <Smile size={size} strokeWidth={strokeWidth} {...props} />;
    case "graduation-cap":
      return <GraduationCap size={size} strokeWidth={strokeWidth} {...props} />;
    case "file-text":
      return <FileText size={size} strokeWidth={strokeWidth} {...props} />;
    case "book-open":
      return <BookOpen size={size} strokeWidth={strokeWidth} {...props} />;
    case "folder-git-2":
      return <FolderGit2 size={size} strokeWidth={strokeWidth} {...props} />;
    case "code-2":
      return <Code2 size={size} strokeWidth={strokeWidth} {...props} />;
    case "settings":
      return <Settings size={size} strokeWidth={strokeWidth} {...props} />;
  }
}
