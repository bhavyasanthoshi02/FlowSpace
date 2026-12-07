import { INSPIRATIONAL_QUOTES } from "@/constants/quotes";
import type { Quote } from "@/types/navigation";

export function getTimeBasedGreeting(date: Date): string {
  const hour = date.getHours();

  if (hour < 12) {
    return "Good morning";
  }
  if (hour < 17) {
    return "Good afternoon";
  }
  return "Good evening";
}

export function formatCurrentDate(date: Date): string {
  return new Intl.DateTimeFormat("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
  }).format(date);
}

export function getDailyQuote(date: Date): Quote {
  const dayIndex =
    date.getFullYear() * 366 + date.getMonth() * 31 + date.getDate();
  const index = Math.abs(dayIndex) % INSPIRATIONAL_QUOTES.length;
  return (
    INSPIRATIONAL_QUOTES[index] ?? {
      text: "Simplicity is about subtracting the obvious and adding the meaningful.",
      author: "John Maeda",
    }
  );
}
