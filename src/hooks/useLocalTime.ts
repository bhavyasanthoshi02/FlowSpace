"use client";

import { useEffect, useState } from "react";
import {
  formatCurrentDate,
  getDailyQuote,
  getTimeBasedGreeting,
} from "@/lib/date";
import type { Quote } from "@/types/navigation";

interface LocalTimeState {
  greeting: string;
  formattedDate: string;
  quote: Quote;
  isReady: boolean;
}

const DEFAULT_QUOTE: Quote = {
  text: "Simplicity is about subtracting the obvious and adding the meaningful.",
  author: "John Maeda",
};

export function useLocalTime(): LocalTimeState {
  const [state, setState] = useState<LocalTimeState>({
    greeting: "Welcome",
    formattedDate: "",
    quote: DEFAULT_QUOTE,
    isReady: false,
  });

  useEffect(() => {
    const update = () => {
      const now = new Date();
      setState({
        greeting: getTimeBasedGreeting(now),
        formattedDate: formatCurrentDate(now),
        quote: getDailyQuote(now),
        isReady: true,
      });
    };

    update();
    const intervalId = window.setInterval(update, 60_000);
    return () => window.clearInterval(intervalId);
  }, []);

  return state;
}
