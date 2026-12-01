// The app's colours: Light, Dark, or the system's choice. Kept on this computer
// (localStorage), and applied as <html data-theme>, which styles.css reads.

export type Theme = "system" | "light" | "dark";
const KEY = "mack.theme";

export function savedTheme(): Theme {
  try {
    const t = localStorage.getItem(KEY);
    return t === "light" || t === "dark" ? t : "system";
  } catch {
    return "system";
  }
}

export function applyTheme(t: Theme): void {
  if (t === "system") delete document.documentElement.dataset.theme;
  else document.documentElement.dataset.theme = t;
}

export function setTheme(t: Theme): void {
  try {
    if (t === "system") localStorage.removeItem(KEY);
    else localStorage.setItem(KEY, t);
  } catch {
    // Not saved; it still applies until the app restarts.
  }
  applyTheme(t);
}
