const header = document.querySelector("[data-site-header]");
const inner = header.querySelector(".header-inner");
const navigation = header.querySelector(".site-nav");
const menuButton = header.querySelector(".menu-button");
const menu = document.getElementById("site-menu");
const supportsPopover = Object.hasOwn(HTMLElement.prototype, "popover");
let fallbackOpen = false;
let previousWidth = inner.clientWidth;
const navigationLinks = [...document.querySelectorAll(".site-nav a[href^='#'], .category-nav a[href^='#']")];

function setCurrentLink(activeLink) {
  const currentNavigation = activeLink.closest("nav");
  currentNavigation.querySelectorAll("a[href^='#']").forEach((link) => {
    if (link === activeLink) {
      link.setAttribute("aria-current", "location");
    } else {
      link.removeAttribute("aria-current");
    }
    link.classList.toggle("target-current", link === activeLink);
  });
}

function selectNavigationLink(link) {
  setCurrentLink(link);

  if (link.closest(".category-nav")) {
    setCurrentLink(menu.querySelector("a[href='#catalog']"));
  } else if (link.hash !== "#catalog") {
    document.querySelectorAll(".category-nav a[aria-current='location']").forEach((currentLink) => {
      currentLink.removeAttribute("aria-current");
    });
  }
}

navigationLinks.forEach((link) => {
  link.addEventListener("click", () => selectNavigationLink(link));
});

const initialLink = navigationLinks.find((link) => link.hash === location.hash);
if (initialLink) {
  selectNavigationLink(initialLink);
}

const primaryNavLinks = [...menu.querySelectorAll("a[href^='#']")];
const primarySections = primaryNavLinks.map((link) => document.querySelector(link.hash));

function syncPrimaryScrollspy() {
  const activationLine = window.innerHeight * 0.35;
  let currentSection = primarySections[0];

  primarySections.forEach((section) => {
    if (section.getBoundingClientRect().top <= activationLine) {
      currentSection = section;
    }
  });

  const currentLink = primaryNavLinks.find((link) => link.hash === `#${currentSection.id}`);
  if (currentLink.getAttribute("aria-current") !== "location") {
    selectNavigationLink(currentLink);
  }
}

window.addEventListener("scroll", syncPrimaryScrollspy, { passive: true });
window.addEventListener("resize", syncPrimaryScrollspy);
syncPrimaryScrollspy();

if (!supportsPopover) {
  menu.removeAttribute("popover");
  menu.hidden = true;
  menuButton.removeAttribute("popovertarget");
  menuButton.removeAttribute("popovertargetaction");
  menuButton.setAttribute("aria-expanded", "false");
}

function isMenuOpen() {
  return supportsPopover
    ? menu.hasAttribute("popover") && menu.matches(":popover-open")
    : fallbackOpen;
}

function closeMenu() {
  if (supportsPopover) {
    if (menu.hasAttribute("popover") && menu.matches(":popover-open")) {
      menu.hidePopover();
    }
    return;
  }

  fallbackOpen = false;
  if (!header.classList.contains("is-wide")) {
    menu.hidden = true;
  }
  menuButton.setAttribute("aria-expanded", "false");
}

function syncNavigation() {
  const shouldReopen = isMenuOpen();
  header.classList.add("is-measuring", "is-wide");
  menu.hidden = false;
  menu.removeAttribute("popover");

  const isWide = inner.scrollWidth <= inner.clientWidth;
  header.classList.toggle("is-wide", isWide);

  if (supportsPopover) {
    if (!isWide) {
      menu.setAttribute("popover", "auto");
      if (shouldReopen) {
        menu.showPopover();
      }
    }
  } else if (isWide) {
    fallbackOpen = false;
    menuButton.setAttribute("aria-expanded", "false");
  } else {
    fallbackOpen = shouldReopen;
    menu.hidden = !fallbackOpen;
    menuButton.setAttribute("aria-expanded", String(fallbackOpen));
  }

  previousWidth = inner.clientWidth;
  requestAnimationFrame(() => header.classList.remove("is-measuring"));
}

menuButton.addEventListener("click", () => {
  if (supportsPopover) {
    return;
  }

  fallbackOpen = !fallbackOpen;
  menu.hidden = !fallbackOpen;
  menuButton.setAttribute("aria-expanded", String(fallbackOpen));
});

menu.addEventListener("click", (event) => {
  if (event.target.closest("a")) {
    closeMenu();
  }
});

if (!supportsPopover) {
  document.addEventListener("click", (event) => {
    if (fallbackOpen && !navigation.contains(event.target)) {
      closeMenu();
    }
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && fallbackOpen) {
      closeMenu();
      menuButton.focus();
    }
  });
}

const resizeObserver = new ResizeObserver(() => {
  const width = inner.clientWidth;
  if (header.classList.contains("is-wide") || width > previousWidth) {
    syncNavigation();
  } else {
    previousWidth = width;
  }
});

resizeObserver.observe(inner);
resizeObserver.observe(menu);
syncNavigation();

