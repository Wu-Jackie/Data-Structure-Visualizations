(() => {
  const queueDemo = document.querySelector(".visualization-demo");
  const enqueueForm = document.getElementById("queue-enqueue-form");
  const valueInput = document.getElementById("queue-value");
  const enqueueButton = document.getElementById("enqueue-button");
  const dequeueButton = document.getElementById("dequeue-button");
  const peekButton = document.getElementById("peek-button");
  const clearButton = document.getElementById("clear-button");
  const operationResult = document.getElementById("operation-result");
  const operationSlot = document.getElementById("queue-operation-slot");
  const linkedList = document.getElementById("queue-linked-list");
  const queueViewport = document.getElementById("queue-viewport");
  const frontValue = document.getElementById("front-value");
  const rearValue = document.getElementById("rear-value");
  const sizeValue = document.getElementById("size-value");
  const nextValue = document.getElementById("next-value");
  const stepDescription = document.getElementById("step-description");

  let nodes = [];
  let nextNodeNumber = 1;
  let lastDescription = "等待执行队列操作。";

  function cloneNodes(source) {
    return source.map((node) => ({ ...node }));
  }

  function createNodeCard(node, nextId, {
    isFront = false,
    isRear = false,
    isTarget = false,
    focus = null,
    occurrence = 0,
    duplicateCount = 0,
    context = ""
  } = {}) {
    const card = document.createElement("div");
    card.className = "queue-node-card";
    card.classList.toggle("is-front", isFront);
    card.classList.toggle("is-rear", isRear);
    card.classList.toggle("is-target", isTarget);
    card.classList.toggle("focus-data", focus === "data");
    card.classList.toggle("focus-next", focus === "next");
    card.setAttribute("role", "img");

    const header = document.createElement("div");
    header.className = "queue-node-header";

    const nodeId = document.createElement("span");
    nodeId.textContent = node.id;

    const nodeLabel = document.createElement("span");
    nodeLabel.textContent = "节点";
    header.append(nodeId, nodeLabel);

    const data = document.createElement("div");
    data.className = "queue-node-data";

    const dataLabel = document.createElement("span");
    dataLabel.className = "queue-node-field-label";
    dataLabel.textContent = "data";

    const value = document.createElement("span");
    value.className = "queue-node-value";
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
    next.className = "queue-node-next";

    const nextLabel = document.createElement("span");
    nextLabel.textContent = "next";

    const nextReference = document.createElement("span");
    nextReference.className = "queue-node-next-value";
    nextReference.textContent = nextId || "null";
    next.append(nextLabel, nextReference);

    if (isFront || isRear) {
      const pointers = document.createElement("span");
      pointers.className = "queue-node-pointers";
      pointers.setAttribute("aria-hidden", "true");
      pointers.textContent = isFront && isRear ? "front ↓ · rear ↓" : isFront ? "front ↓" : "rear ↓";
      card.append(pointers);
    }

    const duplicateDescription = duplicateCount > 1
      ? `，相同值第 ${occurrence} 个，共 ${duplicateCount} 个`
      : "";
    const targetDescription = isTarget ? "，当前操作节点" : "";
    const focusDescription = focus === "data"
      ? "，正在读取数据"
      : focus === "next" ? "，正在操作 next 指针" : "";
    const pointerDescription = `${isFront ? "，front 指向此节点" : ""}${isRear ? "，rear 指向此节点" : ""}`;
    card.setAttribute("aria-label", `节点 ${node.id}，数据 ${node.value}${duplicateDescription}，next 指向 ${nextId || "null"}${context ? `，${context}` : ""}${pointerDescription}${targetDescription}${focusDescription}`);
    card.append(header, data, next);
    return card;
  }

  function createArrow() {
    const arrow = document.createElement("span");
    arrow.className = "queue-node-arrow";
    arrow.setAttribute("aria-hidden", "true");
    arrow.textContent = "→";
    return arrow;
  }

  function createTerminal(text, isPending = false) {
    const terminal = document.createElement("span");
    terminal.className = isPending ? "queue-pending-reference" : "queue-null-terminal";
    terminal.setAttribute("aria-hidden", "true");
    terminal.textContent = text;
    return terminal;
  }

  function renderOperation(frame, valueOccurrences, valueCounts) {
    if (frame.candidate) {
      const { kind, node, nextId } = frame.candidate;
      const label = document.createElement("span");
      label.className = "queue-operation-label";
      label.textContent = kind === "new" ? `新节点 ${node.id}` : `出队节点 ${node.id}`;

      const occurrence = (valueOccurrences.get(node.value) || 0) + 1;
      valueOccurrences.set(node.value, occurrence);
      const card = createNodeCard(node, nextId, {
        isTarget: frame.targetId === node.id,
        focus: frame.targetId === node.id ? frame.focus : null,
        occurrence,
        duplicateCount: valueCounts.get(node.value) || 0,
        context: kind === "new" ? "等待入队" : "已从队列移除"
      });
      operationSlot.replaceChildren(label, card);
      return;
    }

    if (frame.moving) {
      const value = document.createElement("span");
      value.className = "queue-operation-value";
      value.textContent = frame.moving;
      operationSlot.replaceChildren(value);
      return;
    }

    const hint = document.createElement("span");
    hint.className = "queue-operation-hint";
    hint.textContent = "新节点和出队节点在这里显示";
    operationSlot.replaceChildren(hint);
  }

  function renderNodes(frame, valueOccurrences, valueCounts) {
    if (frame.nodes.length === 0) {
      const emptyItem = document.createElement("li");
      emptyItem.className = "queue-empty-node";

      const references = document.createElement("span");
      references.className = "queue-empty-references";
      const frontReference = document.createElement("span");
      frontReference.className = "queue-empty-reference";
      frontReference.textContent = "front = null";
      const rearReference = document.createElement("span");
      rearReference.className = "queue-empty-reference";
      rearReference.textContent = "rear = null";
      references.append(frontReference, rearReference);

      const emptyText = document.createElement("span");
      emptyText.className = "queue-empty-text";
      emptyText.textContent = "队列为空";
      emptyItem.append(references, createArrow(), createTerminal("null"), emptyText);
      linkedList.replaceChildren(emptyItem);
      return;
    }

    const items = frame.nodes.map((node, index) => {
      const item = document.createElement("li");
      item.className = "queue-node-item";
      const isLast = index === frame.nodes.length - 1;
      const hasPendingLink = frame.linkFromId === node.id && frame.linkToId;
      const nextId = hasPendingLink ? frame.linkToId : frame.nodes[index + 1]?.id || null;
      const occurrence = (valueOccurrences.get(node.value) || 0) + 1;
      valueOccurrences.set(node.value, occurrence);

      const card = createNodeCard(node, nextId, {
        isFront: index === 0,
        isRear: isLast,
        isTarget: frame.targetId === node.id,
        focus: frame.targetId === node.id ? frame.focus : null,
        occurrence,
        duplicateCount: valueCounts.get(node.value) || 0,
        context: `队列第 ${index + 1} 个`
      });
      item.append(card);

      if (!isLast) {
        item.append(createArrow());
      } else if (hasPendingLink) {
        item.append(createArrow(), createTerminal(frame.linkToId, true));
      } else {
        item.append(createArrow(), createTerminal("null"));
      }
      return item;
    });

    linkedList.replaceChildren(...items);
  }

  function updateAlgorithmControls(controller) {
    const isActive = controller.isActive;
    valueInput.disabled = isActive;
    enqueueButton.disabled = isActive;
    dequeueButton.disabled = isActive || nodes.length === 0;
    peekButton.disabled = isActive || nodes.length === 0;
    clearButton.disabled = isActive || nodes.length === 0;
  }

  function renderQueue(frame, controller) {
    const currentFrame = frame || {
      nodes,
      candidate: null,
      targetId: null,
      focus: null,
      moving: null,
      linkFromId: null,
      linkToId: null,
      description: lastDescription
    };
    const visibleNodes = currentFrame.candidate
      ? currentFrame.candidate.kind === "new"
        ? [...currentFrame.nodes, currentFrame.candidate.node]
        : [currentFrame.candidate.node, ...currentFrame.nodes]
      : currentFrame.nodes;
    const valueCounts = new Map();
    const valueOccurrences = new Map();

    for (const node of visibleNodes) {
      valueCounts.set(node.value, (valueCounts.get(node.value) || 0) + 1);
    }

    if (currentFrame.candidate?.kind === "new") {
      renderNodes(currentFrame, valueOccurrences, valueCounts);
      renderOperation(currentFrame, valueOccurrences, valueCounts);
    } else {
      renderOperation(currentFrame, valueOccurrences, valueCounts);
      renderNodes(currentFrame, valueOccurrences, valueCounts);
    }

    if (currentFrame.nodes.length === 0) {
      queueViewport.scrollLeft = 0;
    }

    const front = currentFrame.nodes[0];
    frontValue.value = front?.id || "null";
    rearValue.value = currentFrame.nodes[currentFrame.nodes.length - 1]?.id || "null";
    sizeValue.value = String(currentFrame.nodes.length);
    nextValue.value = currentFrame.linkFromId === front?.id
      ? currentFrame.linkToId || "null"
      : currentFrame.nodes[1]?.id || "null";
    stepDescription.textContent = currentFrame.description;
    updateAlgorithmControls(controller);
  }

  const controller = new window.DSV.AnimationController({
    visualizationPanel: document.getElementById("visualization-panel"),
    canvasTarget: queueDemo,
    preferencePrefix: "queue-linked",
    onRender: renderQueue,
    onComplete(command) {
      nodes = cloneNodes(command.frames[command.frames.length - 1].nodes);
    },
    onRestore(before) {
      nodes = cloneNodes(before);
      lastDescription = "已恢复到此操作之前的状态。";
    },
    onStatus(message) {
      delete operationResult.dataset.tone;
      operationResult.textContent = message;
    }
  });

  function beginCommand(label, result, frames, recordHistory = true) {
    lastDescription = frames[frames.length - 1].description;
    controller.beginCommand({ label, result, frames, before: cloneNodes(nodes), recordHistory });
  }

  function enqueue(value) {
    const before = cloneNodes(nodes);
    const node = { id: `N${nextNodeNumber++}`, value };
    const after = [...before, { ...node }];
    const oldRear = before[before.length - 1];
    const frontId = after[0].id;

    beginCommand(`入队 ${value}`, `已入队：${value}（节点 ${node.id}）`, [
      {
        nodes: before,
        candidate: { kind: "new", node: { ...node }, nextId: null },
        targetId: node.id,
        focus: "data",
        moving: null,
        description: `创建新节点 ${node.id}，data = “${value}”，next 初始为 null。`
      },
      {
        nodes: before,
        candidate: { kind: "new", node: { ...node }, nextId: null },
        targetId: oldRear?.id || node.id,
        focus: "next",
        moving: null,
        linkFromId: oldRear?.id || null,
        linkToId: oldRear ? node.id : null,
        description: oldRear
          ? `将原队尾 ${oldRear.id}.next 从 null 改为 ${node.id}。`
          : `当前队列为空，${node.id}.next 保持 null，准备设置 front 和 rear。`
      },
      {
        nodes: after,
        candidate: null,
        targetId: node.id,
        focus: null,
        moving: null,
        description: oldRear
          ? `rear 从 ${oldRear.id} 移至 ${node.id}，新节点成为队尾。`
          : `front 和 rear 同时指向 ${node.id}，空队列已包含第一个节点。`
      },
      {
        nodes: after,
        candidate: null,
        targetId: null,
        focus: null,
        moving: null,
        description: `入队完成，front = ${frontId}，rear = ${node.id}，共有 ${after.length} 个节点。`
      }
    ]);
  }

  function dequeue() {
    const before = cloneNodes(nodes);
    const removed = { ...before[0] };
    const after = cloneNodes(before.slice(1));
    const newFrontId = after[0]?.id || null;
    const rearId = after[after.length - 1]?.id || null;

    beginCommand(`出队 ${removed.value}`, `已出队：${removed.value}（节点 ${removed.id}）`, [
      {
        nodes: before,
        candidate: null,
        targetId: null,
        focus: null,
        moving: null,
        description: "准备出队，先检查 front；当前队列不为空。"
      },
      {
        nodes: before,
        candidate: null,
        targetId: removed.id,
        focus: "data",
        moving: null,
        description: `定位队头节点 ${removed.id}，读取 data = “${removed.value}”。`
      },
      {
        nodes: after,
        candidate: { kind: "removed", node: removed, nextId: newFrontId },
        targetId: removed.id,
        focus: "data",
        moving: null,
        description: newFrontId
          ? `front 从 ${removed.id} 移至 ${newFrontId}，节点 ${removed.id} 已脱离链表。`
          : `front 和 rear 均置为 null，唯一的节点 ${removed.id} 已脱离链表。`
      },
      {
        nodes: after,
        candidate: { kind: "removed", node: removed, nextId: null },
        targetId: removed.id,
        focus: "next",
        moving: null,
        description: `将 ${removed.id}.next 置为 null，完成节点移除。`
      },
      {
        nodes: after,
        candidate: null,
        targetId: null,
        focus: null,
        moving: `出队值：${removed.value}`,
        description: `出队完成，返回“${removed.value}”，front = ${newFrontId || "null"}，rear = ${rearId || "null"}。`
      }
    ]);
  }

  function peek() {
    const snapshot = cloneNodes(nodes);
    const front = snapshot[0];

    beginCommand(`查看队头 ${front.value}`, `队头元素：${front.value}（节点 ${front.id}）`, [
      {
        nodes: snapshot,
        candidate: null,
        targetId: null,
        focus: null,
        moving: null,
        description: "准备读取队头元素，此操作不会修改链表。"
      },
      {
        nodes: snapshot,
        candidate: null,
        targetId: front.id,
        focus: "data",
        moving: `队头：${front.value}`,
        description: `front 指向 ${front.id}，读取 data = “${front.value}”。`
      },
      {
        nodes: snapshot,
        candidate: null,
        targetId: null,
        focus: null,
        moving: null,
        description: "查看完成，节点、front、rear 和 next 均未改变。"
      }
    ], false);
  }

  function clearQueue() {
    const before = cloneNodes(nodes);
    const after = [];

    beginCommand("清空队列", "已清空队列", [
      {
        nodes: before,
        candidate: null,
        targetId: null,
        focus: null,
        moving: null,
        description: `准备清空 ${before.length} 个节点，断开 front、rear 与链表的连接。`
      },
      {
        nodes: after,
        candidate: null,
        targetId: null,
        focus: null,
        moving: null,
        description: "front 和 rear 均置为 null，链表中的所有节点已移除。"
      },
      {
        nodes: after,
        candidate: null,
        targetId: null,
        focus: null,
        moving: null,
        description: "清空完成，元素数量为 0，可以重新入队。"
      }
    ]);
  }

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
    enqueue(value);
    valueInput.value = "";
  });

  valueInput.addEventListener("input", () => {
    valueInput.setCustomValidity("");
    valueInput.removeAttribute("aria-invalid");
    delete operationResult.dataset.tone;
  });

  dequeueButton.addEventListener("click", () => {
    if (!controller.isActive && nodes.length > 0) {
      dequeue();
    }
  });

  peekButton.addEventListener("click", () => {
    if (!controller.isActive && nodes.length > 0) {
      peek();
    }
  });

  clearButton.addEventListener("click", () => {
    if (!controller.isActive && nodes.length > 0) {
      clearQueue();
    }
  });
})();
