(() => {
  const { catalog, siteRoot } = window.DSV;
  const siteUrl = (path) => new URL(path, siteRoot).href;

  function renderDirectory() {
    return catalog.map((group) => `
      <section class="directory-group" aria-labelledby="directory-${group.id}">
        <h3 id="directory-${group.id}">${group.title}</h3>
        <ul>
          ${group.algorithms.map((algorithm) => `
            <li><a href="${algorithm.href}">${algorithm.name}</a></li>`).join("")}
        </ul>
      </section>`).join("");
  }

  class DsvHeader extends HTMLElement {
    connectedCallback() {
      if (this.dataset.rendered) {
        return;
      }

      this.innerHTML = `
        <header class="site-header">
          <div class="header-inner">
            <a class="brand" href="${siteUrl("./index.html#top")}" aria-label="数据结构可视化首页">
              <img src="${siteUrl("./assets/images/Jackie.svg")}" alt="Jackie 签名" width="114" height="51">
              <span class="brand-divider" aria-hidden="true"></span>
              <span class="brand-text">数据结构算法可视化</span>
            </a>
            <nav class="site-nav" aria-label="主导航">
              <button class="menu-button directory-button" type="button" popovertarget="algorithm-directory"
                popovertargetaction="toggle" aria-controls="algorithm-directory" aria-expanded="false">目录</button>
            </nav>
            <nav id="algorithm-directory" class="algorithm-directory" popover="auto" aria-label="算法目录">
              <div class="directory-scroll">
                <div class="directory-grid">${renderDirectory()}</div>
              </div>
            </nav>
          </div>
        </header>`;
      this.dataset.rendered = "true";
    }
  }

  class DsvTools extends HTMLElement {
    connectedCallback() {
      if (this.dataset.rendered) {
        return;
      }

      this.innerHTML = `
        <aside class="side-tools" aria-label="页面工具">
          <ul id="side-tools-list" class="side-tools-list side-tools-show-handle border-box" aria-label="页面设置"
            aria-hidden="true" inert>
            <li class="tools-item tool-font-adjust-plus flex-center">
              <button class="tool-button" type="button" aria-label="放大页面字体" title="放大字体">
                <i class="fa-solid fa-magnifying-glass-plus" aria-hidden="true"></i>
              </button>
            </li>
            <li class="tools-item tool-font-adjust-minus flex-center">
              <button class="tool-button" type="button" aria-label="缩小页面字体" title="缩小字体">
                <i class="fa-solid fa-magnifying-glass-minus" aria-hidden="true"></i>
              </button>
            </li>
            <li class="tools-item tool-toggle-theme-mode flex-center">
              <button class="tool-button" type="button" aria-label="切换到深色主题" aria-pressed="false" title="切换主题">
                <i class="fa-solid fa-moon theme-icon" aria-hidden="true"></i>
                <i class="fa-solid fa-sun theme-icon" aria-hidden="true"></i>
              </button>
            </li>
            <li class="tools-item tool-scroll-to-bottom flex-center">
              <button class="tool-button" type="button" aria-label="滚动到页面底部" title="滚动到底部">
                <i class="fa-solid fa-down-long arrow-down" aria-hidden="true"></i>
              </button>
            </li>
          </ul>
          <ul class="exposed-tools-list border-box">
            <li class="tools-item tool-toggle-show flex-center">
              <button class="tool-button tool-toggle-button" type="button" aria-label="展开页面工具" aria-expanded="false"
                aria-controls="side-tools-list" title="页面设置">
                <i class="fa-solid fa-gear tool-gear" aria-hidden="true"></i>
              </button>
            </li>
            <li class="tools-item tool-scroll-to-top flex-center show-percent" hidden>
              <button class="tool-button scroll-top-button" type="button" aria-label="返回顶部" title="返回顶部">
                <i class="fa-solid fa-up-long arrow" aria-hidden="true"></i>
                <span class="percent" aria-hidden="true">0%</span>
              </button>
            </li>
          </ul>
        </aside>`;
      this.dataset.rendered = "true";
    }
  }

  class DsvFooter extends HTMLElement {
    connectedCallback() {
      if (this.dataset.rendered) {
        return;
      }

      this.innerHTML = `
        <footer class="site-footer">
          <div class="container footer-bottom">
            <div class="github-profile">
              <img class="github-logo" src="${siteUrl("./assets/images/GitHub.svg")}" width="24" height="24" alt="GitHub">
              <a href="https://github.com/Wu-Jackie" target="_blank" rel="noopener noreferrer"
                aria-label="访问Jackie的GitHub主页">Jackie</a>
            </div>
            <span>無限進步</span>
          </div>
        </footer>`;
      this.dataset.rendered = "true";
    }
  }

  class DsvAnimationControls extends HTMLElement {
    connectedCallback() {
      if (this.dataset.rendered) {
        return;
      }

      this.innerHTML = `
        <section id="animation-controls" class="visualization-panel animation-controls" aria-labelledby="animation-title">
          <div class="visualization-panel-heading">
            <div>
              <span class="visualization-section-label">ANIMATION CONTROLS</span>
              <h2 id="animation-title">通用动画控制</h2>
            </div>
            <button id="move-controls-button" class="visualization-button" type="button">移至顶部</button>
          </div>

          <div class="animation-settings">
            <div class="playback-buttons" role="group" aria-label="动画播放控制">
              <button id="undo-button" class="visualization-button" type="button">
                <i class="fa-solid fa-rotate-left" aria-hidden="true"></i><span>撤销操作</span>
              </button>
              <button id="step-back-button" class="visualization-button" type="button">
                <i class="fa-solid fa-backward-step" aria-hidden="true"></i><span>后退一步</span>
              </button>
              <button id="play-button" class="visualization-button" type="button">
                <i id="play-icon" class="fa-solid fa-play" aria-hidden="true"></i><span id="play-text">播放</span>
              </button>
              <button id="step-forward-button" class="visualization-button" type="button">
                <i class="fa-solid fa-forward-step" aria-hidden="true"></i><span>向前一步</span>
              </button>
              <button id="skip-forward-button" class="visualization-button" type="button">
                <i class="fa-solid fa-forward-fast" aria-hidden="true"></i><span>快进</span>
              </button>
            </div>

            <div class="speed-control">
              <div class="speed-label-row">
                <label for="animation-speed">动画速度</label>
                <output id="speed-value" for="animation-speed">1×</output>
              </div>
              <input id="animation-speed" name="speed" type="range" min="0.5" max="3" step="0.25" value="1">
            </div>

            <form id="canvas-size-form" class="canvas-size-form" method="get" aria-label="调整画布尺寸">
              <div class="canvas-field">
                <label for="canvas-width">宽度</label>
                <input id="canvas-width" name="width" type="number" min="320" max="1400" step="20" value="1000"
                  inputmode="numeric" required>
              </div>
              <div class="canvas-field">
                <label for="canvas-height">高度</label>
                <input id="canvas-height" name="height" type="number" min="260" max="1200" step="20" value="500"
                  inputmode="numeric" required>
              </div>
              <button class="visualization-button" type="submit">应用尺寸</button>
            </form>
          </div>
        </section>`;
      this.dataset.rendered = "true";
    }
  }

  customElements.define("dsv-animation-controls", DsvAnimationControls);
  customElements.define("dsv-header", DsvHeader);
  customElements.define("dsv-tools", DsvTools);
  customElements.define("dsv-footer", DsvFooter);
})();
