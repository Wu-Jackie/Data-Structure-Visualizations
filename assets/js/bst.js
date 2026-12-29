(() => {
  const MIN_VALUE = -9999;
  const MAX_VALUE = 9999;
  const MAX_NODES = 40;
  const NODE_RADIUS = 28;
  const X_GAP = 88;
  const Y_GAP = 92;
  const MIN_SVG_WIDTH = 640;
  const SVG_NAMESPACE = "http://www.w3.org/2000/svg";

  const treeDemo = document.querySelector(".visualization-demo");
  const form = document.getElementById("bst-form");
  const valueInput = document.getElementById("bst-value");
  const insertButton = document.getElementById("insert-button");
  const deleteButton = document.getElementById("delete-button");
  const findButton = document.getElementById("find-button");
  const traverseButton = document.getElementById("traverse-button");
  const clearButton = document.getElementById("clear-button");
  const operationResult = document.getElementById("operation-result");
  const svg = document.getElementById("bst-svg");
  const sequenceList = document.getElementById("bst-inorder");
  const sequenceEmpty = document.getElementById("bst-sequence-empty");
  const rootValue = document.getElementById("root-value");
  const nodeCount = document.getElementById("node-count");
  const treeHeight = document.getElementById("tree-height");
  const targetValue = document.getElementById("target-value");
  const comparisonCount = document.getElementById("comparison-count");
  const currentNode = document.getElementById("current-node");
  const resultValue = document.getElementById("result-value");
  const stepDescription = document.getElementById("step-description");
  const motionPreference = window.matchMedia("(prefers-reduced-motion: reduce)");

  let nextNodeId = 1;
  let displayedFrame = createEmptyFrame();
  let renderedFrameSignature = "";
  let connectionFrameRequest = 0;
  let connectionAnimationToken = 0;

  function createEmptyFrame(description = "等待执行插入、删除、查找或中序遍历。") {
    return {
      root: null,
      nodes: {},
      operation: null,
      target: null,
      activeId: null,
      pathIds: [],
      newId: null,
      foundId: null,
      predecessorId: null,
      replacementId: null,
      copiedId: null,
      removedId: null,
      traversal: [],
      comparisons: 0,
      result: "—",
      description
    };
  }

  function cloneFrame(frame) {
    return {
      ...frame,
      nodes: Object.fromEntries(Object.entries(frame.nodes).map(([id, node]) => [id, { ...node }])),
      pathIds: [...frame.pathIds],
      traversal: [...frame.traversal]
    };
  }

  function prepareOperation(base, operation, target) {
    const state = cloneFrame(base);
    Object.assign(state, {
      operation,
      target,
      activeId: null,
      pathIds: [],
      newId: null,
      foundId: null,
      predecessorId: null,
      replacementId: null,
      copiedId: null,
      removedId: null,
      traversal: [],
      comparisons: 0,
      result: "—"
    });
    return state;
  }

  function getTreeInfo(frame) {
    const nodes = [];
    const depths = new Map();
    let height = 0;

    function visit(id, depth) {
      if (id === null) {
        return;
      }
      const node = frame.nodes[id];
      nodes.push(node);
      depths.set(id, depth);
      height = Math.max(height, depth);
      visit(node.left, depth + 1);
      visit(node.right, depth + 1);
    }

    visit(frame.root, 1);
    return { nodes, depths, height };
  }

  function getInorderIds(frame) {
    const ids = [];
    function visit(id) {
      if (id === null) {
        return;
      }
      const node = frame.nodes[id];
      visit(node.left);
      ids.push(id);
      visit(node.right);
    }
    visit(frame.root);
    return ids;
  }

  function formatNode(frame, id) {
    const node = id === null ? null : frame.nodes[id];
    return node ? `${node.value} (${id})` : "—";
  }

  function createSvgElement(tag, attributes = {}, text = null) {
    const element = document.createElementNS(SVG_NAMESPACE, tag);
    for (const [name, value] of Object.entries(attributes)) {
      element.setAttribute(name, String(value));
    }
    if (text !== null) {
      element.textContent = text;
    }
    return element;
  }

  function addPathId(state, id) {
    if (!state.pathIds.includes(id)) {
      state.pathIds.push(id);
    }
  }

  function buildInsertFrames(base, target) {
    const frames = [];
    const state = prepareOperation(base, "insert", target);
    const id = `N${nextNodeId++}`;
    state.newId = id;

    function capture(description) {
      state.description = description;
      frames.push(cloneFrame(state));
    }

    capture(`准备插入 ${target}：从根节点开始比较，寻找可用的空链接。`);

    if (state.root === null) {
      state.nodes[id] = { id, value: target, left: null, right: null, parent: null };
      state.root = id;
      state.activeId = id;
      state.result = `已插入 ${target}，新节点 ${id} 成为根节点`;
      capture(`树为空，创建 ${id}（值 ${target}）作为根节点，root 指向 ${id}。`);
      return frames;
    }

    state.nodes[id] = { id, value: target, left: null, right: null, parent: null };
    capture(`已创建新节点 ${id}（值 ${target}），等待接入树中。`);

    let currentId = state.root;
    let parentId = null;
    let insertLeft = false;

    while (currentId !== null) {
      const node = state.nodes[currentId];
      state.activeId = currentId;
      addPathId(state, currentId);
      state.comparisons++;
      parentId = currentId;
      insertLeft = target < node.value;

      if (insertLeft) {
        capture(`${target} < ${node.value}，从 ${currentId} 转向左子树。`);
        currentId = node.left;
      } else if (target > node.value) {
        capture(`${target} > ${node.value}，从 ${currentId} 转向右子树。`);
        currentId = node.right;
      } else {
        capture(`${target} = ${node.value}，重复值按规则进入 ${currentId} 的右子树。`);
        currentId = node.right;
      }
    }

    state.nodes[id].parent = parentId;
    if (insertLeft) {
      state.nodes[parentId].left = id;
    } else {
      state.nodes[parentId].right = id;
    }
    state.activeId = id;
    state.result = `已插入 ${target}，节点 ${id} 接入 ${parentId} 的${insertLeft ? "左" : "右"}侧`;
    capture(`${parentId} 的${insertLeft ? "左" : "右"}孩子为 null，将 ${id} 接入该链接，插入完成。`);
    return frames;
  }

  function buildFindFrames(base, target) {
    const frames = [];
    const state = prepareOperation(base, "find", target);

    function capture(description) {
      state.description = description;
      frames.push(cloneFrame(state));
    }

    capture(`准备查找 ${target}：从根节点开始，每次比较后排除一棵子树。`);

    if (state.root === null) {
      state.result = `未找到 ${target}，当前为空树`;
      capture("root 为 null，空树中没有可比较的节点，查找结束。");
      return frames;
    }

    let currentId = state.root;
    let lastId = null;
    let missingSide = "";

    while (currentId !== null) {
      const node = state.nodes[currentId];
      state.activeId = currentId;
      addPathId(state, currentId);
      state.comparisons++;
      lastId = currentId;

      if (target === node.value) {
        state.foundId = currentId;
        state.result = `找到 ${target}，位于节点 ${currentId}`;
        capture(`${target} = ${node.value}，在 ${currentId} 找到目标，共比较 ${state.comparisons} 次。`);
        return frames;
      }

      if (target < node.value) {
        missingSide = "左";
        capture(`${target} < ${node.value}，排除 ${currentId} 的右子树，继续查看左子树。`);
        currentId = node.left;
      } else {
        missingSide = "右";
        capture(`${target} > ${node.value}，排除 ${currentId} 的左子树，继续查看右子树。`);
        currentId = node.right;
      }
    }

    state.activeId = lastId;
    state.result = `未找到 ${target}，树保持不变`;
    capture(`${lastId} 的${missingSide}孩子为 null，目标不存在，共比较 ${state.comparisons} 次。`);
    return frames;
  }

  function buildDeleteFrames(base, target) {
    const frames = [];
    const state = prepareOperation(base, "delete", target);

    function capture(description) {
      state.description = description;
      frames.push(cloneFrame(state));
    }

    capture(`准备删除 ${target}：先沿搜索路径找到第一个值相等的节点。`);

    if (state.root === null) {
      state.result = `未找到 ${target}，空树无需删除`;
      capture("root 为 null，没有可删除的节点，树保持为空。");
      return frames;
    }

    let currentId = state.root;
    let lastId = null;
    let missingSide = "";

    while (currentId !== null) {
      const node = state.nodes[currentId];
      state.activeId = currentId;
      addPathId(state, currentId);
      state.comparisons++;
      lastId = currentId;

      if (target === node.value) {
        state.foundId = currentId;
        capture(`${target} = ${node.value}，找到待删除节点 ${currentId}。`);
        break;
      }

      if (target < node.value) {
        missingSide = "左";
        capture(`${target} < ${node.value}，在 ${currentId} 的左子树中继续查找。`);
        currentId = node.left;
      } else {
        missingSide = "右";
        capture(`${target} > ${node.value}，在 ${currentId} 的右子树中继续查找。`);
        currentId = node.right;
      }
    }

    if (currentId === null) {
      state.activeId = lastId;
      state.result = `未找到 ${target}，树保持不变`;
      capture(`${lastId} 的${missingSide}孩子为 null，无法删除不存在的值。`);
      return frames;
    }

    const targetId = currentId;
    const targetNode = state.nodes[targetId];
    const parentId = targetNode.parent;
    const leftId = targetNode.left;
    const rightId = targetNode.right;

    if (leftId === null && rightId === null) {
      capture(`${targetId} 是叶节点，可以直接移除，不需要上提其他节点。`);
      if (parentId === null) {
        state.root = null;
      } else if (state.nodes[parentId].left === targetId) {
        state.nodes[parentId].left = null;
      } else {
        state.nodes[parentId].right = null;
      }
      delete state.nodes[targetId];
      state.removedId = targetId;
      state.foundId = null;
      state.activeId = parentId;
      state.result = `已删除叶节点 ${targetId}（值 ${target}）`;
      capture(parentId === null
        ? `${targetId} 是没有孩子的根节点，已移除该节点并将 root 设为 null。`
        : `已断开 ${parentId} 指向 ${targetId} 的链接并移除叶节点，删除完成。`);
      return frames;
    }

    if (leftId === null || rightId === null) {
      const childId = leftId === null ? rightId : leftId;
      const side = leftId === null ? "右" : "左";
      state.replacementId = childId;
      capture(`${targetId} 只有${side}孩子 ${childId}，将用这个孩子替代待删除节点。`);

      if (parentId === null) {
        state.root = childId;
      } else if (state.nodes[parentId].left === targetId) {
        state.nodes[parentId].left = childId;
      } else {
        state.nodes[parentId].right = childId;
      }
      state.nodes[childId].parent = parentId;
      delete state.nodes[targetId];
      state.removedId = targetId;
      state.foundId = null;
      state.activeId = childId;
      state.result = `已删除 ${target}，子节点 ${childId} 完成上提`;
      capture(parentId === null
        ? `${childId} 已上提为新根节点，其 parent 设为 null；原根节点 ${targetId} 已移除。`
        : `已将 ${parentId} 重新连接到 ${childId}，并更新 ${childId}.parent；${targetId} 已移除。`);
      return frames;
    }

    capture(`${targetId} 同时有左、右孩子，需要在左子树中寻找最大值作为前驱。`);

    let predecessorId = leftId;
    state.activeId = predecessorId;
    addPathId(state, predecessorId);
    capture(`进入左孩子 ${predecessorId}，随后沿右孩子前进，直到右链接为 null。`);

    while (state.nodes[predecessorId].right !== null) {
      predecessorId = state.nodes[predecessorId].right;
      state.activeId = predecessorId;
      addPathId(state, predecessorId);
      capture(`右孩子存在，继续前进到 ${predecessorId}（值 ${state.nodes[predecessorId].value}）。`);
    }

    const predecessor = state.nodes[predecessorId];
    const predecessorValue = predecessor.value;
    state.predecessorId = predecessorId;
    state.activeId = predecessorId;
    capture(`${predecessorId} 的右孩子为 null，因此它是左子树最大值 ${predecessorValue}，即目标的前驱。`);

    state.nodes[targetId].value = predecessorValue;
    state.copiedId = targetId;
    state.foundId = null;
    state.activeId = targetId;
    capture(`将前驱值 ${predecessorValue} 复制到 ${targetId}，覆盖原目标值 ${target}；接下来删除前驱原位置。`);

    const predecessorParentId = predecessor.parent;
    const predecessorLeftId = predecessor.left;
    if (predecessorLeftId !== null) {
      state.replacementId = predecessorLeftId;
      state.activeId = predecessorLeftId;
      capture(`前驱 ${predecessorId} 还有左孩子 ${predecessorLeftId}，删除前驱时需要把这个孩子上提并重连。`);
    }

    if (state.nodes[predecessorParentId].left === predecessorId) {
      state.nodes[predecessorParentId].left = predecessorLeftId;
    } else {
      state.nodes[predecessorParentId].right = predecessorLeftId;
    }
    if (predecessorLeftId !== null) {
      state.nodes[predecessorLeftId].parent = predecessorParentId;
    }
    delete state.nodes[predecessorId];
    state.removedId = predecessorId;
    state.predecessorId = null;
    state.activeId = predecessorLeftId === null ? targetId : predecessorLeftId;
    state.result = `已删除 ${target}，使用前驱 ${predecessorValue} 替换`;
    capture(predecessorLeftId === null
      ? `前驱 ${predecessorId} 没有左孩子，已将其父链接设为 null 并移除该节点；双孩子删除完成。`
      : `已移除前驱 ${predecessorId}，其左孩子 ${predecessorLeftId} 上提并连接到 ${predecessorParentId}；双孩子删除完成。`);
    return frames;
  }

  function buildTraversalFrames(base) {
    const frames = [];
    const state = prepareOperation(base, "traverse", null);
    const count = getTreeInfo(base).nodes.length;

    function capture(description) {
      state.description = description;
      frames.push(cloneFrame(state));
    }

    capture("中序遍历遵循“左子树 → 当前节点 → 右子树”，将逐个输出节点值。");

    function visit(id) {
      if (id === null) {
        return;
      }
      const node = state.nodes[id];
      visit(node.left);
      state.activeId = id;
      state.traversal.push(id);
      state.result = `已输出 ${state.traversal.length} / ${count} 个节点`;
      const output = state.traversal.map(nodeId => state.nodes[nodeId].value).join(", ");
      capture(`${id} 的左子树已完成，访问值 ${node.value}；当前输出：${output}。`);
      visit(node.right);
    }

    visit(state.root);
    state.activeId = null;
    state.result = `中序遍历完成，共 ${count} 个节点`;
    capture("中序遍历完成。对于这棵二叉搜索树，输出序列按非递减顺序排列。");
    return frames;
  }

  function buildClearFrames(base) {
    const frames = [];
    const state = prepareOperation(base, "clear", null);
    const count = getTreeInfo(base).nodes.length;
    state.description = `准备清空 ${count} 个节点；此操作可以通过“撤销操作”恢复。`;
    frames.push(cloneFrame(state));

    state.root = null;
    state.nodes = {};
    state.result = `已清空 ${count} 个节点`;
    state.description = "root 已设为 null，所有节点链接已清除；点击“撤销操作”可恢复清空前的树。";
    frames.push(cloneFrame(state));
    return frames;
  }

  function renderSequence(frame, inorderIds) {
    const outputIds = new Set(frame.traversal);
    sequenceEmpty.hidden = inorderIds.length > 0;
    sequenceList.hidden = inorderIds.length === 0;

    const items = inorderIds.map((id, index) => {
      const item = document.createElement("li");
      item.className = "bst-inorder-item";
      item.dataset.nodeId = id;
      item.classList.toggle("is-output", outputIds.has(id));
      item.classList.toggle("is-current", frame.activeId === id);
      item.append(document.createTextNode(String(frame.nodes[id].value)));
      const idLabel = document.createElement("span");
      idLabel.textContent = id;
      item.append(idLabel);
      const states = [outputIds.has(id) ? "已输出" : "未输出"];
      if (frame.activeId === id) {
        states.push("当前节点");
      }
      item.setAttribute("aria-label", `第 ${index + 1} 个，值 ${frame.nodes[id].value}，节点 ${id}，${states.join("，")}`);
      return item;
    });
    sequenceList.replaceChildren(...items);
  }

  function captureCurrentLayout() {
    const nodes = new Map();
    const edges = new Map();
    svg.querySelectorAll(".bst-node").forEach(element => {
      const match = /translate\(\s*(-?[\d.]+)[\s,]+(-?[\d.]+)\s*\)/.exec(element.getAttribute("transform") || "");
      if (match) {
        nodes.set(element.dataset.nodeId, { x: Number(match[1]), y: Number(match[2]) });
      }
    });
    svg.querySelectorAll(".bst-edge").forEach(element => {
      edges.set(`${element.dataset.parentId}->${element.dataset.childId}`, {
        x1: Number(element.getAttribute("x1")),
        y1: Number(element.getAttribute("y1")),
        x2: Number(element.getAttribute("x2")),
        y2: Number(element.getAttribute("y2"))
      });
    });
    return { nodes, edges };
  }

  function animateLayout(nodeMotions, edgeMotions, newConnection, duration) {
    const token = connectionAnimationToken;
    for (const motion of nodeMotions) {
      motion.element.setAttribute("transform", `translate(${motion.from.x} ${motion.from.y})`);
    }
    for (const motion of edgeMotions) {
      for (const attribute of ["x1", "y1", "x2", "y2"]) {
        motion.element.setAttribute(attribute, motion.from[attribute]);
      }
    }
    if (newConnection !== null) {
      newConnection.edge.style.opacity = "0";
      newConnection.arrowhead.style.opacity = "0";
      newConnection.edge.style.setProperty("--bst-connect-duration", `${Math.max(140, duration * .35)}ms`);
    }

    function finishLayout() {
      for (const motion of nodeMotions) {
        motion.element.setAttribute("transform", `translate(${motion.to.x} ${motion.to.y})`);
      }
      for (const motion of edgeMotions) {
        for (const attribute of ["x1", "y1", "x2", "y2"]) {
          motion.element.setAttribute(attribute, motion.to[attribute]);
        }
      }
      if (newConnection === null) {
        return;
      }
      newConnection.edge.style.opacity = "1";
      newConnection.edge.addEventListener("animationend", event => {
        if (event.animationName === "bst-line-draw" && token === connectionAnimationToken) {
          newConnection.arrowhead.style.opacity = "1";
        }
      }, { once: true });
      newConnection.edge.classList.add("is-drawing");
    }

    if (duration === 0) {
      finishLayout();
      return;
    }

    const startedAt = performance.now();
    function updateLayout(now) {
      if (token !== connectionAnimationToken) {
        return;
      }
      const progress = Math.min(1, (now - startedAt) / duration);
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
        connectionFrameRequest = requestAnimationFrame(updateLayout);
      } else {
        connectionFrameRequest = 0;
        finishLayout();
      }
    }
    connectionFrameRequest = requestAnimationFrame(updateLayout);
  }

  function renderTree(frame, animationController) {
    const frameSignature = JSON.stringify(frame);
    if (frameSignature === renderedFrameSignature) {
      return;
    }
    const previousLayout = captureCurrentLayout();
    renderedFrameSignature = frameSignature;
    cancelAnimationFrame(connectionFrameRequest);
    connectionFrameRequest = 0;
    connectionAnimationToken++;
    const { depths, height } = getTreeInfo(frame);
    const inorderIds = getInorderIds(frame);
    const count = inorderIds.length;
    const pendingId = frame.operation === "insert"
      && frame.newId !== null
      && frame.nodes[frame.newId]
      && frame.root !== frame.newId
      && frame.nodes[frame.newId].parent === null
      ? frame.newId
      : null;
    const renderIds = pendingId === null ? inorderIds : [...inorderIds, pendingId];
    const width = Math.max(MIN_SVG_WIDTH, count * X_GAP + 80);
    const contentWidth = Math.max(0, (count - 1) * X_GAP);
    const offsetX = (width - contentWidth) / 2;
    const positions = new Map();
    let maximumY = 64;

    inorderIds.forEach((id, index) => {
      const y = 64 + (depths.get(id) - 1) * Y_GAP;
      maximumY = Math.max(maximumY, y);
      positions.set(id, { x: offsetX + index * X_GAP, y });
    });
    if (pendingId !== null) {
      maximumY += Y_GAP;
      positions.set(pendingId, { x: width / 2, y: maximumY });
    }

    const movingNewNodeId = pendingId === null
      && frame.operation === "insert"
      && frame.newId !== null
      && frame.nodes[frame.newId]?.parent !== null
      && previousLayout.nodes.has(frame.newId)
      && !motionPreference.matches
      ? frame.newId
      : null;
    const layoutDuration = Math.max(240, 800 / animationController.speed);

    const svgHeight = Math.max(240, maximumY + 92);
    svg.setAttribute("viewBox", `0 0 ${width} ${svgHeight}`);
    svg.setAttribute("width", String(width));
    svg.setAttribute("height", String(svgHeight));

    const title = createSvgElement("title", { id: "bst-svg-title" },
      count === 0 ? "空二叉搜索树" : `二叉搜索树，${count} 个节点，高度 ${height}`);
    const nodeDescription = inorderIds.map(id => {
      const node = frame.nodes[id];
      const left = node.left === null ? "null" : `${node.left}（值 ${frame.nodes[node.left].value}）`;
      const right = node.right === null ? "null" : `${node.right}（值 ${frame.nodes[node.right].value}）`;
      return `${id} 的值 ${node.value}，左孩子 ${left}，右孩子 ${right}`;
    }).join("；");
    const pendingDescription = pendingId === null ? "" : `待接入新节点 ${pendingId}，值 ${frame.nodes[pendingId].value}。`;
    const description = createSvgElement("desc", { id: "bst-svg-desc" }, count === 0
      ? "当前没有节点。插入一个整数后，新节点会成为根节点。"
      : `根节点为 ${frame.root}。${nodeDescription}。${pendingDescription}箭头方向为父节点到子节点。当前步骤：${frame.description}`);
    svg.replaceChildren(title, description);

    const defs = createSvgElement("defs");
    for (const [id, className] of [
      ["bst-arrow", "bst-arrow-default"],
      ["bst-arrow-current", "bst-arrow-current"]
    ]) {
      const marker = createSvgElement("marker", {
        id,
        viewBox: "0 0 10 10",
        refX: 9,
        refY: 5,
        markerWidth: 8,
        markerHeight: 8,
        markerUnits: "userSpaceOnUse",
        orient: "auto"
      });
      marker.append(createSvgElement("path", { d: "M 1 1 L 9 5 L 1 9", class: className }));
      defs.append(marker);
    }
    svg.append(defs);

    if (count === 0) {
      svg.append(createSvgElement("text", {
        x: width / 2,
        y: 104,
        class: "bst-empty-label"
      }, "空树：插入一个整数以创建根节点"));
      renderSequence(frame, inorderIds);
      return;
    }

    const pathIds = new Set(frame.pathIds);
    const edgeGroup = createSvgElement("g", { "aria-hidden": "true" });
    let movingEdge = null;
    let movingArrowhead = null;
    const edgeMotions = [];
    for (const id of inorderIds) {
      const node = frame.nodes[id];
      for (const childId of [node.left, node.right]) {
        if (childId === null) {
          continue;
        }
        const parentPosition = positions.get(id);
        const childPosition = positions.get(childId);
        const deltaX = childPosition.x - parentPosition.x;
        const deltaY = childPosition.y - parentPosition.y;
        const distance = Math.hypot(deltaX, deltaY);
        const startOffset = NODE_RADIUS + 3;
        const endOffset = NODE_RADIUS + 7;
        const isConnecting = frame.operation === "insert" && childId === frame.newId;
        const isPath = pathIds.has(id) && pathIds.has(childId);
        const endX = childPosition.x - deltaX / distance * endOffset;
        const endY = childPosition.y - deltaY / distance * endOffset;
        const edgeAttributes = {
          x1: parentPosition.x + deltaX / distance * startOffset,
          y1: parentPosition.y + deltaY / distance * startOffset,
          x2: endX,
          y2: endY,
          class: `bst-edge${isPath ? " is-path" : ""}${isConnecting ? " is-connecting" : ""}`,
          "data-parent-id": id,
          "data-child-id": childId
        };
        if (!isConnecting) {
          edgeAttributes["marker-end"] = `url(#${isPath ? "bst-arrow-current" : "bst-arrow"})`;
        }
        const edge = createSvgElement("line", edgeAttributes);
        const previousEdge = previousLayout.edges.get(`${id}->${childId}`);
        const edgeDestination = {
          x1: edgeAttributes.x1,
          y1: edgeAttributes.y1,
          x2: edgeAttributes.x2,
          y2: edgeAttributes.y2
        };
        if (!motionPreference.matches && previousEdge
          && Object.keys(edgeDestination).some(attribute => previousEdge[attribute] !== edgeDestination[attribute])) {
          edgeMotions.push({ element: edge, from: previousEdge, to: edgeDestination });
        }
        edgeGroup.append(edge);
        if (isConnecting) {
          edge.setAttribute("pathLength", "1");
          edge.dataset.connecting = "true";
          const angle = Math.atan2(deltaY, deltaX) * 180 / Math.PI;
          const arrowhead = createSvgElement("path", {
            d: "M -9 -5 L 0 0 L -9 5",
            class: "bst-connecting-arrowhead",
            transform: `translate(${endX} ${endY}) rotate(${angle})`,
            "data-arrow-for": childId
          });
          edgeGroup.append(arrowhead);
          if (childId === movingNewNodeId) {
            movingEdge = edge;
            movingArrowhead = arrowhead;
          }
        }
      }
    }
    svg.append(edgeGroup);

    const nodeMotions = [];
    const rootPosition = positions.get(frame.root);
    const rootLabel = createSvgElement("text", {
      x: 0,
      y: 0,
      transform: `translate(${rootPosition.x} 12)`,
      class: "bst-root-label"
    }, "root");
    const previousRootPosition = previousLayout.nodes.get(frame.root);
    if (!motionPreference.matches && previousRootPosition && previousRootPosition.x !== rootPosition.x) {
      nodeMotions.push({
        element: rootLabel,
        from: { x: previousRootPosition.x, y: 12 },
        to: { x: rootPosition.x, y: 12 }
      });
    }
    svg.append(rootLabel);

    const nodeGroup = createSvgElement("g", { "aria-hidden": "true" });
    for (const id of renderIds) {
      const node = frame.nodes[id];
      const position = positions.get(id);
      const labels = [];
      if (frame.activeId === id) labels.push("当前");
      if (frame.newId === id) labels.push(id === pendingId ? "新节点 · 待接入" : "新节点");
      if (frame.operation === "find" && frame.foundId === id) labels.push("命中");
      if (frame.operation === "delete" && frame.foundId === id) labels.push("待删");
      if (frame.predecessorId === id) labels.push("前驱");
      if (frame.replacementId === id) labels.push("上提");
      if (frame.copiedId === id) labels.push("已复制");

      const classes = ["bst-node"];
      if (pathIds.has(id)) classes.push("is-path");
      if (frame.activeId === id) classes.push("is-current");
      if (frame.newId === id) classes.push("is-new");
      if (id === pendingId) classes.push("is-pending");
      if (frame.operation === "find" && frame.foundId === id) classes.push("is-found");
      if (frame.predecessorId === id) classes.push("is-predecessor");
      if (frame.replacementId === id || frame.copiedId === id) classes.push("is-replacement");

      const group = createSvgElement("g", {
        transform: `translate(${position.x} ${position.y})`,
        class: classes.join(" "),
        "data-node-id": id,
        "data-value": node.value
      });
      const previousPosition = previousLayout.nodes.get(id);
      if (!motionPreference.matches && previousPosition
        && (previousPosition.x !== position.x || previousPosition.y !== position.y)) {
        nodeMotions.push({ element: group, from: previousPosition, to: position });
      }
      if (id === pendingId) {
        group.dataset.pending = "true";
      }
      if (id === movingNewNodeId) {
        group.dataset.connectingNode = "true";
      }
      group.append(createSvgElement("title", {},
        `${id}，值 ${node.value}，父节点 ${node.parent || "null"}，左孩子 ${node.left || "null"}，右孩子 ${node.right || "null"}${labels.length ? `，${labels.join("、")}` : ""}`));
      group.append(createSvgElement("circle", { r: NODE_RADIUS, class: "bst-node-circle" }));
      group.append(createSvgElement("text", { y: 1, class: "bst-node-value" }, String(node.value)));
      group.append(createSvgElement("text", { y: 45, class: "bst-node-id" }, id));
      if (labels.length > 0) {
        group.append(createSvgElement("text", { y: -38, class: "bst-node-state" }, labels.join(" · ")));
      }
      nodeGroup.append(group);
    }
    svg.append(nodeGroup);
    if (nodeMotions.length > 0 || edgeMotions.length > 0 || movingEdge !== null) {
      animateLayout(nodeMotions, edgeMotions, movingEdge === null ? null : {
        edge: movingEdge,
        arrowhead: movingArrowhead
      }, nodeMotions.length > 0 || edgeMotions.length > 0 ? layoutDuration : 0);
    }
    renderSequence(frame, inorderIds);
  }

  function updateOperationButtons(frame, animationController) {
    const isActive = animationController.isActive;
    const isFull = getTreeInfo(frame).nodes.length >= MAX_NODES;
    const isEmpty = frame.root === null;
    valueInput.disabled = isActive;
    insertButton.disabled = isActive || isFull;
    deleteButton.disabled = isActive;
    findButton.disabled = isActive;
    traverseButton.disabled = isActive || isEmpty;
    clearButton.disabled = isActive || isEmpty;
  }

  function renderBst(frame, animationController) {
    const currentFrame = frame || displayedFrame;
    renderTree(currentFrame, animationController);
    rootValue.value = currentFrame.root === null ? "null" : formatNode(currentFrame, currentFrame.root);
    nodeCount.value = String(getTreeInfo(currentFrame).nodes.length);
    treeHeight.value = String(getTreeInfo(currentFrame).height);
    targetValue.value = currentFrame.target === null ? "—" : String(currentFrame.target);
    comparisonCount.value = String(currentFrame.comparisons);
    currentNode.value = formatNode(currentFrame, currentFrame.activeId);
    resultValue.value = currentFrame.result;
    stepDescription.textContent = currentFrame.description;
    updateOperationButtons(currentFrame, animationController);
  }

  function syncInput(frame) {
    if (frame.target !== null) {
      valueInput.value = String(frame.target);
    }
    valueInput.setCustomValidity("");
    valueInput.setAttribute("aria-invalid", "false");
  }

  const controller = new window.DSV.AnimationController({
    visualizationPanel: document.getElementById("visualization-panel"),
    canvasTarget: treeDemo,
    preferencePrefix: "bst",
    onRender: renderBst,
    onComplete(command) {
      displayedFrame = cloneFrame(command.frames[command.frames.length - 1]);
      syncInput(displayedFrame);
    },
    onRestore(before) {
      displayedFrame = cloneFrame(before);
      displayedFrame.description = "已恢复到此操作之前的树结构和状态。";
      syncInput(displayedFrame);
    },
    onStatus(message) {
      delete operationResult.dataset.tone;
      operationResult.textContent = message;
    }
  });

  function beginCommand(label, frames) {
    const finalFrame = frames[frames.length - 1];
    controller.beginCommand({
      label,
      result: finalFrame.result,
      frames,
      before: cloneFrame(displayedFrame)
    });
  }

  function showInputError(message) {
    valueInput.setCustomValidity(message);
    valueInput.setAttribute("aria-invalid", "true");
    valueInput.reportValidity();
    operationResult.dataset.tone = "error";
    operationResult.textContent = `输入无效：${message}`;
  }

  function readValue() {
    valueInput.setCustomValidity("");
    if (!valueInput.checkValidity()) {
      showInputError(`节点值必须是 ${MIN_VALUE} 到 ${MAX_VALUE} 之间的整数。`);
      return null;
    }
    const value = valueInput.valueAsNumber;
    if (!Number.isInteger(value) || value < MIN_VALUE || value > MAX_VALUE) {
      showInputError(`节点值必须是 ${MIN_VALUE} 到 ${MAX_VALUE} 之间的整数。`);
      return null;
    }
    valueInput.setAttribute("aria-invalid", "false");
    return value;
  }

  function startInsert() {
    const value = readValue();
    if (value === null) {
      return;
    }
    if (getTreeInfo(displayedFrame).nodes.length >= MAX_NODES) {
      operationResult.dataset.tone = "error";
      operationResult.textContent = `树已达到 ${MAX_NODES} 个节点的上限，请删除节点或清空后再插入。`;
      return;
    }
    beginCommand(`插入 ${value}`, buildInsertFrames(displayedFrame, value));
  }

  function startDelete() {
    const value = readValue();
    if (value !== null) {
      beginCommand(`删除 ${value}`, buildDeleteFrames(displayedFrame, value));
    }
  }

  function startFind() {
    const value = readValue();
    if (value !== null) {
      beginCommand(`查找 ${value}`, buildFindFrames(displayedFrame, value));
    }
  }

  form.addEventListener("submit", event => {
    event.preventDefault();
    if (!controller.isActive) {
      startInsert();
    }
  });

  deleteButton.addEventListener("click", () => {
    if (!controller.isActive) {
      startDelete();
    }
  });

  findButton.addEventListener("click", () => {
    if (!controller.isActive) {
      startFind();
    }
  });

  traverseButton.addEventListener("click", () => {
    if (!controller.isActive && displayedFrame.root !== null) {
      beginCommand("中序遍历", buildTraversalFrames(displayedFrame));
    }
  });

  clearButton.addEventListener("click", () => {
    if (!controller.isActive && displayedFrame.root !== null) {
      beginCommand("清空二叉搜索树", buildClearFrames(displayedFrame));
    }
  });

  form.addEventListener("invalid", event => {
    event.target.setAttribute("aria-invalid", "true");
    operationResult.dataset.tone = "error";
    operationResult.textContent = `输入无效：节点值必须是 ${MIN_VALUE} 到 ${MAX_VALUE} 之间的整数。`;
  }, true);

  valueInput.addEventListener("input", () => {
    valueInput.setCustomValidity("");
    valueInput.setAttribute("aria-invalid", "false");
    delete operationResult.dataset.tone;
  });
})();
