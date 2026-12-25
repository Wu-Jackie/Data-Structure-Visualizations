(() => {
  const DEFAULT_CAPACITY = 12;
  const MAX_CAPACITY = 30;
  const queueDemo = document.querySelector(".visualization-demo");
  const capacityForm = document.getElementById("queue-capacity-form");
  const capacityInput = document.getElementById("queue-capacity-input");
  const applyCapacityButton = document.getElementById("apply-capacity-button");
  const enqueueForm = document.getElementById("queue-enqueue-form");
  const valueInput = document.getElementById("queue-value");
  const enqueueButton = document.getElementById("enqueue-button");
  const dequeueButton = document.getElementById("dequeue-button");
  const peekButton = document.getElementById("peek-button");
  const clearButton = document.getElementById("clear-button");
  const operationResult = document.getElementById("operation-result");
  const arrayView = document.getElementById("queue-array");
  const movingValue = document.getElementById("moving-value");
  const frontValue = document.getElementById("front-value");
  const rearValue = document.getElementById("rear-value");
  const sizeValue = document.getElementById("size-value");
  const remainingValue = document.getElementById("remaining-value");
  const stepDescription = document.getElementById("step-description");

  let capacity = DEFAULT_CAPACITY;
  try {
    const storedCapacity = Number(localStorage.getItem("queue-array-capacity"));
    if (Number.isInteger(storedCapacity) && storedCapacity >= 1 && storedCapacity <= MAX_CAPACITY) {
      capacity = storedCapacity;
    }
  } catch { }
  capacityInput.value = String(capacity);

  function createEmptyQueue() {
    return {
      cells: Array(capacity).fill(null),
      front: 0,
      rear: 0,
      size: 0
    };
  }

  function cloneQueue(source) {
    return {
      cells: [...source.cells],
      front: source.front,
      rear: source.rear,
      size: source.size
    };
  }

  let queue = createEmptyQueue();
  let lastDescription = "等待执行队列操作。";

  function renderCells(frame) {
    const orderedIndices = [];
    const valueCounts = new Map();
    const valueOccurrences = new Map();
    const duplicateInfo = new Map();
    const queuePositions = new Map();

    for (let offset = 0; offset < capacity; offset++) {
      const index = (frame.front + offset) % capacity;
      if (frame.cells[index] !== null) {
        orderedIndices.push(index);
      }
    }

    for (const index of orderedIndices) {
      const value = frame.cells[index];
      valueCounts.set(value, (valueCounts.get(value) || 0) + 1);
    }

    orderedIndices.forEach((index, position) => {
      const value = frame.cells[index];
      const occurrence = (valueOccurrences.get(value) || 0) + 1;
      valueOccurrences.set(value, occurrence);
      duplicateInfo.set(index, { occurrence, count: valueCounts.get(value) });
      queuePositions.set(index, position + 1);
    });

    const cells = [];
    for (let index = 0; index < capacity; index++) {
      const cell = document.createElement("li");
      const cellValue = frame.cells[index];
      const hasValue = cellValue !== null;
      const isFront = index === frame.front;
      const isRear = index === frame.rear;
      const isTarget = index === frame.target;
      const duplicate = duplicateInfo.get(index);

      cell.className = "queue-cell";
      cell.classList.toggle("is-empty", !hasValue);
      cell.classList.toggle("is-front", isFront);
      cell.classList.toggle("is-rear", isRear);
      cell.classList.toggle("is-target", isTarget);

      const indexLabel = document.createElement("span");
      indexLabel.className = "queue-cell-index";
      indexLabel.textContent = String(index);

      const valueLabel = document.createElement("span");
      valueLabel.className = "queue-cell-value";
      valueLabel.textContent = hasValue ? cellValue : "—";

      if (hasValue && duplicate.count > 1) {
        const duplicateMarker = document.createElement("span");
        duplicateMarker.className = "duplicate-marker";
        duplicateMarker.textContent = `#${duplicate.occurrence}`;
        duplicateMarker.setAttribute("aria-hidden", "true");
        valueLabel.append(duplicateMarker);
      }

      const duplicateDescription = hasValue && duplicate.count > 1
        ? `，相同值第 ${duplicate.occurrence} 个，共 ${duplicate.count} 个`
        : "";
      const positionDescription = hasValue ? `，队列第 ${queuePositions.get(index)} 个` : "";
      const pointerDescription = `${isFront ? "，front 队头指针" : ""}${isRear ? "，rear 下一写入位置" : ""}`;
      cell.setAttribute("aria-label", `索引 ${index}，${hasValue ? `值 ${cellValue}` : "空位"}${positionDescription}${duplicateDescription}${pointerDescription}${isTarget ? "，当前操作位置" : ""}`);
      cell.append(indexLabel, valueLabel);

      if (isFront || isRear) {
        const pointers = document.createElement("span");
        pointers.className = "queue-cell-pointers";
        pointers.setAttribute("aria-hidden", "true");
        pointers.textContent = isFront && isRear ? "front · rear" : isFront ? "front" : "rear";
        cell.append(pointers);
      }

      cells.push(cell);
    }

    arrayView.replaceChildren(...cells);
  }

  function updateAlgorithmControls(controller) {
    const isActive = controller.isActive;

    capacityInput.disabled = isActive;
    applyCapacityButton.disabled = isActive;
    valueInput.disabled = isActive;
    enqueueButton.disabled = isActive || queue.size >= capacity;
    dequeueButton.disabled = isActive || queue.size === 0;
    peekButton.disabled = isActive || queue.size === 0;
    clearButton.disabled = isActive || queue.size === 0;
  }

  function renderQueue(frame, controller) {
    const currentFrame = frame || {
      ...queue,
      target: -1,
      moving: null,
      description: lastDescription
    };

    renderCells(currentFrame);
    frontValue.value = String(currentFrame.front);
    rearValue.value = String(currentFrame.rear);
    sizeValue.value = String(currentFrame.size);
    remainingValue.value = String(capacity - currentFrame.size);
    stepDescription.textContent = currentFrame.description;
    movingValue.hidden = !currentFrame.moving;
    movingValue.textContent = currentFrame.moving || "";
    updateAlgorithmControls(controller);
  }

  const controller = new window.DSV.AnimationController({
    visualizationPanel: document.getElementById("visualization-panel"),
    canvasTarget: queueDemo,
    preferencePrefix: "queue-array",
    onRender: renderQueue,
    onComplete(command) {
      queue = cloneQueue(command.frames[command.frames.length - 1]);
    },
    onRestore(before) {
      queue = cloneQueue(before);
      lastDescription = "已恢复到此操作之前的状态。";
    },
    onStatus(message) {
      delete operationResult.dataset.tone;
      operationResult.textContent = message;
    }
  });

  function beginCommand(label, result, frames, recordHistory = true) {
    lastDescription = frames[frames.length - 1].description;
    controller.beginCommand({ label, result, frames, before: cloneQueue(queue), recordHistory });
  }

  function showError(message) {
    operationResult.dataset.tone = "error";
    operationResult.textContent = message;
    lastDescription = message;
    controller.render();
  }

  function enqueue(value) {
    const before = cloneQueue(queue);
    const target = before.rear;
    const written = cloneQueue(before);
    written.cells[target] = value;
    written.size++;

    const after = cloneQueue(written);
    after.rear = (target + 1) % capacity;

    beginCommand(`入队 ${value}`, `已入队：${value}`, [
      {
        ...before,
        target: -1,
        moving: `入队值：${value}`,
        description: `准备将“${value}”写入循环数组。`
      },
      {
        ...before,
        target,
        moving: `入队值：${value}`,
        description: `rear = ${target}，定位到下一写入位置。`
      },
      {
        ...written,
        target,
        moving: null,
        description: `array[${target}] = ${value}，元素已写入，size 更新为 ${written.size}。`
      },
      {
        ...after,
        target,
        moving: null,
        description: `rear 从 ${target} 循环前进到 ${after.rear}，继续指向下一写入位置。`
      },
      {
        ...after,
        target: -1,
        moving: null,
        description: `入队完成，front = ${after.front}，rear = ${after.rear}。`
      }
    ]);
  }

  function dequeue() {
    const before = cloneQueue(queue);
    const target = before.front;
    const removed = before.cells[target];
    const removedQueue = cloneQueue(before);
    removedQueue.cells[target] = null;
    removedQueue.size--;

    const after = cloneQueue(removedQueue);
    after.front = (target + 1) % capacity;

    beginCommand(`出队 ${removed}`, `已出队：${removed}`, [
      {
        ...before,
        target: -1,
        moving: null,
        description: "准备出队，队列不为空，可以移除队头元素。"
      },
      {
        ...before,
        target,
        moving: `出队值：${removed}`,
        description: `front = ${target}，读取队头 array[${target}] = “${removed}”。`
      },
      {
        ...removedQueue,
        target,
        moving: `出队值：${removed}`,
        description: `array[${target}] = null，队头已移除，size 更新为 ${removedQueue.size}。`
      },
      {
        ...after,
        target,
        moving: null,
        description: `front 从 ${target} 循环前进到 ${after.front}，指向新的队头。`
      },
      {
        ...after,
        target: -1,
        moving: null,
        description: `出队完成，返回“${removed}”。`
      }
    ]);
  }

  function peek() {
    const snapshot = cloneQueue(queue);
    const front = snapshot.cells[snapshot.front];

    beginCommand(`查看队头 ${front}`, `队头元素：${front}`, [
      {
        ...snapshot,
        target: -1,
        moving: null,
        description: "准备读取队头元素，此操作不会修改队列。"
      },
      {
        ...snapshot,
        target: snapshot.front,
        moving: `队头：${front}`,
        description: `front = ${snapshot.front}，队头元素是“${front}”。`
      },
      {
        ...snapshot,
        target: -1,
        moving: null,
        description: "查看完成，元素数量和 front、rear 指针均未改变。"
      }
    ], false);
  }

  function clearQueue() {
    const before = cloneQueue(queue);
    const after = createEmptyQueue();

    beginCommand("清空队列", "已清空队列", [
      {
        ...before,
        target: -1,
        moving: null,
        description: `准备移除 ${before.size} 个元素。`
      },
      {
        ...after,
        target: -1,
        moving: null,
        description: "数组元素已移除，front 和 rear 重置为 0。"
      },
      {
        ...after,
        target: -1,
        moving: null,
        description: "清空完成，可以重新入队。"
      }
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
      operationResult.textContent = `数组长度已经是 ${capacity}，当前队列和操作历史保持不变。`;
      return;
    }

    capacity = nextCapacity;
    capacityInput.value = String(capacity);
    try {
      localStorage.setItem("queue-array-capacity", String(capacity));
    } catch { }

    queue = createEmptyQueue();
    lastDescription = `数组长度已设置为 ${capacity}，当前队列和操作历史已清空。`;
    controller.reset();
    operationResult.textContent = lastDescription;
  });

  capacityInput.addEventListener("input", () => {
    capacityInput.removeAttribute("aria-invalid");
    delete operationResult.dataset.tone;
  });

  enqueueForm.addEventListener("submit", (event) => {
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
    if (queue.size >= capacity) {
      showError("队列已满，无法继续入队。请先出队。");
      return;
    }

    enqueue(value);
    valueInput.value = "";
  });

  valueInput.addEventListener("input", () => {
    valueInput.setCustomValidity("");
    valueInput.removeAttribute("aria-invalid");
    delete operationResult.dataset.tone;
  });

  dequeueButton.addEventListener("click", () => {
    if (!controller.isActive && queue.size > 0) {
      dequeue();
    }
  });

  peekButton.addEventListener("click", () => {
    if (!controller.isActive && queue.size > 0) {
      peek();
    }
  });

  clearButton.addEventListener("click", () => {
    if (!controller.isActive && queue.size > 0) {
      clearQueue();
    }
  });
})();
