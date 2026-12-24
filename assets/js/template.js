const directoryButton = document.querySelector(".directory-button");
const directory = document.getElementById("algorithm-directory");
const supportsDirectoryPopover = Object.hasOwn(HTMLElement.prototype, "popover");
let directoryFallbackOpen = false;

function setDirectoryExpanded(expanded) {
  directoryButton.setAttribute("aria-expanded", String(expanded));
}

if (supportsDirectoryPopover) {
  directory.addEventListener("toggle", (event) => {
    setDirectoryExpanded(event.newState === "open");
  });
} else {
  directory.removeAttribute("popover");
  directory.hidden = true;
  directoryButton.removeAttribute("popovertarget");
  directoryButton.removeAttribute("popovertargetaction");

  directoryButton.addEventListener("click", () => {
    directoryFallbackOpen = !directoryFallbackOpen;
    directory.hidden = !directoryFallbackOpen;
    setDirectoryExpanded(directoryFallbackOpen);
  });

  document.addEventListener("click", (event) => {
    if (directoryFallbackOpen && !directory.contains(event.target) && !directoryButton.contains(event.target)) {
      directoryFallbackOpen = false;
      directory.hidden = true;
      setDirectoryExpanded(false);
    }
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && directoryFallbackOpen) {
      directoryFallbackOpen = false;
      directory.hidden = true;
      setDirectoryExpanded(false);
      directoryButton.focus();
    }
  });
}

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