const sideTools = document.querySelector(".side-tools");
const sideToolsList = document.getElementById("side-tools-list");
const toolsToggle = sideTools.querySelector(".tool-toggle-button");
const scrollTopItem = sideTools.querySelector(".tool-scroll-to-top");
const scrollTopButton = scrollTopItem.querySelector(".scroll-top-button");
const scrollBottomButton = sideTools.querySelector(".tool-scroll-to-bottom .tool-button");
const scrollPercent = scrollTopButton.querySelector(".percent");
const fontPlusButton = sideTools.querySelector(".tool-font-adjust-plus .tool-button");
const fontMinusButton = sideTools.querySelector(".tool-font-adjust-minus .tool-button");
const themeButton = sideTools.querySelector(".tool-toggle-theme-mode .tool-button");
const colorSchemeMeta = document.querySelector("meta[name='color-scheme']");
const themeColorMeta = document.querySelector("meta[name='theme-color']");
const systemColorScheme = window.matchMedia("(prefers-color-scheme: dark)");
const fontScales = [0.875, 1, 1.125, 1.25];
let fontScaleIndex = fontScales.indexOf(Number(readPreference("reader-font-scale")));
let scrollFrame = 0;

if (fontScaleIndex < 0) {
  fontScaleIndex = 1;
}

function readPreference(key) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writePreference(key, value) {
  try {
    if (value === null) {
      localStorage.removeItem(key);
    } else {
      localStorage.setItem(key, value);
    }
  } catch {}
}

function setToolsOpen(open) {
  sideToolsList.classList.toggle("show", open);
  sideToolsList.inert = !open;
  sideToolsList.setAttribute("aria-hidden", String(!open));
  toolsToggle.setAttribute("aria-expanded", String(open));
  toolsToggle.setAttribute("aria-label", open ? "收起页面工具" : "展开页面工具");

  if (open) {
    sideToolsList.querySelector("button:not(:disabled)").focus({ preventScroll: true });
  }
}

toolsToggle.addEventListener("click", () => {
  setToolsOpen(!sideToolsList.classList.contains("show"));
});

document.addEventListener("click", (event) => {
  if (sideToolsList.classList.contains("show") && !sideTools.contains(event.target)) {
    setToolsOpen(false);
  }
});

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && sideToolsList.classList.contains("show")) {
    setToolsOpen(false);
    toolsToggle.focus();
  }
});

function updateFontScale(persist = true) {
  const scale = fontScales[fontScaleIndex];
  document.documentElement.style.setProperty("--reader-scale", scale);
  fontMinusButton.disabled = fontScaleIndex === 0;
  fontPlusButton.disabled = fontScaleIndex === fontScales.length - 1;

  if (persist) {
    writePreference("reader-font-scale", String(scale));
  }
  requestScrollToolsUpdate();
}

fontPlusButton.addEventListener("click", () => {
  fontScaleIndex = Math.min(fontScaleIndex + 1, fontScales.length - 1);
  updateFontScale();
});

fontMinusButton.addEventListener("click", () => {
  fontScaleIndex = Math.max(fontScaleIndex - 1, 0);
  updateFontScale();
});

function resolvedColorScheme() {
  if (colorSchemeMeta.content === "dark" || colorSchemeMeta.content === "light") {
    return colorSchemeMeta.content;
  }
  return systemColorScheme.matches ? "dark" : "light";
}

function syncThemeToggle() {
  const isDark = resolvedColorScheme() === "dark";
  const actionLabel = isDark ? "切换到浅色主题" : "切换到深色主题";
  themeButton.setAttribute("aria-label", actionLabel);
  themeButton.setAttribute("aria-pressed", String(isDark));
  themeButton.title = actionLabel;
  themeColorMeta.content = isDark ? "#12151c" : "#213183";
}

function applyStoredColorScheme() {
  colorSchemeMeta.content = readPreference("color-scheme") || "light dark";
  syncThemeToggle();
}

themeButton.addEventListener("click", () => {
  const targetScheme = resolvedColorScheme() === "dark" ? "light" : "dark";
  const systemScheme = systemColorScheme.matches ? "dark" : "light";

  if (targetScheme === systemScheme) {
    writePreference("color-scheme", null);
    colorSchemeMeta.content = "light dark";
  } else {
    writePreference("color-scheme", targetScheme);
    colorSchemeMeta.content = targetScheme;
  }
  syncThemeToggle();
});

systemColorScheme.addEventListener("change", () => {
  if (!readPreference("color-scheme")) {
    colorSchemeMeta.content = "light dark";
    syncThemeToggle();
  }
});

window.addEventListener("storage", (event) => {
  if (event.key === "color-scheme") {
    applyStoredColorScheme();
  }
});

function updateScrollTools() {
  scrollFrame = 0;
  const scrollableHeight = document.documentElement.scrollHeight - window.innerHeight;
  const progress = scrollableHeight > 0 ? Math.min(100, Math.round(window.scrollY / scrollableHeight * 100)) : 100;
  const shouldShow = window.scrollY > 240;

  scrollTopItem.hidden = !shouldShow;
  scrollTopItem.classList.toggle("show", shouldShow);
  scrollPercent.textContent = `${progress}%`;
}

function requestScrollToolsUpdate() {
  if (!scrollFrame) {
    scrollFrame = requestAnimationFrame(updateScrollTools);
  }
}

function scrollPageTo(top) {
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  window.scrollTo({ top, behavior: reducedMotion ? "auto" : "smooth" });
}

scrollTopButton.addEventListener("click", () => scrollPageTo(0));
scrollBottomButton.addEventListener("click", () => scrollPageTo(document.documentElement.scrollHeight));
window.addEventListener("scroll", requestScrollToolsUpdate, { passive: true });
window.addEventListener("resize", requestScrollToolsUpdate);

updateFontScale(false);
applyStoredColorScheme();
updateScrollTools();
