import { useSyncExternalStore } from "react";

export type Theme = "dark" | "light";

const KEY = "aila.theme";
const listeners = new Set<() => void>();

function read(): Theme {
  try {
    return localStorage.getItem(KEY) === "light" ? "light" : "dark";
  } catch {
    return "dark";
  }
}

let current: Theme = read();

function apply(t: Theme) {
  const el = document.documentElement;
  el.dataset.theme = t;
  el.style.colorScheme = t;
}

/** Call once before the first render so the page never flashes the wrong theme. */
export function initTheme() {
  apply(current);
}

export const getTheme = () => current;

export function setTheme(t: Theme) {
  if (t === current) return;
  current = t;
  try {
    localStorage.setItem(KEY, t);
  } catch {
    /* storage may be blocked; the theme still applies for this visit */
  }
  apply(t);
  listeners.forEach(fn => fn());
}

export const toggleTheme = () => setTheme(current === "dark" ? "light" : "dark");

function subscribe(fn: () => void) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function useTheme(): Theme {
  return useSyncExternalStore(subscribe, getTheme, getTheme);
}
