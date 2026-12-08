/**
 * Switch light/dark in one frame. Without the pause, every surface animates its own
 * colour transition and the page flashes white cards with white text mid-switch.
 */
export function applyTheme(dark: boolean) {
  const root = document.documentElement;
  root.classList.add("theme-switching");
  root.classList.toggle("dark", dark);
  try {
    localStorage.setItem("sparta_theme", dark ? "dark" : "light");
  } catch {
    // storage blocked: the choice lasts for this page only
  }
  requestAnimationFrame(() => requestAnimationFrame(() => { root.classList.remove("theme-switching"); }));
}
