import { $ } from "./ui.js";
const names = {
  dashboard: "Overview",
  network: "Network",
  dispatch: "Dispatch planning",
  inventory: "Inventory",
  pickups: "Assignments",
  coordinator: "Shelter reports",
  volunteers: "Volunteers",
  analytics: "Impact & analytics",
};
export function initShell() {
  const navigate = () => {
    const route = location.hash.slice(1) || "dashboard",
      view = names[route] ? route : "dashboard";
    document.querySelectorAll("[data-view]").forEach((node) => {
      node.hidden = node.dataset.view !== view;
    });
    document.querySelectorAll("nav a").forEach((a) => {
      a.classList.toggle("active", a.hash === `#${view}`);
      if (a.hash === `#${view}`) a.setAttribute("aria-current", "page");
      else a.removeAttribute("aria-current");
    });
    $("page-title").textContent = names[view];
    document.body.classList.remove("menu-open");
    window.scrollTo({ top: 0, behavior: "instant" });
    window.dispatchEvent(new CustomEvent("blanket:view", { detail: view }));
  };
  addEventListener("hashchange", navigate);
  navigate();
  const theme = localStorage.getItem("blanket-theme") || "light";
  const apply = (value) => {
    document.documentElement.dataset.theme = value;
    $("theme-toggle").textContent =
      value === "dark" ? "Switch to light mode" : "Switch to dark mode";
  };
  apply(theme);
  $("theme-toggle").onclick = () => {
    const value =
      document.documentElement.dataset.theme === "dark" ? "light" : "dark";
    localStorage.setItem("blanket-theme", value);
    apply(value);
  };
  $("menu-toggle").onclick = () => document.body.classList.toggle("menu-open");
}
