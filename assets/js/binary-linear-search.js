(() => {
  const DEFAULT_VALUES = [1, 3, 5, 7, 9, 11, 13, 15];
  const DEFAULT_TARGET = 7;
  const MAX_ELEMENTS = 30;
  const MIN_VALUE = -999999;
  const MAX_VALUE = 999999;
  const searchDemo = document.querySelector(".visualization-demo");
  const searchForm = document.getElementById("search-form");
  const arrayInput = document.getElementById("array-values");
  const targetInput = document.getElementById("search-target");
  const applyArrayButton = document.getElementById("apply-array-button");
  const linearButton = document.getElementById("linear-search-button");
  const binaryButton = document.getElementById("binary-search-button");
  const resetButton = document.getElementById("reset-button");
  const operationResult = document.getElementById("operation-result");
  const arrayView = document.getElementById("search-array");
  const linearCode = document.getElementById("linear-code");
  const binaryCode = document.getElementById("binary-code");
  const activeAlgorithm = document.getElementById("active-algorithm");
  const targetValue = document.getElementById("target-value");
  const comparisonCount = document.getElementById("comparison-count");
  const indexValue = document.getElementById("index-value");
  const lowValue = document.getElementById("low-value");
  const midValue = document.getElementById("mid-value");
  const highValue = document.getElementById("high-value");
  const resultValue = document.getElementById("result-value");
  const stepDescription = document.getElementById("step-description");

  function createBaseFrame(values, target, algorithm = null) {
    return {
      values: [...values],
      target,
      algorithm,
      operation: algorithm,
      codeLine: 0,
      index: null,
      currentIndex: null,
      low: null,
      mid: null,
      high: null,
      comparisons: 0,
      visited: [],
      eliminated: [],
      result: null,
      foundIndex: null,
      showResult: false,
      description: "等待执行查找操作。"
    };
  }

  function cloneFrame(frame) {
    return {
      ...frame,
      values: [...frame.values],
      visited: [...frame.visited],
      eliminated: [...frame.eliminated]
    };
  }

  function createIdleFrame(values, target, description, operation = null) {
    return {
      ...createBaseFrame(values, target),
      operation,
      description
    };
  }

  let displayedFrame = createIdleFrame(
    DEFAULT_VALUES,
    DEFAULT_TARGET,
    "默认有序数组已就绪，可以选择线性查找或二分查找。"
  );
  let arrayDirty = false;

  function buildLinearFrames(values, target) {
    const frames = [];
    const state = createBaseFrame(values, target, "linear");
    const visited = new Set();
    const eliminated = new Set();

    function capture(codeLine, description) {
      state.codeLine = codeLine;
      state.description = description;
      frames.push({
        ...state,
        values: [...state.values],
        visited: [...visited],
        eliminated: [...eliminated]
      });
    }

    capture(1, `调用 linearSearch(array, ${target})，在 ${values.length} 个有序元素中查找目标。`);
    state.index = 0;
    capture(2, "初始化 index = 0，从数组第一个元素开始。 ");

    while (state.index < values.length) {
      const index = state.index;
      const value = values[index];
      state.currentIndex = index;
      state.comparisons++;
      capture(3, `检查 array[${index}] = ${value}：${value} < ${target} 是否成立。`);

      if (value < target) {
        visited.add(index);
        state.index++;
        state.currentIndex = null;
        capture(4, `${value} 小于目标 ${target}，index 前进到 ${state.index}。`);
      } else {
        break;
      }
    }

    const index = state.index;
    state.currentIndex = index < values.length ? index : null;
    if (index >= values.length) {
      capture(3, `index = ${index} 已到达数组末尾，退出循环。`);
    }

    if (index < values.length) {
      state.comparisons++;
      capture(5, `检查终止位置：array[${index}] = ${values[index]}，${values[index]} != ${target} 是否成立。`);
    } else {
      capture(5, `index == array.length（${index} == ${values.length}），目标不存在。`);
    }

    state.showResult = true;
    if (index >= values.length || values[index] !== target) {
      state.result = -1;
      capture(6, index >= values.length
        ? `目标 ${target} 大于已扫描范围内的所有元素，返回 −1。`
        : `array[${index}] = ${values[index]} 已大于目标 ${target}，利用有序性提前停止，返回 −1。`);
    } else {
      state.result = index;
      state.foundIndex = index;
      capture(7, `array[${index}] 等于目标 ${target}，返回第一个目标下标 ${index}。`);
    }

    return frames;
  }

  function buildBinaryFrames(values, target) {
    const frames = [];
    const state = createBaseFrame(values, target, "binary");
    const visited = new Set();
    const eliminated = new Set();

    function capture(codeLine, description) {
      state.codeLine = codeLine;
      state.description = description;
      frames.push({
        ...state,
        values: [...state.values],
        visited: [...visited],
        eliminated: [...eliminated]
      });
    }

    capture(1, `调用 binarySearch(array, ${target})，在 ${values.length} 个有序元素中查找目标。`);
    state.low = 0;
    capture(2, "初始化 low = 0，搜索区间从第一个元素开始。 ");
    state.high = values.length - 1;
    capture(3, `初始化 high = ${state.high}，搜索区间覆盖整个数组。`);

    while (state.low <= state.high) {
      capture(4, `low = ${state.low}，high = ${state.high}，low <= high，继续查找。`);
      state.mid = Math.floor((state.low + state.high) / 2);
      state.currentIndex = state.mid;
      capture(5, `mid = floor((${state.low} + ${state.high}) / 2) = ${state.mid}，读取中间元素 ${values[state.mid]}。`);

      const mid = state.mid;
      const value = values[mid];
      state.comparisons++;
      capture(6, `比较 array[${mid}] = ${value} 与目标 ${target}：二者是否相等。`);

      if (value === target) {
        state.result = mid;
        state.foundIndex = mid;
        state.showResult = true;
        capture(7, `中间元素等于目标 ${target}，返回首先命中的下标 ${mid}。`);
        return frames;
      }

      state.comparisons++;
      capture(8, `中间元素不等于目标，继续判断 ${value} < ${target} 是否成立。`);
      if (value < target) {
        const previousLow = state.low;
        for (let index = state.low; index <= mid; index++) {
          eliminated.add(index);
        }
        state.low = mid + 1;
        state.currentIndex = null;
        capture(9, `${value} 小于目标，排除下标 ${previousLow} 到 ${mid}，low 更新为 ${state.low}。`);
      } else {
        capture(10, `${value} 大于目标，目标只可能位于当前中间位置的左侧。`);
        for (let index = mid; index <= state.high; index++) {
          eliminated.add(index);
        }
        state.high = mid - 1;
        state.currentIndex = null;
        capture(11, `排除下标 ${mid} 到 ${state.high + 1}，high 更新为 ${state.high}。`);
      }
    }

    capture(4, `low = ${state.low} 已大于 high = ${state.high}，搜索区间为空。`);
    state.mid = null;
    state.currentIndex = null;
    state.result = -1;
    state.showResult = true;
    capture(12, `所有可能位置均已排除，目标 ${target} 不存在，返回 −1。`);
    return frames;
  }

  function createPointer(name, className) {
    const pointer = document.createElement("span");
    pointer.className = `search-pointer ${className}`;
    pointer.textContent = name;
    return pointer;
  }

  function renderArray(frame) {
    const valueCounts = new Map();
    const valueOccurrences = new Map();
    const visited = new Set(frame.visited);
    const eliminated = new Set(frame.eliminated);

    for (const value of frame.values) {
      valueCounts.set(value, (valueCounts.get(value) || 0) + 1);
    }

    const cells = frame.values.map((value, index) => {
      const cell = document.createElement("li");
      const occurrence = (valueOccurrences.get(value) || 0) + 1;
      const duplicateCount = valueCounts.get(value);
      const isDuplicate = duplicateCount > 1;
      const isVisited = visited.has(index);
      const isEliminated = eliminated.has(index);
      const isCurrent = frame.currentIndex === index && !frame.showResult;
      const isFound = frame.showResult && frame.result === index;
      const isStop = frame.showResult && frame.result === -1 && frame.currentIndex === index;
      const pointers = [];
      valueOccurrences.set(value, occurrence);

      cell.className = "search-cell";
      cell.classList.toggle("is-visited", isVisited);
      cell.classList.toggle("is-eliminated", isEliminated);
      cell.classList.toggle("is-current", isCurrent);
      cell.classList.toggle("is-found", isFound);
      cell.classList.toggle("is-stop", isStop);
      if (isCurrent) {
        cell.setAttribute("aria-current", "true");
      }

      if (frame.algorithm === "binary" && !frame.showResult) {
        if (frame.low === index) pointers.push("low");
        if (frame.mid === index) pointers.push("mid");
        if (frame.high === index) pointers.push("high");
      }

      const indexLabel = document.createElement("span");
      indexLabel.className = "search-cell-index";
      indexLabel.textContent = String(index);
      const valueLabel = document.createElement("span");
      valueLabel.className = "search-cell-value";
      valueLabel.textContent = String(value);
      cell.append(indexLabel, valueLabel);

      if (isDuplicate) {
        const duplicate = document.createElement("span");
        duplicate.className = "search-duplicate";
        duplicate.textContent = `#${occurrence}`;
        duplicate.setAttribute("aria-hidden", "true");
        cell.append(duplicate);
      }

      if (pointers.length > 0) {
        const pointerList = document.createElement("span");
        pointerList.className = "search-pointer-list";
        pointerList.setAttribute("aria-hidden", "true");
        for (const pointer of pointers) {
          pointerList.append(createPointer(pointer, `is-${pointer}`));
        }
        cell.append(pointerList);
      }

      const states = [];
      if (isVisited) states.push("已扫描");
      if (isEliminated) states.push("已排除");
      if (isCurrent) states.push("当前比较");
      if (isFound) states.push("找到目标");
      if (isStop) states.push("提前停止位置");
      if (pointers.length > 0) states.push(`指针 ${pointers.join("、")}`);
      const duplicateDescription = isDuplicate ? `，相同值第 ${occurrence} 个，共 ${duplicateCount} 个` : "";
      cell.setAttribute("aria-label", `下标 ${index}，值 ${value}${duplicateDescription}${states.length > 0 ? `，${states.join("，")}` : ""}`);
      return cell;
    });

    arrayView.replaceChildren(...cells);
  }

  function updateAlgorithmControls(controller) {
    const isActive = controller.isActive;
    arrayInput.disabled = isActive;
    targetInput.disabled = isActive;
    applyArrayButton.disabled = isActive;
    linearButton.disabled = isActive;
    binaryButton.disabled = isActive;
    resetButton.disabled = isActive || displayedFrame.operation === null;
  }

  function renderSearch(frame, controller) {
    const currentFrame = frame || displayedFrame;
    const algorithm = currentFrame.algorithm;
    linearCode.hidden = algorithm === "binary";
    binaryCode.hidden = algorithm !== "binary";
    activeAlgorithm.value = algorithm === "linear" ? "线性查找" : algorithm === "binary" ? "二分查找" : "未执行查找";

    for (const metric of document.querySelectorAll("[data-search-algorithm]")) {
      metric.hidden = algorithm !== null && metric.dataset.searchAlgorithm !== algorithm;
    }

    for (const line of document.querySelectorAll(".search-code [data-line]")) {
      const parentAlgorithm = line.closest(".search-code").id === "binary-code" ? "binary" : "linear";
      line.classList.toggle("is-active", parentAlgorithm === algorithm && Number(line.dataset.line) === currentFrame.codeLine);
    }

    renderArray(currentFrame);
    targetValue.value = String(currentFrame.target);
    comparisonCount.value = String(currentFrame.comparisons);
    indexValue.value = algorithm === "linear" && currentFrame.index !== null ? String(currentFrame.index) : "—";
    lowValue.value = algorithm === "binary" && currentFrame.low !== null ? String(currentFrame.low) : "—";
    midValue.value = algorithm === "binary" && currentFrame.mid !== null ? String(currentFrame.mid) : "—";
    highValue.value = algorithm === "binary" && currentFrame.high !== null ? String(currentFrame.high) : "—";
    resultValue.value = currentFrame.showResult ? String(currentFrame.result) : "—";
    stepDescription.textContent = currentFrame.description;
    updateAlgorithmControls(controller);
  }

  function syncInputs(frame) {
    arrayInput.value = frame.values.join(", ");
    targetInput.value = String(frame.target);
    arrayInput.setCustomValidity("");
    targetInput.setCustomValidity("");
    arrayInput.setAttribute("aria-invalid", "false");
    targetInput.setAttribute("aria-invalid", "false");
    arrayDirty = false;
  }

  const controller = new window.DSV.AnimationController({
    visualizationPanel: document.getElementById("visualization-panel"),
    canvasTarget: searchDemo,
    preferencePrefix: "binary-linear-search",
    onRender: renderSearch,
    onComplete(command) {
      displayedFrame = cloneFrame(command.frames[command.frames.length - 1]);
      syncInputs(displayedFrame);
    },
    onRestore(before) {
      displayedFrame = cloneFrame(before);
      displayedFrame.description = "已恢复到此操作之前的状态。";
      syncInputs(displayedFrame);
    },
    onStatus(message) {
      delete operationResult.dataset.tone;
      operationResult.textContent = message;
    }
  });

  function beginCommand(label, result, frames) {
    controller.beginCommand({ label, result, frames, before: cloneFrame(displayedFrame) });
  }

  function resultSummary(frame) {
    const algorithmName = frame.algorithm === "linear" ? "线性查找" : "二分查找";
    const result = frame.result >= 0 ? `目标 ${frame.target} 位于下标 ${frame.result}` : `未找到目标 ${frame.target}，返回 −1`;
    return `${algorithmName}：${result}，元素比较 ${frame.comparisons} 次`;
  }

  function applyArray() {
    const configuration = readConfiguration();
    if (!configuration) {
      return;
    }

    const before = cloneFrame(displayedFrame);
    before.description = "准备应用自定义有序数组，清除此前的查找高亮和结果。";
    const applied = createIdleFrame(
      configuration.values,
      configuration.target,
      `已应用 ${configuration.values.length} 个自定义元素，数组保持非递减顺序。`,
      "apply"
    );
    const completed = cloneFrame(applied);
    completed.description = "数组已就绪，可以选择线性查找或二分查找。";
    beginCommand("应用自定义有序数组", `已应用 ${configuration.values.length} 个数组元素`, [before, applied, completed]);
  }

  function startSearch(algorithm) {
    if (arrayDirty) {
      operationResult.dataset.tone = "error";
      operationResult.textContent = "数组内容已修改，请先点击“应用数组”，再执行查找。";
      applyArrayButton.focus();
      return;
    }

    const configuration = readConfiguration();
    if (!configuration) {
      return;
    }

    const frames = algorithm === "linear"
      ? buildLinearFrames(configuration.values, configuration.target)
      : buildBinaryFrames(configuration.values, configuration.target);
    const algorithmName = algorithm === "linear" ? "线性查找" : "二分查找";
    const finalFrame = frames[frames.length - 1];
    beginCommand(`${algorithmName} ${configuration.target}`, resultSummary(finalFrame), frames);
  }

  function resetSearch() {
    const before = cloneFrame(displayedFrame);
    before.description = "准备重置查找状态，保留当前自定义数组与目标值。";
    const idle = createIdleFrame(
      before.values,
      before.target,
      "比较位置、搜索区间和查找结果已清除，自定义数组保持不变。"
    );
    const completed = cloneFrame(idle);
    completed.description = "已重置，可以重新选择查找算法。";
    beginCommand("重置查找状态", "已重置查找，保留自定义数组", [before, idle, completed]);
  }

  function showInputError(input, message) {
    input.setCustomValidity(message);
    input.setAttribute("aria-invalid", "true");
    input.reportValidity();
    operationResult.dataset.tone = "error";
    operationResult.textContent = `输入无效：${message}`;
  }

  function readArray() {
    arrayInput.setCustomValidity("");
    if (!arrayInput.checkValidity()) {
      showInputError(arrayInput, "请输入 1～30 个用逗号或空格分隔的整数。");
      return null;
    }

    const tokens = arrayInput.value.trim().split(/[\s,，、;；]+/u).filter(Boolean);
    if (tokens.length === 0 || tokens.length > MAX_ELEMENTS) {
      showInputError(arrayInput, `数组应包含 1～${MAX_ELEMENTS} 个元素，当前为 ${tokens.length} 个。`);
      return null;
    }

    const values = [];
    for (let index = 0; index < tokens.length; index++) {
      const token = tokens[index];
      if (!/^[+-]?\d+$/.test(token)) {
        showInputError(arrayInput, `第 ${index + 1} 项“${token}”不是整数，请使用完整整数，例如 -3、0、12。`);
        return null;
      }

      const value = Number(token);
      if (!Number.isSafeInteger(value) || value < MIN_VALUE || value > MAX_VALUE) {
        showInputError(arrayInput, `第 ${index + 1} 项超出范围，元素必须在 ${MIN_VALUE} 到 ${MAX_VALUE} 之间。`);
        return null;
      }
      values.push(value);
    }

    for (let index = 1; index < values.length; index++) {
      if (values[index] < values[index - 1]) {
        showInputError(arrayInput, `数组必须按非递减顺序排列：下标 ${index - 1} 的 ${values[index - 1]} 大于下标 ${index} 的 ${values[index]}。`);
        return null;
      }
    }

    arrayInput.setAttribute("aria-invalid", "false");
    return values;
  }

  function readTarget() {
    targetInput.setCustomValidity("");
    if (!targetInput.checkValidity()) {
      showInputError(targetInput, `查找目标必须是 ${MIN_VALUE} 到 ${MAX_VALUE} 之间的整数。`);
      return null;
    }

    const target = targetInput.valueAsNumber;
    if (!Number.isInteger(target) || target < MIN_VALUE || target > MAX_VALUE) {
      showInputError(targetInput, `查找目标必须是 ${MIN_VALUE} 到 ${MAX_VALUE} 之间的整数。`);
      return null;
    }

    targetInput.setAttribute("aria-invalid", "false");
    return target;
  }

  function readConfiguration() {
    const values = readArray();
    if (!values) {
      return null;
    }
    const target = readTarget();
    return target === null ? null : { values, target };
  }

  applyArrayButton.addEventListener("click", () => {
    if (!controller.isActive) {
      applyArray();
    }
  });

  searchForm.addEventListener("submit", (event) => {
    event.preventDefault();
    if (!controller.isActive) {
      startSearch("linear");
    }
  });

  binaryButton.addEventListener("click", () => {
    if (!controller.isActive) {
      startSearch("binary");
    }
  });

  resetButton.addEventListener("click", () => {
    if (!controller.isActive && displayedFrame.operation !== null) {
      resetSearch();
    }
  });

  searchForm.addEventListener("invalid", (event) => {
    event.target.setAttribute("aria-invalid", "true");
    operationResult.dataset.tone = "error";
    operationResult.textContent = event.target === targetInput
      ? `输入无效：查找目标必须是 ${MIN_VALUE} 到 ${MAX_VALUE} 之间的整数。`
      : "输入无效：请输入自定义有序数组元素。";
  }, true);

  arrayInput.addEventListener("input", () => {
    arrayInput.setCustomValidity("");
    arrayInput.setAttribute("aria-invalid", "false");
    delete operationResult.dataset.tone;
    arrayDirty = true;
    operationResult.textContent = "数组内容已修改，请点击“应用数组”后再查找。";
  });

  targetInput.addEventListener("input", () => {
    targetInput.setCustomValidity("");
    targetInput.setAttribute("aria-invalid", "false");
    delete operationResult.dataset.tone;
  });
})();
