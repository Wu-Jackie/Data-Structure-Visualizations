(() => {
  const listDemo = document.querySelector(".visualization-demo");
  const operationForm = document.getElementById("list-operation-form");
  const valueInput = document.getElementById("list-value");
  const indexInput = document.getElementById("list-index");
  const insertButton = document.getElementById("insert-button");
  const updateButton = document.getElementById("update-button");
  const deleteButton = document.getElementById("delete-button");
  const getButton = document.getElementById("get-button");
  const clearButton = document.getElementById("clear-button");
  const operationResult = document.getElementById("operation-result");
  const operationSlot = document.getElementById("list-operation-slot");
  const linkedList = document.getElementById("list-linked-list");
  const listViewport = document.getElementById("list-viewport");
  const headValue = document.getElementById("head-value");
  const sizeValue = document.getElementById("size-value");
  const indexValue = document.getElementById("index-value");
  const currentValue = document.getElementById("current-value");
  const stepDescription = document.getElementById("step-description");

  let nodes = [];
  let nextNodeNumber = 1;
  let lastDescription = "等待执行链表操作。";
  let previewIndex = -1;

  function cloneNodes(source) {
    return source.map((node) => ({ ...node }));
  }

  function createFrame(source, description, {
    candidate = null,
    targetId = null,
    sourceId = null,
    targetIndex = -1,
    focus = null,
    moving = null,
    preview = false
  } = {}) {
    return {
      nodes: cloneNodes(source),
      candidate: candidate ? { ...candidate, node: { ...candidate.node } } : null,
      targetId,
      sourceId,
      targetIndex,
      focus,
      moving,
      preview,
      description
    };
  }

  function createTraversalFrames(source, lastIndex, { candidate = null, focus = "data", action } = {}) {
    const frames = [];
    for (let position = 0; position <= lastIndex; position++) {
      const node = source[position];
      frames.push(createFrame(source, position === lastIndex
        ? `到达索引 ${position} 的节点 ${node.id}，${action}。`
        : `当前位于索引 ${position}，沿 ${node.id}.next 前往下一节点。`, {
        candidate,
        targetId: node.id,
        targetIndex: position,
        focus: position === lastIndex ? focus : "next"
      }));
    }
    return frames;
  }

  function createNodeCard(node, nextId, {
    isHead = false,
    isSource = false,
    isTarget = false,
    isPreview = false,
    focus = null,
    occurrence = 0,
    duplicateCount = 0,
    context = ""
  } = {}) {
    const card = document.createElement("div");
    card.className = "list-node-card";
    card.classList.toggle("is-head", isHead);
    card.classList.toggle("is-source", isSource);
    card.classList.toggle("is-target", isTarget);
    card.classList.toggle("is-preview", isPreview);
    card.classList.toggle("focus-data", focus === "data");
    card.classList.toggle("focus-next", focus === "next");
    card.setAttribute("role", "img");

    const header = document.createElement("div");
    header.className = "list-node-header";
    const nodeId = document.createElement("span");
    nodeId.textContent = node.id;
    const nodeLabel = document.createElement("span");
    nodeLabel.textContent = "节点";
    header.append(nodeId, nodeLabel);

    const data = document.createElement("div");
    data.className = "list-node-data";
    const dataLabel = document.createElement("span");
    dataLabel.className = "list-node-field-label";
    dataLabel.textContent = "data";
    const value = document.createElement("span");
    value.className = "list-node-value";
    value.textContent = node.value;

    if (duplicateCount > 1) {
      const duplicateMarker = document.createElement("span");
      duplicateMarker.className = "duplicate-marker";
      duplicateMarker.textContent = `#${occurrence}`;
      duplicateMarker.setAttribute("aria-hidden", "true");
      value.append(duplicateMarker);
    }
    data.append(dataLabel, value);

    const next = document.createElement("div");
    next.className = "list-node-next";
    const nextLabel = document.createElement("span");
    nextLabel.textContent = "next";
    const nextReference = document.createElement("span");
    nextReference.className = "list-node-next-value";
    nextReference.textContent = nextId || "null";
    next.append(nextLabel, nextReference);

    if (isHead) {
      const headPointer = document.createElement("span");
      headPointer.className = "list-node-head-pointer";
      headPointer.setAttribute("aria-hidden", "true");
      headPointer.textContent = "head ↓";
      card.append(headPointer);
    }

    const duplicateDescription = duplicateCount > 1
      ? `，相同值第 ${occurrence} 个，共 ${duplicateCount} 个`
      : "";
    const targetDescription = isTarget ? isPreview ? "，索引预览节点" : "，当前操作节点" : "";
    const focusDescription = focus === "data"
      ? "，正在读取或修改数据"
      : focus === "next" ? "，正在操作 next 指针" : "";
    card.setAttribute("aria-label", `节点 ${node.id}，数据 ${node.value}${duplicateDescription}，next 指向 ${nextId || "null"}${context ? `，${context}` : ""}${isHead ? "，head 指向此节点" : ""}${isSource ? "，关联的前驱节点" : ""}${targetDescription}${focusDescription}`);
    card.append(header, data, next);
    return card;
  }

  function createArrow() {
    const arrow = document.createElement("span");
    arrow.className = "list-node-arrow";
    arrow.setAttribute("aria-hidden", "true");
    arrow.textContent = "→";
    return arrow;
  }

  function createTerminal(frame) {
    const terminal = document.createElement("span");
    terminal.className = "list-null-terminal";
    const isTarget = frame.targetId === "null";
    terminal.classList.toggle("is-target", isTarget);
    terminal.classList.toggle("is-preview", isTarget && frame.preview);
    terminal.textContent = "null";
    terminal.setAttribute("aria-label", `null 终止位置${isTarget ? frame.preview ? "，末尾插入索引预览" : "，当前操作位置" : ""}`);
    return terminal;
  }

  function renderOperation(frame) {
    if (frame.candidate) {
      const { kind, node, nextId } = frame.candidate;
      const label = document.createElement("span");
      label.className = "list-operation-label";
      label.textContent = kind === "new" ? `新节点 ${node.id}` : `删除节点 ${node.id}`;
      const card = createNodeCard(node, nextId, {
        isTarget: frame.targetId === node.id,
        focus: frame.targetId === node.id ? frame.focus : null,
        context: kind === "new" ? "等待接入链表" : "已从链表移除"
      });
      operationSlot.replaceChildren(label, card);
      return;
    }

    if (frame.moving) {
      const value = document.createElement("span");
      value.className = "list-operation-value";
      value.textContent = frame.moving;
      operationSlot.replaceChildren(value);
      return;
    }

    if (frame.preview) {
      const value = document.createElement("span");
      value.className = "list-operation-value";
      value.textContent = `预览索引：${frame.targetIndex}`;
      operationSlot.replaceChildren(value);
      return;
    }

    const hint = document.createElement("span");
    hint.className = "list-operation-hint";
    hint.textContent = "新节点和删除节点在这里显示";
    operationSlot.replaceChildren(hint);
  }

  function renderNodes(frame) {
    if (frame.nodes.length === 0) {
      const emptyItem = document.createElement("li");
      emptyItem.className = "list-empty-node";
      const reference = document.createElement("span");
      reference.className = "list-empty-reference";
      const isTarget = frame.targetId === "null";
      reference.classList.toggle("is-target", isTarget);
      reference.classList.toggle("is-preview", isTarget && frame.preview);
      reference.textContent = "head = null";
      const emptyText = document.createElement("span");
      emptyText.className = "list-empty-text";
      emptyText.textContent = "空链表";
      emptyItem.append(reference, emptyText);
      linkedList.replaceChildren(emptyItem);
      return;
    }

    const valueCounts = new Map();
    const valueOccurrences = new Map();
    for (const node of frame.nodes) {
      valueCounts.set(node.value, (valueCounts.get(node.value) || 0) + 1);
    }

    const items = frame.nodes.map((node, index) => {
      const item = document.createElement("li");
      item.className = "list-node-item";
      const occurrence = (valueOccurrences.get(node.value) || 0) + 1;
      valueOccurrences.set(node.value, occurrence);
      const isTarget = frame.targetId === node.id;
      const card = createNodeCard(node, frame.nodes[index + 1]?.id || null, {
        isHead: index === 0,
        isSource: frame.sourceId === node.id,
        isTarget,
        isPreview: isTarget && frame.preview,
        focus: isTarget ? frame.focus : null,
        occurrence,
        duplicateCount: valueCounts.get(node.value) || 0,
        context: `链表第 ${index + 1} 个，索引 ${index}`
      });
      item.append(card, createArrow());
      if (index === frame.nodes.length - 1) {
        item.append(createTerminal(frame));
      }
      return item;
    });

    linkedList.replaceChildren(...items);
  }

  function updateAlgorithmControls(controller) {
    const isActive = controller.isActive;
    valueInput.disabled = isActive;
    indexInput.disabled = isActive;
    insertButton.disabled = isActive;
    updateButton.disabled = isActive || nodes.length === 0;
    deleteButton.disabled = isActive || nodes.length === 0;
    getButton.disabled = isActive || nodes.length === 0;
    clearButton.disabled = isActive || nodes.length === 0;
  }

  function renderList(frame, controller) {
    const previewNode = previewIndex >= 0 ? nodes[previewIndex] : null;
    const currentFrame = frame || {
      nodes,
      candidate: null,
      targetId: previewIndex < 0 ? null : previewNode?.id || "null",
      sourceId: null,
      targetIndex: previewIndex,
      focus: null,
      moving: null,
      preview: previewIndex >= 0,
      description: previewIndex < 0
        ? lastDescription
        : previewIndex === nodes.length
          ? `预览插入位置 ${previewIndex}：新节点可连接在末尾，next 为 null。`
          : `预览索引 ${previewIndex}：当前节点为 ${previewNode.id}，值为“${previewNode.value}”。`
    };

    renderOperation(currentFrame);
    renderNodes(currentFrame);

    if (currentFrame.nodes.length === 0) {
      listViewport.scrollLeft = 0;
    }

    headValue.value = currentFrame.nodes[0]?.id || "null";
    sizeValue.value = String(currentFrame.nodes.length);
    indexValue.value = currentFrame.targetIndex >= 0 ? String(currentFrame.targetIndex) : "—";

    const targetNode = currentFrame.nodes.find((node) => node.id === currentFrame.targetId)
      || (currentFrame.candidate?.node.id === currentFrame.targetId ? currentFrame.candidate.node : null);
    currentValue.value = currentFrame.targetId === "null" ? "null" : targetNode?.value || "—";
    stepDescription.textContent = currentFrame.description;
    updateAlgorithmControls(controller);
  }

  const controller = new window.DSV.AnimationController({
    visualizationPanel: document.getElementById("visualization-panel"),
    canvasTarget: listDemo,
    preferencePrefix: "list-linked",
    onRender: renderList,
    onComplete(command) {
      nodes = cloneNodes(command.frames[command.frames.length - 1].nodes);
    },
    onRestore(before) {
      nodes = cloneNodes(before);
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
    controller.beginCommand({ label, result, frames, before: cloneNodes(nodes), recordHistory });
  }

  function insertAt(index, value) {
    const before = cloneNodes(nodes);
    const node = { id: `N${nextNodeNumber++}`, value };
    const candidate = { kind: "new", node, nextId: null };
    const after = cloneNodes(before);
    after.splice(index, 0, node);
    const frames = [createFrame(before, `创建节点 ${node.id}，data = “${value}”，准备在索引 ${index} 插入。`, {
      candidate,
      targetId: node.id,
      targetIndex: index,
      focus: "data"
    })];

    if (index === 0) {
      const oldHead = before[0]?.id || null;
      frames.push(createFrame(before, `执行 ${node.id}.next = head，使新节点指向 ${oldHead || "null"}。`, {
        candidate: { ...candidate, nextId: oldHead },
        targetId: node.id,
        sourceId: oldHead,
        targetIndex: 0,
        focus: "next"
      }));
      frames.push(createFrame(after, `head 改为指向 ${node.id}，新节点成为第一个节点。`, {
        targetId: node.id,
        targetIndex: 0,
        focus: "next"
      }));
    } else {
      const predecessor = before[index - 1];
      const oldNext = before[index]?.id || null;
      frames.push(...createTraversalFrames(before, index - 1, {
        candidate,
        focus: "next",
        action: "确定插入位置的前驱节点"
      }));
      frames.push(createFrame(before, `执行 ${node.id}.next = ${predecessor.id}.next，使新节点指向 ${oldNext || "null"}。`, {
        candidate: { ...candidate, nextId: oldNext },
        targetId: node.id,
        sourceId: predecessor.id,
        targetIndex: index,
        focus: "next"
      }));
      frames.push(createFrame(after, `执行 ${predecessor.id}.next = ${node.id}，将新节点接入链表。`, {
        targetId: node.id,
        sourceId: predecessor.id,
        targetIndex: index,
        focus: "next"
      }));
    }

    frames.push(createFrame(after, `插入完成，索引 ${index} 的节点为 ${node.id}，共有 ${after.length} 个节点。`));
    beginCommand(`在索引 ${index} 插入 ${value}`, `已插入：${value}（索引 ${index}，节点 ${node.id}）`, frames);
  }

  function deleteAt(index) {
    const before = cloneNodes(nodes);
    const removed = { ...before[index] };
    const removedNext = before[index + 1]?.id || null;
    const after = cloneNodes(before.filter((_, position) => position !== index));
    const frames = [createFrame(before, `准备删除索引 ${index} 的节点，先定位相关节点并暂存删除值。`)];

    if (index === 0) {
      frames.push(createFrame(before, `head 指向待删除节点 ${removed.id}，读取 data = “${removed.value}”。`, {
        targetId: removed.id,
        targetIndex: 0,
        focus: "data",
        moving: `删除值：${removed.value}`
      }));
      frames.push(createFrame(after, `执行 head = ${removed.id}.next，head 改为 ${removedNext || "null"}。`, {
        candidate: { kind: "removed", node: removed, nextId: removedNext },
        targetId: removedNext || "null",
        targetIndex: 0,
        focus: "next"
      }));
    } else {
      const predecessor = before[index - 1];
      frames.push(...createTraversalFrames(before, index - 1, {
        focus: "next",
        action: "确定待删除节点的前驱"
      }));
      frames.push(createFrame(before, `${predecessor.id}.next 当前指向待删除节点 ${removed.id}，读取 data = “${removed.value}”。`, {
        targetId: removed.id,
        sourceId: predecessor.id,
        targetIndex: index,
        focus: "next",
        moving: `删除值：${removed.value}`
      }));
      frames.push(createFrame(after, `执行 ${predecessor.id}.next = ${removed.id}.next，绕过节点 ${removed.id}。`, {
        candidate: { kind: "removed", node: removed, nextId: removedNext },
        targetId: removedNext || "null",
        sourceId: predecessor.id,
        targetIndex: index,
        focus: "next"
      }));
    }

    frames.push(createFrame(after, `将 ${removed.id}.next 置为 null，返回“${removed.value}”。`, {
      candidate: { kind: "removed", node: removed, nextId: null },
      targetId: removed.id,
      targetIndex: index,
      focus: "next"
    }));
    frames.push(createFrame(after, `删除完成，链表还剩 ${after.length} 个节点。`, { moving: `删除值：${removed.value}` }));
    beginCommand(`删除索引 ${index} 的 ${removed.value}`, `已删除：${removed.value}（索引 ${index}，节点 ${removed.id}）`, frames);
  }

  function updateAt(index, value) {
    const before = cloneNodes(nodes);
    const previous = before[index].value;
    const after = cloneNodes(before);
    after[index] = { ...after[index], value };
    const frames = [createFrame(before, `准备修改索引 ${index}，链表链接不变，只更新节点 data。`)];

    frames.push(...createTraversalFrames(before, index, {
      focus: "data",
      action: `读取原值“${previous}”`
    }));
    frames.push(createFrame(after, `${after[index].id}.data 从“${previous}”更新为“${value}”，next 保持不变。`, {
      targetId: after[index].id,
      targetIndex: index,
      focus: "data",
      moving: `新值：${value}`
    }));
    frames.push(createFrame(after, `修改完成，索引 ${index} 的节点 ${after[index].id} 当前为“${value}”。`));
    beginCommand(`修改索引 ${index} 为 ${value}`, `已修改索引 ${index}：${previous} → ${value}`, frames);
  }

  function getAt(index) {
    const snapshot = cloneNodes(nodes);
    const value = snapshot[index].value;
    const frames = [createFrame(snapshot, "准备按索引读取节点，此操作不会修改链表。")];

    frames.push(...createTraversalFrames(snapshot, index, {
      focus: "data",
      action: `读取 data = “${value}”`
    }));
    frames.push(createFrame(snapshot, `读取完成，索引 ${index} 的值为“${value}”，链表未改变。`));
    beginCommand(`读取索引 ${index}`, `索引 ${index} 的元素：${value}`, frames, false);
  }

  function clearList() {
    const before = cloneNodes(nodes);
    const after = [];
    beginCommand("清空链表", "已清空链表", [
      createFrame(before, `准备清空 ${before.length} 个节点，将 head 与链表断开。`),
      createFrame(after, "head = null，链表中的所有节点已移除。"),
      createFrame(after, "清空完成，节点数量为 0，可以重新插入元素。")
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
    const maximum = allowEnd ? nodes.length : nodes.length - 1;
    if (index < 0 || index > maximum) {
      const message = allowEnd
        ? `插入索引应在 0 到 ${nodes.length} 之间。`
        : `节点索引应在 0 到 ${nodes.length - 1} 之间。`;
      indexInput.setCustomValidity(message);
      indexInput.setAttribute("aria-invalid", "true");
      indexInput.reportValidity();
      return null;
    }

    indexInput.removeAttribute("aria-invalid");
    return index;
  }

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
    previewIndex = Number.isInteger(index) && index >= 0 && index <= nodes.length ? index : -1;
    if (!controller.isActive) {
      controller.render();
    }
  });

  updateButton.addEventListener("click", () => {
    if (controller.isActive || nodes.length === 0) {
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
    if (controller.isActive || nodes.length === 0) {
      return;
    }
    const index = readIndex();
    if (index !== null) {
      deleteAt(index);
    }
  });

  getButton.addEventListener("click", () => {
    if (controller.isActive || nodes.length === 0) {
      return;
    }
    const index = readIndex();
    if (index !== null) {
      getAt(index);
    }
  });

  clearButton.addEventListener("click", () => {
    if (!controller.isActive && nodes.length > 0) {
      clearList();
    }
  });
})();
