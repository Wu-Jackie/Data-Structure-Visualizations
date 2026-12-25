(() => {
  const stackDemo = document.querySelector(".visualization-demo");
  const pushForm = document.getElementById("stack-push-form");
  const valueInput = document.getElementById("stack-value");
  const pushButton = document.getElementById("push-button");
  const popButton = document.getElementById("pop-button");
  const peekButton = document.getElementById("peek-button");
  const clearButton = document.getElementById("clear-button");
  const operationResult = document.getElementById("operation-result");
  const operationSlot = document.getElementById("stack-operation-slot");
  const linkedList = document.getElementById("stack-linked-list");
  const topValue = document.getElementById("top-value");
  const sizeValue = document.getElementById("size-value");
  const nextValue = document.getElementById("next-value");
  const stepDescription = document.getElementById("step-description");

  let nodes = [];
  let nextNodeNumber = 1;
  let lastDescription = "等待执行栈操作。";

  function cloneNodes(source) {
    return source.map((node) => ({ ...node }));
  }

  function createNodeCard(node, nextId, {
    isTop = false,
    isTarget = false,
    focus = null,
    occurrence = 0,
    duplicateCount = 0
  } = {}) {
    const card = document.createElement("div");
    card.className = "linked-node-card";
    card.classList.toggle("is-top", isTop);
    card.classList.toggle("is-target", isTarget);
    card.classList.toggle("focus-data", focus === "data");
    card.classList.toggle("focus-next", focus === "next");
    card.setAttribute("role", "img");

    const header = document.createElement("div");
    header.className = "node-header";

    const nodeId = document.createElement("span");
    nodeId.textContent = node.id;

    const nodeLabel = document.createElement("span");
    nodeLabel.textContent = "节点";
    header.append(nodeId, nodeLabel);

    const data = document.createElement("div");
    data.className = "node-data";

    const dataLabel = document.createElement("span");
    dataLabel.className = "node-field-label";
    dataLabel.textContent = "data";

    const value = document.createElement("span");
    value.className = "node-value";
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
    next.className = "node-next";

    const nextLabel = document.createElement("span");
    nextLabel.textContent = "next";

    const nextReference = document.createElement("span");
    nextReference.className = "node-next-value";
    nextReference.textContent = nextId || "null";
    next.append(nextLabel, nextReference);

    if (isTop) {
      const topPointer = document.createElement("span");
      topPointer.className = "node-top-pointer";
      topPointer.textContent = "top ↓";
      card.append(topPointer);
    }

    const duplicateDescription = duplicateCount > 1
      ? `，相同值第 ${occurrence} 个，共 ${duplicateCount} 个`
      : "";
    const targetDescription = isTarget ? "，当前操作节点" : "";
    const focusDescription = focus === "data"
      ? "，正在读取数据"
      : focus === "next" ? "，正在操作 next 指针" : "";
    card.setAttribute("aria-label", `节点 ${node.id}，数据 ${node.value}${duplicateDescription}，next 指向 ${nextId || "null"}${isTop ? "，top 指向此节点" : ""}${targetDescription}${focusDescription}`);
    card.append(header, data, next);
    return card;
  }

  function createArrow() {
    const arrow = document.createElement("span");
    arrow.className = "node-arrow";
    arrow.setAttribute("aria-hidden", "true");
    arrow.textContent = "→";
    return arrow;
  }

  function createNullTerminal() {
    const terminal = document.createElement("span");
    terminal.className = "null-terminal";
    terminal.textContent = "null";
    return terminal;
  }

  function renderOperation(frame, valueOccurrences, valueCounts) {
    if (frame.candidate) {
      const { kind, node, nextId } = frame.candidate;
      const label = document.createElement("span");
      label.className = "stack-operation-label";
      label.textContent = kind === "new" ? "新节点" : "弹出节点";

      const occurrence = (valueOccurrences.get(node.value) || 0) + 1;
      valueOccurrences.set(node.value, occurrence);
      const card = createNodeCard(node, nextId, {
        isTarget: frame.targetId === node.id,
        focus: frame.targetId === node.id ? frame.focus : null,
        occurrence,
        duplicateCount: valueCounts.get(node.value) || 0
      });
      operationSlot.replaceChildren(label, card);
      return;
    }

    if (frame.moving) {
      const value = document.createElement("span");
      value.className = "stack-operation-value";
      value.textContent = frame.moving;
      operationSlot.replaceChildren(value);
      return;
    }

    const hint = document.createElement("span");
    hint.className = "stack-operation-hint";
    hint.textContent = "新节点和弹出节点在这里显示";
    operationSlot.replaceChildren(hint);
  }

  function renderNodes(frame, valueOccurrences, valueCounts) {
    if (frame.nodes.length === 0) {
      const emptyItem = document.createElement("li");
      emptyItem.className = "empty-linked-node";

      const topReference = document.createElement("span");
      topReference.className = "empty-top-reference";
      topReference.textContent = "top = null";

      const emptyText = document.createElement("span");
      emptyText.className = "empty-linked-text";
      emptyText.textContent = "栈为空";
      emptyItem.append(topReference, createArrow(), createNullTerminal(), emptyText);
      linkedList.replaceChildren(emptyItem);
      return;
    }

    const items = frame.nodes.map((node, index) => {
      const item = document.createElement("li");
      item.className = "linked-node-item";
      const nextId = frame.nodes[index + 1]?.id || null;
      const occurrence = (valueOccurrences.get(node.value) || 0) + 1;
      valueOccurrences.set(node.value, occurrence);

      const card = createNodeCard(node, nextId, {
        isTop: index === 0,
        isTarget: frame.targetId === node.id,
        focus: frame.targetId === node.id ? frame.focus : null,
        occurrence,
        duplicateCount: valueCounts.get(node.value) || 0
      });
      item.append(card);

      if (index < frame.nodes.length - 1) {
        item.append(createArrow());
      } else {
        item.append(createArrow(), createNullTerminal());
      }
      return item;
    });

    linkedList.replaceChildren(...items);
  }

  function updateAlgorithmControls(controller) {
    const isActive = controller.isActive;
    valueInput.disabled = isActive;
    pushButton.disabled = isActive;
    popButton.disabled = isActive || nodes.length === 0;
    peekButton.disabled = isActive || nodes.length === 0;
    clearButton.disabled = isActive || nodes.length === 0;
  }

  function renderStack(frame, controller) {
    const currentFrame = frame || {
      nodes,
      candidate: null,
      targetId: null,
      focus: null,
      moving: null,
      description: lastDescription
    };
    const visibleNodes = currentFrame.candidate
      ? [currentFrame.candidate.node, ...currentFrame.nodes]
      : currentFrame.nodes;
    const valueCounts = new Map();
    const valueOccurrences = new Map();

    for (const node of visibleNodes) {
      valueCounts.set(node.value, (valueCounts.get(node.value) || 0) + 1);
    }
    renderOperation(currentFrame, valueOccurrences, valueCounts);
    renderNodes(currentFrame, valueOccurrences, valueCounts);
    topValue.value = currentFrame.nodes[0]?.id || "null";
    sizeValue.value = String(currentFrame.nodes.length);
    nextValue.value = currentFrame.nodes[1]?.id || "null";
    stepDescription.textContent = currentFrame.description;
    updateAlgorithmControls(controller);
  }

  const controller = new window.DSV.AnimationController({
    visualizationPanel: document.getElementById("visualization-panel"),
    canvasTarget: stackDemo,
    preferencePrefix: "stack-linked",
    onRender: renderStack,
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

  function push(value) {
    const before = cloneNodes(nodes);
    const node = { id: `N${nextNodeNumber++}`, value };
    const after = [{ ...node }, ...cloneNodes(before)];
    const oldTopId = before[0]?.id || null;

    beginCommand(`入栈 ${value}`, `已入栈：${value}（节点 ${node.id}）`, [
      {
        nodes: before,
        candidate: { kind: "new", node: { ...node }, nextId: null },
        targetId: node.id,
        focus: "next",
        moving: null,
        description: `创建新节点 ${node.id}，data = “${value}”，next 初始为 null。`
      },
      {
        nodes: before,
        candidate: { kind: "new", node: { ...node }, nextId: oldTopId },
        targetId: node.id,
        focus: "next",
        moving: null,
        description: `将 ${node.id}.next 指向原栈顶 ${oldTopId || "null"}。`
      },
      {
        nodes: after,
        candidate: null,
        targetId: node.id,
        focus: null,
        moving: null,
        description: `top 指向 ${node.id}，新节点成为栈顶。`
      },
      {
        nodes: after,
        candidate: null,
        targetId: null,
        focus: null,
        moving: null,
        description: `入栈完成，栈中共有 ${after.length} 个节点。`
      }
    ]);
  }

  function pop() {
    const before = cloneNodes(nodes);
    const removed = { ...before[0] };
    const after = cloneNodes(before.slice(1));
    const newTopId = after[0]?.id || null;

    beginCommand(`出栈 ${removed.value}`, `已出栈：${removed.value}（节点 ${removed.id}）`, [
      {
        nodes: before,
        candidate: null,
        targetId: null,
        focus: null,
        moving: null,
        description: "准备出栈，先检查 top；当前栈不为空。"
      },
      {
        nodes: before,
        candidate: null,
        targetId: removed.id,
        focus: "data",
        moving: null,
        description: `定位栈顶节点 ${removed.id}，读取 data = “${removed.value}”。`
      },
      {
        nodes: after,
        candidate: { kind: "removed", node: removed, nextId: newTopId },
        targetId: removed.id,
        focus: "data",
        moving: null,
        description: `top 移至 ${newTopId || "null"}，节点 ${removed.id} 已脱离链表，返回 “${removed.value}”。`
      },
      {
        nodes: after,
        candidate: { kind: "removed", node: removed, nextId: null },
        targetId: removed.id,
        focus: "next",
        moving: null,
        description: `将 ${removed.id}.next 置为 null，出栈完成。`
      }
    ]);
  }

  function peek() {
    const snapshot = cloneNodes(nodes);
    const top = snapshot[0];

    beginCommand(`查看栈顶 ${top.value}`, `栈顶元素：${top.value}（节点 ${top.id}）`, [
      {
        nodes: snapshot,
        candidate: null,
        targetId: null,
        focus: null,
        moving: null,
        description: "准备读取栈顶元素，此操作不会修改链表。"
      },
      {
        nodes: snapshot,
        candidate: null,
        targetId: top.id,
        focus: "data",
        moving: `栈顶：${top.value}`,
        description: `top 指向 ${top.id}，读取 data = “${top.value}”。`
      },
      {
        nodes: snapshot,
        candidate: null,
        targetId: null,
        focus: null,
        moving: null,
        description: "查看完成，节点、top 和 next 均未改变。"
      }
    ], false);
  }

  function clearStack() {
    const before = cloneNodes(nodes);
    const after = [];

    beginCommand("清空栈", "已清空栈", [
      {
        nodes: before,
        candidate: null,
        targetId: null,
        focus: null,
        moving: null,
        description: `准备清空 ${before.length} 个节点，从 top 开始依次断开。`
      },
      {
        nodes: after,
        candidate: null,
        targetId: null,
        focus: null,
        moving: null,
        description: "top 置为 null，链表中的所有节点已移除。"
      },
      {
        nodes: after,
        candidate: null,
        targetId: null,
        focus: null,
        moving: null,
        description: "清空完成，元素数量为 0，可以重新入栈。"
      }
    ]);
  }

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
    push(value);
    valueInput.value = "";
  });

  valueInput.addEventListener("input", () => {
    valueInput.setCustomValidity("");
    valueInput.removeAttribute("aria-invalid");
    delete operationResult.dataset.tone;
  });

  popButton.addEventListener("click", () => {
    if (!controller.isActive && nodes.length > 0) {
      pop();
    }
  });

  peekButton.addEventListener("click", () => {
    if (!controller.isActive && nodes.length > 0) {
      peek();
    }
  });

  clearButton.addEventListener("click", () => {
    if (!controller.isActive && nodes.length > 0) {
      clearStack();
    }
  });
})();
