(() => {
  window.DSV = window.DSV || {};

  window.DSV.TreeConnection = class TreeConnection {
    constructor({ svg, prefix, nodeSelector, rootLabelSelector }) {
      this.svg = svg;
      this.prefix = prefix;
      this.nodeSelector = nodeSelector;
      this.rootLabelSelector = rootLabelSelector;
      this.frameRequest = 0;
      this.animationToken = 0;
      this.wipeId = 0;
    }

    createElement(tag, attributes = {}) {
      const element = document.createElementNS("http://www.w3.org/2000/svg", tag);
      for (const [name, value] of Object.entries(attributes)) {
        element.setAttribute(name, String(value));
      }
      return element;
    }

    createMarkers() {
      const defs = this.createElement("defs");
      for (const [suffix, className] of [
        ["arrow", "arrow-default"],
        ["arrow-current", "arrow-current"],
        ["arrow-new", "arrow-new"]
      ]) {
        const marker = this.createElement("marker", {
          id: `${this.prefix}-${suffix}`,
          viewBox: "0 0 10 10",
          refX: 9,
          refY: 5,
          markerWidth: 8,
          markerHeight: 8,
          markerUnits: "userSpaceOnUse",
          orient: "auto"
        });
        marker.append(this.createElement("path", {
          d: "M 1 1 L 9 5 L 1 9",
          class: `${this.prefix}-${className} dsv-tree-${className}`
        }));
        defs.append(marker);
      }
      return defs;
    }

    captureLayout() {
      const nodes = new Map();
      const edges = new Map();
      let rootPosition = null;
      this.svg.querySelectorAll(this.nodeSelector).forEach(element => {
        const match = /translate\(\s*(-?[\d.]+)[\s,]+(-?[\d.]+)\s*\)/.exec(element.getAttribute("transform") || "");
        if (match) {
          nodes.set(element.dataset.nodeId, { x: Number(match[1]), y: Number(match[2]) });
        }
      });
      this.svg.querySelectorAll(`.${this.prefix}-edge`).forEach(element => {
        edges.set(`${element.dataset.parentId}->${element.dataset.childId}`, {
          x1: Number(element.getAttribute("x1")),
          y1: Number(element.getAttribute("y1")),
          x2: Number(element.getAttribute("x2")),
          y2: Number(element.getAttribute("y2"))
        });
      });
      const rootLabel = this.svg.querySelector(this.rootLabelSelector);
      const rootMatch = rootLabel
        ? /translate\(\s*(-?[\d.]+)[\s,]+(-?[\d.]+)\s*\)/.exec(rootLabel.getAttribute("transform") || "")
        : null;
      if (rootMatch) {
        rootPosition = { x: Number(rootMatch[1]), y: Number(rootMatch[2]) };
      }
      return { nodes, edges, rootPosition };
    }

    createEdge({
      parentId,
      childId,
      parentPosition,
      childPosition,
      nodeRadius,
      isConnecting,
      animateConnection = false,
      isPath,
      previousEdge,
      reduceMotion
    }) {
      const deltaX = childPosition.x - parentPosition.x;
      const deltaY = childPosition.y - parentPosition.y;
      const distance = Math.hypot(deltaX, deltaY);
      const startOffset = nodeRadius + 3;
      const endOffset = nodeRadius + 7;
      const endX = childPosition.x - deltaX / distance * endOffset;
      const endY = childPosition.y - deltaY / distance * endOffset;
      const classes = [`${this.prefix}-edge`, "dsv-tree-edge"];
      if (isPath) classes.push("is-path");
      if (isConnecting) classes.push("is-connecting");
      const attributes = {
        x1: parentPosition.x + deltaX / distance * startOffset,
        y1: parentPosition.y + deltaY / distance * startOffset,
        x2: endX,
        y2: endY,
        class: classes.join(" "),
        "data-parent-id": parentId,
        "data-child-id": childId
      };
      const marker = isConnecting ? "arrow-new" : isPath ? "arrow-current" : "arrow";
      const arrowClass = marker === "arrow" ? "arrow-default" : marker;
      const wipeConnection = animateConnection && !reduceMotion;
      if (!wipeConnection) {
        attributes["marker-end"] = `url(#${this.prefix}-${marker})`;
      }
      const edge = this.createElement("line", attributes);
      const destination = { x1: attributes.x1, y1: attributes.y1, x2: attributes.x2, y2: attributes.y2 };
      const motion = !reduceMotion && previousEdge
        && Object.keys(destination).some(attribute => previousEdge[attribute] !== destination[attribute])
        ? { element: edge, from: previousEdge, to: destination }
        : null;
      let arrowhead = null;

      if (isConnecting) {
        edge.dataset.connecting = "true";
      }
      if (wipeConnection) {
        const angle = Math.atan2(deltaY, deltaX) * 180 / Math.PI;
        const wipeId = `${this.prefix}-wipe-${++this.wipeId}`;
        const clipPath = this.createElement("clipPath", { id: wipeId, clipPathUnits: "userSpaceOnUse" });
        const rect = this.createElement("rect", {
          x: startOffset,
          y: -24,
          width: 0,
          height: 48,
          transform: `translate(${parentPosition.x} ${parentPosition.y}) rotate(${angle})`
        });
        clipPath.append(rect);
        this.svg.querySelector("defs").append(clipPath);
        edge.dataset.wipeId = wipeId;
        edge.dataset.wipeLength = String(distance - startOffset + 1);
        edge.dataset.finalMarker = marker;
        edge.setAttribute("clip-path", `url(#${wipeId})`);
        arrowhead = this.createElement("path", {
          d: "M -9 -5 L 0 0 L -9 5",
          class: `${this.prefix}-${arrowClass} ${this.prefix}-connecting-arrowhead dsv-tree-${arrowClass} dsv-tree-connecting-arrowhead`,
          transform: `translate(${endX} ${endY}) rotate(${angle})`,
          "data-arrow-for": childId,
          "clip-path": `url(#${wipeId})`
        });
      }
      return { edge, arrowhead, motion };
    }

    finalizeConnection(connection, token) {
      if (token !== this.animationToken || !connection.edge.isConnected) {
        return;
      }
      connection.edge.setAttribute("marker-end", `url(#${this.prefix}-${connection.edge.dataset.finalMarker})`);
      connection.edge.removeAttribute("clip-path");
      connection.arrowhead.remove();
      if (connection.edge.dataset.wipeId) {
        this.svg.querySelector(`#${connection.edge.dataset.wipeId}`)?.remove();
      }
      delete connection.edge.dataset.wipeId;
      delete connection.edge.dataset.wipeLength;
      delete connection.edge.dataset.finalMarker;
    }

    cancelAnimation() {
      cancelAnimationFrame(this.frameRequest);
      this.frameRequest = 0;
      this.animationToken++;
    }

    animateLayout({ nodeMotions, edgeMotions, connections, duration }) {
      this.cancelAnimation();
      const token = this.animationToken;
      for (const motion of nodeMotions) {
        motion.element.setAttribute("transform", `translate(${motion.from.x} ${motion.from.y})`);
      }
      for (const motion of edgeMotions) {
        for (const attribute of ["x1", "y1", "x2", "y2"]) {
          motion.element.setAttribute(attribute, motion.from[attribute]);
        }
      }
      const wipes = connections.map(connection => {
        const wipeRect = this.svg.querySelector(`#${connection.edge.dataset.wipeId} rect`);
        const wipeLength = Number(connection.edge.dataset.wipeLength);
        wipeRect.setAttribute("width", "0");
        return { ...connection, wipeRect, wipeLength };
      });
      const wipeDuration = wipes.length > 0
        ? Math.max(200, (duration === 0 ? 700 : duration) * .4)
        : 0;

      const finishLayout = () => {
        for (const motion of nodeMotions) {
          motion.element.setAttribute("transform", `translate(${motion.to.x} ${motion.to.y})`);
        }
        for (const motion of edgeMotions) {
          for (const attribute of ["x1", "y1", "x2", "y2"]) {
            motion.element.setAttribute(attribute, motion.to[attribute]);
          }
        }
        if (wipes.length === 0) {
          return;
        }
        const wipeStartedAt = performance.now();
        const updateWipe = now => {
          if (token !== this.animationToken) {
            return;
          }
          const progress = Math.max(0, Math.min(1, (now - wipeStartedAt) / wipeDuration));
          for (const wipe of wipes) {
            wipe.wipeRect.setAttribute("width", String(wipe.wipeLength * progress));
          }
          if (progress < 1) {
            this.frameRequest = requestAnimationFrame(updateWipe);
          } else {
            this.frameRequest = 0;
            for (const connection of wipes) {
              this.finalizeConnection(connection, token);
            }
          }
        };
        this.frameRequest = requestAnimationFrame(updateWipe);
      };

      if (duration === 0) {
        finishLayout();
        return wipeDuration;
      }

      const startedAt = performance.now();
      const updateLayout = now => {
        if (token !== this.animationToken) {
          return;
        }
        const progress = Math.max(0, Math.min(1, (now - startedAt) / duration));
        const eased = 1 - Math.pow(1 - progress, 3);
        for (const motion of nodeMotions) {
          const x = motion.from.x + (motion.to.x - motion.from.x) * eased;
          const y = motion.from.y + (motion.to.y - motion.from.y) * eased;
          motion.element.setAttribute("transform", `translate(${x} ${y})`);
        }
        for (const motion of edgeMotions) {
          for (const attribute of ["x1", "y1", "x2", "y2"]) {
            const value = motion.from[attribute] + (motion.to[attribute] - motion.from[attribute]) * eased;
            motion.element.setAttribute(attribute, value);
          }
        }
        if (progress < 1) {
          this.frameRequest = requestAnimationFrame(updateLayout);
        } else {
          this.frameRequest = 0;
          finishLayout();
        }
      };
      this.frameRequest = requestAnimationFrame(updateLayout);
      return duration + wipeDuration;
    }
  };
})();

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
const themeButton = sideTools.querySelector(".tool-toggle-theme-mode .tool-button");
const colorSchemeMeta = document.querySelector("meta[name='color-scheme']");
const themeColorMeta = document.querySelector("meta[name='theme-color']");
const systemColorScheme = window.matchMedia("(prefers-color-scheme: dark)");
let scrollFrame = 0;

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

applyStoredColorScheme();
updateScrollTools();
