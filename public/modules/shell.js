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
  const narrow = matchMedia("(max-width: 980px)");
  const sidebar = $("sidebar"),
    menu = $("menu-toggle");
  function setMenu(open, returnFocus = false) {
    const expanded = narrow.matches && open;
    document.body.classList.toggle("menu-open", expanded);
    menu.setAttribute("aria-expanded", String(expanded));
    menu.setAttribute(
      "aria-label",
      expanded ? "Close navigation" : "Open navigation",
    );
    sidebar.inert = narrow.matches && !expanded;
    sidebar.setAttribute("aria-hidden", String(narrow.matches && !expanded));
    $("nav-scrim").hidden = !expanded;
    document.querySelector(".app-frame").inert = expanded;
    if (expanded) $("nav-close").focus();
    else if (returnFocus && narrow.matches) menu.focus();
  }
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
    document.title = `${names[view]} · Blanket Run`;
    const fromDrawer =
      narrow.matches && document.body.classList.contains("menu-open");
    setMenu(false);
    if (fromDrawer) $("main-content").focus({ preventScroll: true });
    window.scrollTo({ top: 0, behavior: "instant" });
    dispatchEvent(new CustomEvent("blanket:view", { detail: view }));
  };
  addEventListener("hashchange", navigate);
  navigate();
  document.querySelector(".skip-link").onclick = (event) => {
    event.preventDefault();
    $("main-content").focus();
  };
  sidebar.addEventListener("click", (event) => {
    const link = event.target.closest('a[href^="#"]');
    if (link && link.hash === location.hash && narrow.matches) {
      setMenu(false);
      $("main-content").focus({ preventScroll: true });
    }
  });
  narrow.addEventListener("change", () => setMenu(false));
  menu.onclick = () => setMenu(!document.body.classList.contains("menu-open"));
  $("nav-close").onclick = () => setMenu(false, true);
  $("nav-scrim").onclick = () => setMenu(false, true);
  document.addEventListener("keydown", (event) => {
    if (!narrow.matches || !document.body.classList.contains("menu-open"))
      return;
    if (event.key === "Escape") {
      event.preventDefault();
      setMenu(false, true);
    }
    if (event.key === "Tab") {
      const controls = [
          ...sidebar.querySelectorAll("a[href],button:not([disabled])"),
        ],
        first = controls[0],
        last = controls.at(-1);
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }
  });
  const apply = (value) => {
    document.documentElement.dataset.theme = value;
    $("theme-toggle").textContent =
      value === "dark" ? "Use light appearance" : "Use dark appearance";
    $("theme-toggle").setAttribute("aria-pressed", String(value === "dark"));
  };
  apply(localStorage.getItem("blanket-theme") === "dark" ? "dark" : "light");
  $("theme-toggle").onclick = () => {
    const value =
      document.documentElement.dataset.theme === "dark" ? "light" : "dark";
    localStorage.setItem("blanket-theme", value);
    apply(value);
  };
}
