(() => {
  const DEFAULT_CAPACITY = 12;
  const MAX_CAPACITY = 30;
  const stackDemo = document.querySelector(".visualization-demo");
  const capacityForm = document.getElementById("stack-capacity-form");
  const capacityInput = document.getElementById("stack-capacity-input");
  const applyCapacityButton = document.getElementById("apply-capacity-button");
  const pushForm = document.getElementById("stack-push-form");
  const valueInput = document.getElementById("stack-value");
  const pushButton = document.getElementById("push-button");
  const popButton = document.getElementById("pop-button");
  const peekButton = document.getElementById("peek-button");
  const clearButton = document.getElementById("clear-button");
  const operationResult = document.getElementById("operation-result");
  const arrayView = document.getElementById("stack-array");
  const movingValue = document.getElementById("moving-value");
  const topValue = document.getElementById("top-value");
  const sizeValue = document.getElementById("size-value");
  const remainingValue = document.getElementById("remaining-value");
  const stepDescription = document.getElementById("step-description");

  let capacity = DEFAULT_CAPACITY;
  try {
    const storedCapacity = Number(localStorage.getItem("stack-capacity"));
    if (Number.isInteger(storedCapacity) && storedCapacity >= 1 && storedCapacity <= MAX_CAPACITY) {
      capacity = storedCapacity;
    }
  } catch { }
  capacityInput.value = String(capacity);

  let values = [];
  let lastDescription = "等待执行栈操作。";

  function renderCells(frame) {
    const cells = [];
    const valueCounts = new Map();
    const valueOccurrences = new Map();

    for (const value of frame.values) {
      valueCounts.set(value, (valueCounts.get(value) || 0) + 1);
    }

    for (let index = 0; index < capacity; index++) {
      const cell = document.createElement("li");
      const hasValue = index < frame.values.length;
      const cellValue = hasValue ? frame.values[index] : null;
      const isTop = index === frame.top;
      const isTarget = index === frame.target;
      const occurrence = hasValue ? (valueOccurrences.get(cellValue) || 0) + 1 : 0;
      const isDuplicate = hasValue && valueCounts.get(cellValue) > 1;

      if (hasValue) {
        valueOccurrences.set(cellValue, occurrence);
      }

      cell.className = "array-cell";
      cell.classList.toggle("is-empty", !hasValue);
      cell.classList.toggle("is-top", isTop);
      cell.classList.toggle("is-target", isTarget);

      const indexLabel = document.createElement("span");
      indexLabel.className = "cell-index";
      indexLabel.textContent = String(index);

      const valueLabel = document.createElement("span");
      valueLabel.className = "cell-value";
      valueLabel.textContent = hasValue ? cellValue : "—";

      if (isDuplicate) {
        const duplicateMarker = document.createElement("span");
        duplicateMarker.className = "duplicate-marker";
        duplicateMarker.textContent = `#${occurrence}`;
        duplicateMarker.setAttribute("aria-hidden", "true");
        valueLabel.append(duplicateMarker);
      }

      const duplicateDescription = isDuplicate ? `，相同值第 ${occurrence} 个，共 ${valueCounts.get(cellValue)} 个` : "";
      cell.setAttribute("aria-label", `索引 ${index}，${hasValue ? `值 ${cellValue}` : "空位"}${duplicateDescription}${isTop ? "，top 指针" : ""}${isTarget ? "，当前操作位置" : ""}`);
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
    pushButton.disabled = isActive || values.length >= capacity;
    popButton.disabled = isActive || values.length === 0;
    peekButton.disabled = isActive || values.length === 0;
    clearButton.disabled = isActive || values.length === 0;
  }

  function renderStack(frame, controller) {
    const currentFrame = frame || {
      values,
      top: values.length,
      target: -1,
      moving: null,
      description: lastDescription
    };

    renderCells(currentFrame);
    topValue.value = String(currentFrame.top);
    sizeValue.value = String(currentFrame.values.length);
    remainingValue.value = String(capacity - currentFrame.values.length);
    stepDescription.textContent = currentFrame.description;
    movingValue.hidden = !currentFrame.moving;
    movingValue.textContent = currentFrame.moving || "";
    updateAlgorithmControls(controller);
  }

  const controller = new window.DSV.AnimationController({
    visualizationPanel: document.getElementById("visualization-panel"),
    canvasTarget: stackDemo,
    preferencePrefix: "stack",
    onRender: renderStack,
    onComplete(command) {
      values = [...command.frames[command.frames.length - 1].values];
    },
    onRestore(before) {
      values = [...before];
      lastDescription = "已恢复到此操作之前的状态。";
    },
    onStatus(message) {
      delete operationResult.dataset.tone;
      operationResult.textContent = message;
    }
  });

  function beginCommand(label, result, frames, recordHistory = true) {
    lastDescription = frames[frames.length - 1].description;
    controller.beginCommand({ label, result, frames, before: [...values], recordHistory });
  }

  function showError(message) {
    operationResult.dataset.tone = "error";
    operationResult.textContent = message;
    lastDescription = message;
    controller.render();
  }

  function push(value) {
    const before = [...values];
    const after = [...before, value];
    const target = before.length;

    beginCommand(`入栈 ${value}`, `已入栈：${value}`, [
      { values: before, top: before.length, target: -1, moving: `入栈值：${value}`, description: `准备将“${value}”写入数组。` },
      { values: before, top: before.length, target, moving: `入栈值：${value}`, description: `top = ${target}，定位到数组索引 ${target}。` },
      { values: after, top: after.length, target, moving: null, description: `array[${target}] = ${value}，新元素已写入。` },
      { values: after, top: after.length, target: -1, moving: null, description: `top 更新为 ${after.length}，入栈完成。` }
    ]);
  }

  function pop() {
    const before = [...values];
    const popped = before[before.length - 1];
    const target = before.length - 1;
    const after = before.slice(0, -1);

    beginCommand(`出栈 ${popped}`, `已出栈：${popped}`, [
      { values: before, top: before.length, target: -1, moving: null, description: "准备出栈，栈不为空，可以移除栈顶元素。" },
      { values: before, top: target, target, moving: null, description: `top 减 1，定位到数组索引 ${target}。` },
      { values: after, top: after.length, target, moving: `弹出值：${popped}`, description: `移除数组末尾元素，弹出值为 ${popped}。` },
      { values: after, top: after.length, target: -1, moving: null, description: "出栈完成，top 已指向下一可写位置。" }
    ]);
  }

  function peek() {
    const snapshot = [...values];
    const top = snapshot[snapshot.length - 1];

    beginCommand(`查看栈顶 ${top}`, `栈顶元素：${top}`, [
      { values: snapshot, top: snapshot.length, target: -1, moving: null, description: "准备读取栈顶元素，此操作不会修改栈。" },
      { values: snapshot, top: snapshot.length, target: snapshot.length - 1, moving: `栈顶：${top}`, description: `索引 ${snapshot.length - 1} 的元素是 ${top}。` },
      { values: snapshot, top: snapshot.length, target: -1, moving: null, description: "查看完成，元素数量和 top 指针均未改变。" }
    ], false);
  }

  function clearStack() {
    const before = [...values];
    const after = [];

    beginCommand("清空栈", "已清空栈", [
      { values: before, top: before.length, target: -1, moving: null, description: `准备移除 ${before.length} 个元素。` },
      { values: after, top: 0, target: -1, moving: null, description: "数组元素已移除，top 重置为 0。" },
      { values: after, top: 0, target: -1, moving: null, description: "清空完成，可以重新入栈。" }
    ]);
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
      operationResult.textContent = `数组长度已经是 ${capacity}，当前栈和操作历史保持不变。`;
      return;
    }

    capacity = nextCapacity;
    capacityInput.value = String(capacity);
    try {
      localStorage.setItem("stack-capacity", String(capacity));
    } catch { }

    values = [];
    lastDescription = `数组长度已设置为 ${capacity}，当前栈和操作历史已清空。`;
    controller.reset();
    operationResult.textContent = lastDescription;
  });

  capacityInput.addEventListener("input", () => {
    capacityInput.removeAttribute("aria-invalid");
    delete operationResult.dataset.tone;
  });

  pushForm.addEventListener("submit", (event) => {
    event.preventDefault();
    if (controller.isActive) {
      return;
    }

    const value = valueInput.value.trim();
    if (!value) {
      valueInput.setCustomValidity("请输入非空元素。");
      valueInput.setAttribute("aria-invalid", "true");
      valueInput.reportValidity();
      return;
    }

    valueInput.setCustomValidity("");
    valueInput.removeAttribute("aria-invalid");
    if (values.length >= capacity) {
      showError("栈已满，无法继续入栈。请先出栈。");
      return;
    }

    push(value);
    valueInput.value = "";
  });

  valueInput.addEventListener("input", () => {
    valueInput.setCustomValidity("");
    valueInput.removeAttribute("aria-invalid");
    delete operationResult.dataset.tone;
  });

  popButton.addEventListener("click", () => {
    if (!controller.isActive && values.length > 0) {
      pop();
    }
  });

  peekButton.addEventListener("click", () => {
    if (!controller.isActive && values.length > 0) {
      peek();
    }
  });

  clearButton.addEventListener("click", () => {
    if (!controller.isActive && values.length > 0) {
      clearStack();
    }
  });
})();
