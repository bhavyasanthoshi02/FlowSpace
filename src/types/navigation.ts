export type NavIconName =
  | "layout-dashboard"
  | "check-square"
  | "calendar"
  | "smile"
  | "graduation-cap"
  | "file-text"
  | "book-open"
  | "folder-git-2"
  | "code-2"
  | "settings";

export interface NavItem {
  readonly id: string;
  readonly label: string;
  readonly href: string;
  readonly icon: NavIconName;
  readonly description: string;
}

export interface Quote {
  readonly text: string;
  readonly author: string;
}
