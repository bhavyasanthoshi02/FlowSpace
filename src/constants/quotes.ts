import type { Quote } from "@/types/navigation";

export const INSPIRATIONAL_QUOTES: readonly Quote[] = [
  {
    text: "Simplicity is about subtracting the obvious and adding the meaningful.",
    author: "John Maeda",
  },
  {
    text: "Small, steady steps taken with clarity outlast bursts of hurried effort.",
    author: "Flowspace",
  },
  {
    text: "Focus is a matter of deciding what things you are not going to do.",
    author: "John Carmack",
  },
  {
    text: "Well-organized thoughts make room for deeper curiosity.",
    author: "Flowspace",
  },
  {
    text: "What we do every day matters more than what we do once in a while.",
    author: "Gretchen Rubin",
  },
] as const;
