(() => {
  const DEFAULT_CAPACITY = 12;
  const MAX_CAPACITY = 30;
  const listDemo = document.querySelector(".visualization-demo");
  const capacityForm = document.getElementById("list-capacity-form");
  const capacityInput = document.getElementById("list-capacity-input");
  const applyCapacityButton = document.getElementById("apply-capacity-button");
  const operationForm = document.getElementById("list-operation-form");
  const valueInput = document.getElementById("list-value");
  const indexInput = document.getElementById("list-index");
  const insertButton = document.getElementById("insert-button");
  const updateButton = document.getElementById("update-button");
  const deleteButton = document.getElementById("delete-button");
  const getButton = document.getElementById("get-button");
  const clearButton = document.getElementById("clear-button");
  const operationResult = document.getElementById("operation-result");
  const arrayView = document.getElementById("list-array");
  const movingValue = document.getElementById("moving-value");
  const sizeValue = document.getElementById("size-value");
  const remainingValue = document.getElementById("remaining-value");
  const indexValue = document.getElementById("index-value");
  const currentValue = document.getElementById("current-value");
  const stepDescription = document.getElementById("step-description");

  let capacity = DEFAULT_CAPACITY;
  try {
    const storedCapacity = Number(localStorage.getItem("list-array-capacity"));
    if (Number.isInteger(storedCapacity) && storedCapacity >= 1 && storedCapacity <= MAX_CAPACITY) {
      capacity = storedCapacity;
    }
  } catch { }
  capacityInput.value = String(capacity);
  indexInput.max = String(capacity - 1);

  function createEmptyList() {
    return {
      cells: Array(capacity).fill(null),
      size: 0
    };
  }

  function cloneList(source) {
    return {
      cells: [...source.cells],
      size: source.size
    };
  }

  function createFrame(state, description, { target = -1, source = -1, moving = null } = {}) {
    return {
      ...cloneList(state),
      target,
      source,
      moving,
      description
    };
  }

  let list = createEmptyList();
  let lastDescription = "等待执行列表操作。";
  let previewIndex = -1;

  function renderCells(frame) {
    const cells = [];
    const valueCounts = new Map();
    const valueOccurrences = new Map();

    for (const value of frame.cells) {
      if (value !== null) {
        valueCounts.set(value, (valueCounts.get(value) || 0) + 1);
      }
    }

    for (let index = 0; index < capacity; index++) {
      const cell = document.createElement("li");
      const cellValue = frame.cells[index];
      const hasValue = cellValue !== null;
      const isTarget = index === frame.target;
      const isSource = index === frame.source;
      const occurrence = hasValue ? (valueOccurrences.get(cellValue) || 0) + 1 : 0;
      const isDuplicate = hasValue && valueCounts.get(cellValue) > 1;

      if (hasValue) {
        valueOccurrences.set(cellValue, occurrence);
      }

      cell.className = "list-cell";
      cell.classList.toggle("is-empty", !hasValue);
      cell.classList.toggle("is-target", isTarget);
      cell.classList.toggle("is-source", isSource);
      cell.classList.toggle("is-preview", Boolean(frame.preview) && isTarget);

      const indexLabel = document.createElement("span");
      indexLabel.className = "list-cell-index";
      indexLabel.textContent = String(index);

      const valueLabel = document.createElement("span");
      valueLabel.className = "list-cell-value";
      valueLabel.textContent = hasValue ? cellValue : "—";

      if (isDuplicate) {
        const duplicateMarker = document.createElement("span");
        duplicateMarker.className = "duplicate-marker";
        duplicateMarker.textContent = `#${occurrence}`;
        duplicateMarker.setAttribute("aria-hidden", "true");
        valueLabel.append(duplicateMarker);
      }

      const duplicateDescription = isDuplicate ? `，相同值第 ${occurrence} 个，共 ${valueCounts.get(cellValue)} 个` : "";
      cell.setAttribute("aria-label", `索引 ${index}，${hasValue ? `值 ${cellValue}` : "空位"}${duplicateDescription}${isSource ? "，元素搬移来源" : ""}${isTarget ? frame.preview ? "，索引预览位置" : "，当前操作位置" : ""}`);
      cell.append(indexLabel, valueLabel);
      cells.push(cell);
    }

    arrayView.replaceChildren(...cells);
  }

  function updateAlgorithmControls(controller) {
    const isActive = controller.isActive;

    capacityInput.disabled = isActive;
    applyCapacityButton.disabled = isActive;
    valueInput.disabled = isActive;
    indexInput.disabled = isActive;
    insertButton.disabled = isActive || list.size >= capacity;
    updateButton.disabled = isActive || list.size === 0;
    deleteButton.disabled = isActive || list.size === 0;
    getButton.disabled = isActive || list.size === 0;
    clearButton.disabled = isActive || list.size === 0;
  }

  function renderList(frame, controller) {
    const currentFrame = frame || {
      ...list,
      target: previewIndex,
      source: -1,
      moving: null,
      preview: previewIndex >= 0,
      description: previewIndex < 0
        ? lastDescription
        : previewIndex === list.size
          ? `预览插入位置 ${previewIndex}：可在末尾空位直接插入元素。`
          : `预览索引 ${previewIndex}：当前位置值为“${list.cells[previewIndex]}”，点击对应按钮执行操作。`
    };

    renderCells(currentFrame);
    sizeValue.value = String(currentFrame.size);
    remainingValue.value = String(capacity - currentFrame.size);
    indexValue.value = currentFrame.target >= 0 ? String(currentFrame.target) : "—";
    currentValue.value = currentFrame.target >= 0 && currentFrame.cells[currentFrame.target] !== null
      ? currentFrame.cells[currentFrame.target]
      : "—";
    stepDescription.textContent = currentFrame.description;
    movingValue.hidden = !currentFrame.moving;
    movingValue.textContent = currentFrame.moving || "";
    updateAlgorithmControls(controller);
  }

  const controller = new window.DSV.AnimationController({
    visualizationPanel: document.getElementById("visualization-panel"),
    canvasTarget: listDemo,
    preferencePrefix: "list-array",
    onRender: renderList,
    onComplete(command) {
      list = cloneList(command.frames[command.frames.length - 1]);
    },
    onRestore(before) {
      list = cloneList(before);
      previewIndex = -1;
      lastDescription = "已恢复到此操作之前的状态。";
    },
    onStatus(message) {
      delete operationResult.dataset.tone;
      operationResult.textContent = message;
    }
  });

  function beginCommand(label, result, frames, recordHistory = true) {
    previewIndex = -1;
    lastDescription = frames[frames.length - 1].description;
    controller.beginCommand({ label, result, frames, before: cloneList(list), recordHistory });
  }

  function showError(message) {
    previewIndex = -1;
    operationResult.dataset.tone = "error";
    operationResult.textContent = message;
    lastDescription = message;
    controller.render();
  }

  function insertAt(index, value) {
    const before = cloneList(list);
    const working = cloneList(before);
    const frames = [
      createFrame(before, `准备在索引 ${index} 插入“${value}”，先检查容量和插入位置。`, { moving: `插入值：${value}` }),
      createFrame(before, index === before.size
        ? `索引 ${index} 等于元素数量，可以直接在末尾写入，无需搬移元素。`
        : `定位索引 ${index}，从末尾开始依次后移该位置及其后的元素。`, { target: index, moving: `插入值：${value}` })
    ];

    for (let destination = before.size; destination > index; destination--) {
      const source = destination - 1;
      const moved = working.cells[source];
      working.cells[destination] = moved;
      working.cells[source] = null;
      frames.push(createFrame(working, `将 array[${source}] 的“${moved}”后移到 array[${destination}]。`, {
        target: destination,
        source,
        moving: `后移：${moved}`
      }));
    }

    working.cells[index] = value;
    working.size = before.size + 1;
    frames.push(createFrame(working, `array[${index}] = “${value}”，元素数量更新为 ${working.size}。`, { target: index }));
    frames.push(createFrame(working, `插入完成，索引 ${index} 的值为“${value}”，后续元素位置保持不变。`));

    beginCommand(`在索引 ${index} 插入 ${value}`, `已插入：${value}（索引 ${index}）`, frames);
  }

  function deleteAt(index) {
    const before = cloneList(list);
    const removed = before.cells[index];
    const working = cloneList(before);
    const frames = [
      createFrame(before, `准备删除索引 ${index} 的元素，列表不为空且索引有效。`),
      createFrame(before, `读取 array[${index}] = “${removed}”，暂存删除值。`, { target: index, moving: `删除值：${removed}` })
    ];

    for (let source = index + 1; source < before.size; source++) {
      const destination = source - 1;
      const moved = working.cells[source];
      working.cells[destination] = moved;
      working.cells[source] = null;
      frames.push(createFrame(working, `将 array[${source}] 的“${moved}”前移到 array[${destination}]。`, {
        target: destination,
        source,
        moving: `前移：${moved}`
      }));
    }

    working.cells[before.size - 1] = null;
    working.size = before.size - 1;
    frames.push(createFrame(working, `末尾空位已释放，元素数量更新为 ${working.size}，返回“${removed}”。`, {
      target: index,
      moving: `删除值：${removed}`
    }));
    frames.push(createFrame(working, `删除完成，列表中共有 ${working.size} 个元素。`));

    beginCommand(`删除索引 ${index} 的 ${removed}`, `已删除：${removed}（索引 ${index}）`, frames);
  }

  function updateAt(index, value) {
    const before = cloneList(list);
    const previous = before.cells[index];
    const after = cloneList(before);
    after.cells[index] = value;

    beginCommand(`修改索引 ${index} 为 ${value}`, `已修改索引 ${index}：${previous} → ${value}`, [
      createFrame(before, `准备修改索引 ${index}，此操作只替换值，不移动其他元素。`),
      createFrame(before, `读取原值 array[${index}] = “${previous}”。`, { target: index, moving: `原值：${previous}` }),
      createFrame(after, `array[${index}] 更新为“${value}”，元素数量不变。`, { target: index, moving: `新值：${value}` }),
      createFrame(after, `修改完成，索引 ${index} 当前为“${value}”。`)
    ]);
  }

  function getAt(index) {
    const snapshot = cloneList(list);
    const value = snapshot.cells[index];

    beginCommand(`读取索引 ${index}`, `索引 ${index} 的元素：${value}`, [
      createFrame(snapshot, "准备读取元素，此操作不会修改列表。"),
      createFrame(snapshot, `array[${index}] = “${value}”。`, { target: index, moving: `读取值：${value}` }),
      createFrame(snapshot, "读取完成，元素值、元素数量和数组容量均未改变。")
    ], false);
  }

  function clearList() {
    const before = cloneList(list);
    const after = createEmptyList();

    beginCommand("清空列表", "已清空列表", [
      createFrame(before, `准备移除 ${before.size} 个元素。`),
      createFrame(after, "数组元素已移除，元素数量重置为 0。"),
      createFrame(after, "清空完成，可以重新插入元素。")
    ]);
  }

  function readValue() {
    const value = valueInput.value.trim();
    if (!value) {
      valueInput.setCustomValidity("请输入非空元素。");
      valueInput.setAttribute("aria-invalid", "true");
      valueInput.reportValidity();
      return null;
    }

    valueInput.setCustomValidity("");
    valueInput.removeAttribute("aria-invalid");
    return value;
  }

  function readIndex(allowEnd = false) {
    indexInput.setCustomValidity("");
    if (!indexInput.checkValidity()) {
      indexInput.setAttribute("aria-invalid", "true");
      indexInput.reportValidity();
      return null;
    }

    const index = indexInput.valueAsNumber;
    const maximum = allowEnd ? list.size : list.size - 1;
    if (index < 0 || index > maximum) {
      const message = allowEnd
        ? `插入索引应在 0 到 ${list.size} 之间。`
        : `元素索引应在 0 到 ${list.size - 1} 之间。`;
      indexInput.setCustomValidity(message);
      indexInput.setAttribute("aria-invalid", "true");
      indexInput.reportValidity();
      return null;
    }

    indexInput.removeAttribute("aria-invalid");
    return index;
  }

  capacityForm.addEventListener("submit", (event) => {
    event.preventDefault();
    if (controller.isActive) {
      return;
    }

    if (!capacityInput.checkValidity()) {
      capacityInput.setAttribute("aria-invalid", "true");
      capacityInput.reportValidity();
      return;
    }

    const nextCapacity = capacityInput.valueAsNumber;
    capacityInput.removeAttribute("aria-invalid");
    delete operationResult.dataset.tone;

    if (nextCapacity === capacity) {
      operationResult.textContent = `数组长度已经是 ${capacity}，当前列表和操作历史保持不变。`;
      return;
    }

    capacity = nextCapacity;
    capacityInput.value = String(capacity);
    indexInput.max = String(capacity - 1);
    indexInput.value = "0";
    try {
      localStorage.setItem("list-array-capacity", String(capacity));
    } catch { }

    list = createEmptyList();
    previewIndex = -1;
    lastDescription = `数组长度已设置为 ${capacity}，当前列表和操作历史已清空。`;
    controller.reset();
    operationResult.textContent = lastDescription;
  });

  capacityInput.addEventListener("input", () => {
    capacityInput.removeAttribute("aria-invalid");
    delete operationResult.dataset.tone;
  });

  operationForm.addEventListener("submit", (event) => {
    event.preventDefault();
    if (controller.isActive) {
      return;
    }

    const index = readIndex(true);
    if (index === null) {
      return;
    }
    const value = readValue();
    if (value === null) {
      return;
    }
    if (list.size >= capacity) {
      showError("列表已满，无法继续插入。请先删除元素。");
      return;
    }

    insertAt(index, value);
    valueInput.value = "";
  });

  valueInput.addEventListener("input", () => {
    valueInput.setCustomValidity("");
    valueInput.removeAttribute("aria-invalid");
    delete operationResult.dataset.tone;
  });

  indexInput.addEventListener("input", () => {
    indexInput.setCustomValidity("");
    indexInput.removeAttribute("aria-invalid");
    delete operationResult.dataset.tone;

    const index = indexInput.valueAsNumber;
    previewIndex = Number.isInteger(index) && index >= 0 && index <= list.size ? index : -1;
    if (!controller.isActive) {
      controller.render();
    }
  });

  updateButton.addEventListener("click", () => {
    if (controller.isActive || list.size === 0) {
      return;
    }

    const index = readIndex();
    if (index === null) {
      return;
    }
    const value = readValue();
    if (value === null) {
      return;
    }

    updateAt(index, value);
    valueInput.value = "";
  });

  deleteButton.addEventListener("click", () => {
    if (controller.isActive || list.size === 0) {
      return;
    }

    const index = readIndex();
    if (index !== null) {
      deleteAt(index);
    }
  });

  getButton.addEventListener("click", () => {
    if (controller.isActive || list.size === 0) {
      return;
    }

    const index = readIndex();
    if (index !== null) {
      getAt(index);
    }
  });

  clearButton.addEventListener("click", () => {
    if (!controller.isActive && list.size > 0) {
      clearList();
    }
  });
})();
