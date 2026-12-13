// Theme preference only — never store secrets in localStorage.
export type Theme = "dark" | "light" | "system";
const KEY = "sv-theme";

export function getTheme(): Theme {
  if (typeof window === "undefined") return "dark";
  return (localStorage.getItem(KEY) as Theme) || "dark";
}
export function setTheme(t: Theme) {
  localStorage.setItem(KEY, t);
  applyStoredTheme();
}
export function applyStoredTheme() {
  const t = getTheme();
  const dark = t === "dark" || (t === "system" && window.matchMedia("(prefers-color-scheme: dark)").matches);
  document.documentElement.classList.toggle("dark", dark);
}
