window.DSV.AnimationController = class AnimationController {
  constructor({
    root = document,
    visualizationPanel,
    canvasTarget,
    preferencePrefix = "visualization",
    onRender = () => { },
    onComplete = () => { },
    onRestore = () => { },
    onStatus = () => { }
  }) {
    this.visualizationPanel = visualizationPanel;
    this.canvasTarget = canvasTarget || visualizationPanel;
    this.preferencePrefix = preferencePrefix;
    this.onRender = onRender;
    this.onComplete = onComplete;
    this.onRestore = onRestore;
    this.onStatus = onStatus;
    this.animationControls = root.querySelector("#animation-controls");
    this.stepCount = root.querySelector("#animation-step");
    this.progress = root.querySelector("#animation-progress");
    this.undoButton = root.querySelector("#undo-button");
    this.stepBackButton = root.querySelector("#step-back-button");
    this.playButton = root.querySelector("#play-button");
    this.playIcon = root.querySelector("#play-icon");
    this.playText = root.querySelector("#play-text");
    this.stepForwardButton = root.querySelector("#step-forward-button");
    this.skipForwardButton = root.querySelector("#skip-forward-button");
    this.speedInput = root.querySelector("#animation-speed");
    this.speedValue = root.querySelector("#speed-value");
    this.sizeForm = root.querySelector("#canvas-size-form");
    this.widthInput = root.querySelector("#canvas-width");
    this.heightInput = root.querySelector("#canvas-height");
    this.moveControlsButton = root.querySelector("#move-controls-button");
    this.motionPreference = window.matchMedia("(prefers-reduced-motion: reduce)");
    this.history = [];
    this.future = [];
    this.activeAnimation = null;
    this.playTimer = 0;
    this.frameAnimationDuration = 0;
    this.speed = this.readNumberPreference("animation-speed", 1, 0.5, 3);
    this.controlsAtTop = this.readPreference("controls-position") === "top";

    this.widthInput.value = String(this.readNumberPreference("canvas-width", 1000, 320, 1400));
    this.heightInput.value = String(this.readNumberPreference("canvas-height", 500, 260, 1200));
    this.speedInput.value = String(this.speed);
    this.speedValue.value = `${this.speed}×`;
    this.speedInput.setAttribute("aria-valuetext", `${this.speed} 倍速`);
    this.bindEvents();
    this.applyCanvasSize(false);
    this.positionControls();
    this.render();
  }

  get isActive() {
    return Boolean(this.activeAnimation);
  }

  get isPlaying() {
    return Boolean(this.activeAnimation?.playing);
  }

  get currentFrame() {
    return this.activeAnimation ? this.activeAnimation.frames[this.activeAnimation.index] : null;
  }

  readPreference(key) {
    try {
      return localStorage.getItem(`${this.preferencePrefix}-${key}`);
    } catch {
      return null;
    }
  }

  writePreference(key, value) {
    try {
      localStorage.setItem(`${this.preferencePrefix}-${key}`, value);
    } catch { }
  }

  readNumberPreference(key, fallback, min, max) {
    const number = Number(this.readPreference(key));
    return Number.isFinite(number) && number >= min && number <= max ? number : fallback;
  }

  clearPlayTimer() {
    window.clearTimeout(this.playTimer);
    this.playTimer = 0;
  }

  render() {
    const isActive = this.isActive;
    const isPlaying = this.isPlaying;
    const canGoBack = isActive
      ? this.activeAnimation.index > 0 || this.history.length > 0
      : this.history.length > 0;

    this.undoButton.disabled = !isActive && this.history.length === 0;
    this.stepBackButton.disabled = !canGoBack;
    this.playButton.disabled = !isActive && this.future.length === 0;
    this.stepForwardButton.disabled = isPlaying || (!isActive && this.future.length === 0);
    this.skipForwardButton.disabled = !isActive && this.future.length === 0;
    this.playText.textContent = isPlaying ? "暂停" : "播放";
    this.playIcon.className = isPlaying ? "fa-solid fa-pause" : "fa-solid fa-play";
    this.progress.max = isActive ? Math.max(1, this.activeAnimation.frames.length - 1) : 1;
    this.progress.value = isActive ? this.activeAnimation.index : 0;
    this.stepCount.value = isActive ? `${this.activeAnimation.index + 1} / ${this.activeAnimation.frames.length}` : "等待操作";
    const animationDuration = this.onRender(this.currentFrame, this);
    if (Number.isFinite(animationDuration)) {
      this.frameAnimationDuration = animationDuration;
    }
  }

  scheduleNextFrame() {
    this.clearPlayTimer();
    if (!this.isPlaying) {
      return;
    }

    this.playTimer = window.setTimeout(() => {
      if (!this.isPlaying) {
        return;
      }

      const lastIndex = this.activeAnimation.frames.length - 1;
      if (this.activeAnimation.index < lastIndex) {
        this.activeAnimation.index++;
        this.render();
      }

      if (this.activeAnimation.index === lastIndex) {
        this.finishCommand();
      } else {
        this.scheduleNextFrame();
      }
    }, Math.max(120, 700 / this.speed, this.frameAnimationDuration + 50));
  }

  beginCommand({ label, result, frames, before, recordHistory = true }) {
    this.clearPlayTimer();
    this.future = [];
    this.activeAnimation = {
      label,
      result,
      frames,
      before,
      recordHistory,
      index: 0,
      playing: !this.motionPreference.matches
    };
    this.onStatus(`正在执行：${label}`);
    this.render();
    this.scheduleNextFrame();
  }

  finishCommand() {
    if (!this.activeAnimation) {
      return;
    }

    const completed = this.activeAnimation;
    const shouldContinue = completed.playing && this.future.length > 0;
    this.clearPlayTimer();
    this.activeAnimation = null;

    if (completed.recordHistory) {
      this.history.push({
        label: completed.label,
        result: completed.result,
        frames: completed.frames,
        before: completed.before,
        recordHistory: completed.recordHistory
      });
    }

    this.onComplete(completed, this);
    this.onStatus(completed.result);

    if (shouldContinue) {
      const next = this.future.shift();
      this.activeAnimation = { ...next, index: 0, playing: true };
      this.onStatus(`正在执行：${next.label}`);
    }

    this.render();
    this.scheduleNextFrame();
  }

  reset() {
    this.clearPlayTimer();
    this.history = [];
    this.future = [];
    this.activeAnimation = null;
    this.render();
  }

  undoCommand() {
    if (!this.activeAnimation && this.history.length === 0) {
      return;
    }

    this.clearPlayTimer();
    const command = this.activeAnimation || this.history.pop();
    this.future.unshift(command);
    this.activeAnimation = null;
    this.onRestore(command.before, command, this);
    this.onStatus(`已撤销：${command.label}，可向前重做`);
    this.render();
  }

  stepBack() {
    this.clearPlayTimer();

    if (!this.activeAnimation) {
      const previous = this.history.pop();
      this.activeAnimation = {
        ...previous,
        index: Math.max(0, previous.frames.length - 2),
        playing: false
      };
      this.onStatus(`已回退到：${previous.label} 的上一步`);
      this.render();
      return;
    }

    this.activeAnimation.playing = false;

    if (this.activeAnimation.index > 0) {
      this.activeAnimation.index--;
      this.render();
      return;
    }

    if (this.history.length > 0) {
      this.future.unshift(this.activeAnimation);
      const previous = this.history.pop();
      this.activeAnimation = {
        ...previous,
        index: previous.frames.length - 1,
        playing: false
      };
      this.onStatus(`已回退到：${previous.label} 的末尾步骤`);
      this.render();
    }
  }

  togglePlay() {
    if (!this.activeAnimation) {
      const next = this.future.shift();
      if (!next) {
        return;
      }

      this.activeAnimation = { ...next, index: 0, playing: true };
      this.onStatus(`正在执行：${next.label}`);
      this.render();
      this.scheduleNextFrame();
      return;
    }

    this.activeAnimation.playing = !this.activeAnimation.playing;
    if (!this.activeAnimation.playing) {
      this.clearPlayTimer();
    }
    this.render();
    this.scheduleNextFrame();
  }

  stepForward() {
    if (this.activeAnimation?.playing) {
      return;
    }

    if (!this.activeAnimation) {
      const next = this.future.shift();
      if (!next) {
        return;
      }

      this.activeAnimation = { ...next, index: 0, playing: false };
      this.onStatus(`已前进到：${next.label} 的起始步骤`);
      this.render();
      return;
    }

    const lastIndex = this.activeAnimation.frames.length - 1;
    if (this.activeAnimation.index < lastIndex) {
      this.activeAnimation.index++;
      this.render();
      if (this.activeAnimation.index === lastIndex) {
        this.finishCommand();
      }
    }
  }

  skipForward() {
    if (!this.activeAnimation) {
      const next = this.future.shift();
      if (!next) {
        return;
      }
      this.activeAnimation = { ...next, index: 0, playing: false };
    }

    this.clearPlayTimer();
    this.activeAnimation.playing = false;
    this.activeAnimation.index = this.activeAnimation.frames.length - 1;
    this.render();
    this.finishCommand();
  }

  syncSpeed() {
    this.speed = Number(this.speedInput.value);
    this.speedValue.value = `${this.speed}×`;
    this.speedInput.setAttribute("aria-valuetext", `${this.speed} 倍速`);
    this.writePreference("animation-speed", String(this.speed));
    this.scheduleNextFrame();
  }

  applyCanvasSize(persist) {
    const width = Math.min(1400, Math.max(320, Number(this.widthInput.value) || 1000));
    const height = Math.min(1200, Math.max(260, Number(this.heightInput.value) || 500));

    this.widthInput.value = String(width);
    this.heightInput.value = String(height);
    this.canvasTarget.style.setProperty("--visualization-canvas-width", `${width}px`);
    this.canvasTarget.style.setProperty("--visualization-canvas-height", `${height}px`);

    if (persist) {
      this.writePreference("canvas-width", String(width));
      this.writePreference("canvas-height", String(height));
    }
  }

  positionControls(focusButton = false) {
    if (this.controlsAtTop) {
      this.visualizationPanel.before(this.animationControls);
    } else {
      this.visualizationPanel.after(this.animationControls);
    }

    this.moveControlsButton.textContent = this.controlsAtTop ? "移至底部" : "移至顶部";
    if (focusButton) {
      this.moveControlsButton.focus({ preventScroll: true });
    }
  }

  bindEvents() {
    this.undoButton.addEventListener("click", () => this.undoCommand());
    this.stepBackButton.addEventListener("click", () => this.stepBack());
    this.playButton.addEventListener("click", () => this.togglePlay());
    this.stepForwardButton.addEventListener("click", () => this.stepForward());
    this.skipForwardButton.addEventListener("click", () => this.skipForward());
    this.speedInput.addEventListener("input", () => this.syncSpeed());

    this.sizeForm.addEventListener("submit", (event) => {
      event.preventDefault();
      this.applyCanvasSize(true);
      this.onStatus(`画布尺寸已更新为 ${this.widthInput.value} × ${this.heightInput.value}。`);
    });

    this.moveControlsButton.addEventListener("click", () => {
      this.controlsAtTop = !this.controlsAtTop;
      this.writePreference("controls-position", this.controlsAtTop ? "top" : "bottom");
      this.positionControls(true);
    });

    this.motionPreference.addEventListener("change", () => {
      if (this.motionPreference.matches && this.isPlaying) {
        this.clearPlayTimer();
        this.activeAnimation.playing = false;
        this.render();
      }
    });

    document.addEventListener("visibilitychange", () => {
      if (document.hidden && this.isPlaying) {
        this.clearPlayTimer();
        this.activeAnimation.playing = false;
        this.render();
      }
    });
  }
};
