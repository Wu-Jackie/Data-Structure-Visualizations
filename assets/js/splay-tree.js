(() => {
  const MIN_VALUE = -9999;
  const MAX_VALUE = 9999;
  const MAX_NODES = 40;
  const NODE_RADIUS = 30;
  const X_GAP = 88;
  const Y_GAP = 100;
  const MIN_SVG_WIDTH = 640;
  const SVG_NAMESPACE = "http://www.w3.org/2000/svg";
  const SPLAY_LABELS = {
    Zig: "Zig · 单旋",
    "Zig-zig": "Zig-zig · 同向双旋",
    "Zig-zag": "Zig-zag · 异向双旋"
  };

  const treeDemo = document.querySelector(".visualization-demo");
  const form = document.getElementById("splay-form");
  const valueInput = document.getElementById("splay-value");
  const insertButton = document.getElementById("insert-button");
  const deleteButton = document.getElementById("delete-button");
  const findButton = document.getElementById("find-button");
  const traverseButton = document.getElementById("traverse-button");
  const clearButton = document.getElementById("clear-button");
  const operationResult = document.getElementById("operation-result");
  const svg = document.getElementById("splay-svg");
  const sequenceList = document.getElementById("splay-inorder");
  const sequenceEmpty = document.getElementById("splay-sequence-empty");
  const rootValue = document.getElementById("root-value");
  const nodeCount = document.getElementById("node-count");
  const treeHeight = document.getElementById("tree-height");
  const lastAccessed = document.getElementById("last-accessed");
  const splayType = document.getElementById("splay-type");
  const rotationCount = document.getElementById("rotation-count");
  const targetValue = document.getElementById("target-value");
  const comparisonCount = document.getElementById("comparison-count");
  const currentNode = document.getElementById("current-node");
  const resultValue = document.getElementById("result-value");
  const stepDescription = document.getElementById("step-description");
  const splayItems = [...document.querySelectorAll("li[data-splay-type]")];
  const motionPreference = window.matchMedia("(prefers-reduced-motion: reduce)");

  const treeConnection = new window.DSV.TreeConnection({
    svg,
    prefix: "splay",
    nodeSelector: ".splay-node",
    rootLabelSelector: ".splay-root-label"
  });
  let nextNodeId = 1;
  let displayedFrame = createEmptyFrame();
  let renderedFrameSignature = "";

  function createEmptyFrame(description = "等待执行插入、删除、查找或中序遍历。") {
    return {
      root: null,
      nodes: {},
      operation: null,
      target: null,
      activeId: null,
      newId: null,
      foundId: null,
      pathIds: [],
      traversal: [],
      comparisons: 0,
      result: "—",
      description,
      connectingId: null,
      rotationIds: [],
      splay: null,
      lastSplayType: null,
      splayStepCount: 0,
      rotationCount: 0,
      lastAccessedId: null
    };
  }

  function cloneFrame(frame) {
    return {
      ...frame,
      nodes: Object.fromEntries(Object.entries(frame.nodes).map(([id, node]) => [id, { ...node }])),
      pathIds: [...frame.pathIds],
      traversal: [...frame.traversal],
      rotationIds: [...frame.rotationIds],
      splay: frame.splay === null ? null : { ...frame.splay }
    };
  }

  function prepareOperation(base, operation, target) {
    const state = cloneFrame(base);
    Object.assign(state, {
      operation,
      target,
      activeId: null,
      newId: null,
      foundId: null,
      pathIds: [],
      traversal: [],
      comparisons: 0,
      result: "—",
      connectingId: null,
      rotationIds: [],
      splay: null,
      lastSplayType: null,
      splayStepCount: 0,
      rotationCount: 0,
      lastAccessedId: null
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

  function replaceParentLink(state, oldId, newId, parentId) {
    if (parentId === null) {
      state.root = newId;
    } else if (state.nodes[parentId].left === oldId) {
      state.nodes[parentId].left = newId;
    } else {
      state.nodes[parentId].right = newId;
    }
  }

  function rotate(state, pivotId, direction) {
    const pivot = state.nodes[pivotId];
    const promotedId = direction === "right" ? pivot.left : pivot.right;
    const promoted = state.nodes[promotedId];
    const parentId = pivot.parent;
    const transferId = direction === "right" ? promoted.right : promoted.left;

    replaceParentLink(state, pivotId, promotedId, parentId);
    promoted.parent = parentId;
    if (direction === "right") {
      promoted.right = pivotId;
      pivot.left = transferId;
    } else {
      promoted.left = pivotId;
      pivot.right = transferId;
    }
    pivot.parent = promotedId;
    if (transferId !== null) {
      state.nodes[transferId].parent = pivotId;
    }
    return { pivotId, promotedId, transferId, parentId, direction };
  }

  function describeRotation(result) {
    const transfer = result.transferId === null
      ? "中间子树为 null，无需搬移"
      : `中间子树 ${result.transferId} 已转接到 ${result.pivotId}，其父指针同步更新`;
    return `${result.direction === "right" ? "右" : "左"}旋完成：${result.promotedId} 上提，${result.pivotId} 成为其${result.direction === "right" ? "右" : "左"}孩子；${transfer}。`;
  }

  function recordRotation(state, type, result, step, steps) {
    state.rotationCount++;
    state.splay = {
      type,
      direction: result.direction,
      pivotId: result.pivotId,
      promotedId: result.promotedId,
      step,
      steps
    };
    state.rotationIds = [...new Set([result.pivotId, result.promotedId, result.transferId].filter(id => id !== null))];
    state.activeId = result.promotedId;
  }

  function splayNode(state, startId, capture) {
    state.lastAccessedId = startId;

    while (state.nodes[startId].parent !== null) {
      const parentId = state.nodes[startId].parent;
      const grandId = state.nodes[parentId].parent;

      if (grandId === null) {
        const direction = state.nodes[parentId].left === startId ? "right" : "left";
        state.splayStepCount++;
        state.lastSplayType = "Zig";
        const result = rotate(state, parentId, direction);
        recordRotation(state, "Zig", result, 1, 1);
        capture(`Zig 第 1 / 1 步：父节点 ${parentId} 是根，对其执行${direction === "right" ? "右" : "左"}单旋，将访问节点 ${startId} 上提为根。${describeRotation(result)}`);
        continue;
      }

      const parentSide = state.nodes[grandId].left === parentId ? "left" : "right";
      const nodeSide = state.nodes[parentId].left === startId ? "left" : "right";
      const type = parentSide === nodeSide ? "Zig-zig" : "Zig-zag";
      state.splayStepCount++;
      state.lastSplayType = type;

      if (type === "Zig-zig") {
        const direction = parentSide === "left" ? "right" : "left";
        const shape = parentSide === "left" ? "左左" : "右右";
        const firstResult = rotate(state, grandId, direction);
        recordRotation(state, type, firstResult, 1, 2);
        capture(`Zig-zig（${shape}）第 1 / 2 步：同向双旋必须先旋转祖父，再旋转父节点。本步先对祖父 ${grandId} 执行${direction === "right" ? "右" : "左"}旋，下一步再对父节点 ${parentId} 执行同方向旋转。${describeRotation(firstResult)}`);

        const secondResult = rotate(state, parentId, direction);
        recordRotation(state, type, secondResult, 2, 2);
        capture(`Zig-zig（${shape}）第 2 / 2 步：再对父节点 ${parentId} 执行${direction === "right" ? "右" : "左"}旋，访问节点 ${startId} 随父节点继续上提。${describeRotation(secondResult)}`);
      } else {
        const firstDirection = nodeSide === "right" ? "left" : "right";
        const secondDirection = parentSide === "left" ? "right" : "left";
        const shape = parentSide === "left" ? "左右" : "右左";
        const firstResult = rotate(state, parentId, firstDirection);
        recordRotation(state, type, firstResult, 1, 2);
        capture(`Zig-zag（${shape}）第 1 / 2 步：异向双旋必须先旋转父节点，再旋转祖父。本步先对父节点 ${parentId} 执行${firstDirection === "right" ? "右" : "左"}旋，下一步再对祖父 ${grandId} 执行反向旋转。${describeRotation(firstResult)}`);

        const secondResult = rotate(state, grandId, secondDirection);
        recordRotation(state, type, secondResult, 2, 2);
        capture(`Zig-zag（${shape}）第 2 / 2 步：再对祖父 ${grandId} 执行${secondDirection === "right" ? "右" : "左"}旋，访问节点 ${startId} 上提到原子树的根部。${describeRotation(secondResult)}`);
      }
    }

    state.activeId = startId;
  }

  function createCapture(state, frames) {
    return description => {
      state.description = description;
      frames.push(cloneFrame(state));
      state.connectingId = null;
      state.rotationIds = [];
      state.splay = null;
    };
  }

  function locateTarget(state, target, capture, operation) {
    let currentId = state.root;
    let lastId = null;
    let missingSide = "";

    while (currentId !== null) {
      const node = state.nodes[currentId];
      state.activeId = currentId;
      state.lastAccessedId = currentId;
      addPathId(state, currentId);
      state.comparisons++;
      lastId = currentId;

      if (target === node.value) {
        state.foundId = currentId;
        capture(operation === "delete"
          ? `${target} = ${node.value}，找到待删除节点 ${currentId}，共比较 ${state.comparisons} 次；先将它伸展到根。`
          : `${target} = ${node.value}，在 ${currentId} 找到目标，共比较 ${state.comparisons} 次；随后将它伸展到根。`);
        return { id: currentId, lastId };
      }

      if (target < node.value) {
        missingSide = "左";
        capture(`${target} < ${node.value}，从 ${currentId} 转向左子树。`);
        currentId = node.left;
      } else {
        missingSide = "右";
        capture(`${target} > ${node.value}，从 ${currentId} 转向右子树。`);
        currentId = node.right;
      }
    }

    state.activeId = lastId;
    state.lastAccessedId = lastId;
    state.foundId = null;
    capture(`${lastId} 的${missingSide}孩子为 null，目标不存在，共比较 ${state.comparisons} 次；最后访问节点是 ${lastId}。`);
    return { id: null, lastId };
  }

  function finishOperation(state, capture, result, description) {
    state.result = result;
    state.activeId = null;
    state.pathIds = [];
    state.foundId = null;
    state.connectingId = null;
    state.rotationIds = [];
    state.splay = null;
    capture(description);
  }

  function buildInsertFrames(base, target) {
    const frames = [];
    const state = prepareOperation(base, "insert", target);
    const id = `N${nextNodeId++}`;
    const capture = createCapture(state, frames);
    state.newId = id;

    capture(`准备插入 ${target}：按二叉搜索树规则寻找空链接，接入后从新节点开始自底向上伸展到根。`);
    state.nodes[id] = { id, value: target, left: null, right: null, parent: null };

    if (state.root === null) {
      state.root = id;
      state.activeId = id;
      state.lastAccessedId = id;
      capture(`树为空，创建 ${id}（值 ${target}）并接入 root；它已经是根节点，无需旋转。`);
      finishOperation(state, capture,
        `已插入 ${target}（节点 ${id}），新节点成为根节点`,
        `插入完成。${id} 已位于根；本次共 0 组伸展、0 次旋转。`);
      return frames;
    }

    state.activeId = id;
    capture(`已创建新节点 ${id}（值 ${target}），它尚未接入树中。`);

    let currentId = state.root;
    let parentId = null;
    let insertLeft = false;

    while (currentId !== null) {
      const node = state.nodes[currentId];
      state.activeId = currentId;
      state.lastAccessedId = currentId;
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
    state.lastAccessedId = id;
    state.connectingId = id;
    capture(`${parentId} 的${insertLeft ? "左" : "右"}孩子为 null，将 ${id} 接入该链接并更新其父指针；接下来从 ${id} 开始伸展。`);

    splayNode(state, id, capture);
    finishOperation(state, capture,
      `已插入 ${target}（节点 ${id}），完成 ${state.splayStepCount} 组伸展、${state.rotationCount} 次旋转`,
      `插入完成。新节点 ${id} 已伸展为根；本次共 ${state.splayStepCount} 组伸展、${state.rotationCount} 次旋转。`);
    return frames;
  }

  function buildFindFrames(base, target) {
    const frames = [];
    const state = prepareOperation(base, "find", target);
    const capture = createCapture(state, frames);

    capture(`准备查找 ${target}：命中后伸展目标节点，未命中则伸展搜索路径上的最后访问节点。`);
    if (state.root === null) {
      finishOperation(state, capture,
        `未找到 ${target}，当前为空树`,
        "root 为 null，空树中没有可访问节点，因此不执行任何旋转。");
      return frames;
    }

    const location = locateTarget(state, target, capture, "find");
    if (location.id !== null) {
      splayNode(state, location.id, capture);
      finishOperation(state, capture,
        `找到 ${target}，节点 ${location.id} 已伸展为根`,
        `查找完成。命中节点 ${location.id} 已位于根；本次共 ${state.splayStepCount} 组伸展、${state.rotationCount} 次旋转。`);
    } else {
      splayNode(state, location.lastId, capture);
      finishOperation(state, capture,
        `未找到 ${target}，最后访问节点 ${location.lastId} 已伸展为根`,
        `查找完成。目标不存在，仅将最后访问节点 ${location.lastId} 伸展为根；本次共 ${state.splayStepCount} 组伸展、${state.rotationCount} 次旋转。`);
    }
    return frames;
  }

  function buildDeleteFrames(base, target) {
    const frames = [];
    const state = prepareOperation(base, "delete", target);
    const capture = createCapture(state, frames);

    capture(`准备删除 ${target}：先按查找规则定位并伸展；只有命中后才分离左右子树并合并。`);
    if (state.root === null) {
      finishOperation(state, capture,
        `未找到 ${target}，空树无需删除`,
        "root 为 null，没有可删除或可伸展的节点，树保持为空。");
      return frames;
    }

    const location = locateTarget(state, target, capture, "delete");
    if (location.id === null) {
      splayNode(state, location.lastId, capture);
      finishOperation(state, capture,
        `未找到 ${target}，仅伸展最后访问节点 ${location.lastId}`,
        `删除结束。目标不存在，只将 ${location.lastId} 伸展到根，没有移除节点，也不再改变树结构。`);
      return frames;
    }

    const targetId = location.id;
    splayNode(state, targetId, capture);
    const targetNode = state.nodes[targetId];
    const leftId = targetNode.left;
    const rightId = targetNode.right;

    targetNode.left = null;
    targetNode.right = null;
    targetNode.parent = null;
    state.root = leftId === null ? rightId : leftId;
    if (leftId !== null) {
      state.nodes[leftId].parent = null;
    }
    if (rightId !== null) {
      state.nodes[rightId].parent = null;
    }
    delete state.nodes[targetId];
    state.foundId = null;
    state.pathIds = [];
    state.activeId = state.root;
    state.lastAccessedId = state.root;

    if (leftId === null && rightId === null) {
      capture(`唯一节点 ${targetId} 没有左右孩子，已直接移除并将 root 设为 null，得到空树。`);
      finishOperation(state, capture,
        `已删除 ${target}（节点 ${targetId}），树现在为空`,
        "删除完成。唯一节点已移除，root 为 null，没有解引用空链接。");
      return frames;
    }

    if (leftId === null) {
      capture(`根节点 ${targetId} 没有左子树，已分离并移除；原右子树 ${rightId} 成为新树，其 parent 已设为 null。`);
      finishOperation(state, capture,
        `已删除 ${target}（节点 ${targetId}），右子树 ${rightId} 成为新树`,
        `删除完成。${rightId} 现在是根节点，整棵树由删除目标的原右子树构成。`);
      return frames;
    }

    if (rightId === null) {
      capture(`根节点 ${targetId} 没有右子树，已分离并移除；原左子树 ${leftId} 成为新树，其 parent 已设为 null。`);
      finishOperation(state, capture,
        `已删除 ${target}（节点 ${targetId}），左子树 ${leftId} 成为新树`,
        `删除完成。${leftId} 现在是根节点，整棵树由删除目标的原左子树构成。`);
      return frames;
    }

    capture(`已移除根节点 ${targetId} 并分离左右子树：左子树 ${leftId} 暂作为当前树，原右子树 ${rightId} 独立保留，等待合并。`);

    let maximumId = leftId;
    state.activeId = maximumId;
    state.lastAccessedId = maximumId;
    addPathId(state, maximumId);
    capture(`进入左子树 ${leftId}，沿右链接寻找左子树最大值；该节点将只在左子树内部伸展。`);

    while (state.nodes[maximumId].right !== null) {
      maximumId = state.nodes[maximumId].right;
      state.activeId = maximumId;
      state.lastAccessedId = maximumId;
      addPathId(state, maximumId);
      capture(`右孩子仍存在，继续前进到 ${maximumId}（值 ${state.nodes[maximumId].value}）。`);
    }

    capture(`${maximumId} 的右孩子为 null，因此它是左子树最大值 ${state.nodes[maximumId].value}；现在将它伸展为左子树的根。`);
    splayNode(state, maximumId, capture);

    state.nodes[maximumId].right = rightId;
    state.nodes[rightId].parent = maximumId;
    state.root = maximumId;
    state.nodes[maximumId].parent = null;
    state.activeId = maximumId;
    capture(`左右合并：左子树最大值 ${maximumId} 已成为根，将原右子树 ${rightId} 接回其右链接，并把 ${rightId}.parent 更新为 ${maximumId}。`);

    finishOperation(state, capture,
      `已删除 ${target}（节点 ${targetId}），左右子树已由 ${maximumId} 合并`,
      `删除完成。左子树最大值 ${maximumId} 是新根；本次共 ${state.splayStepCount} 组伸展、${state.rotationCount} 次旋转。`);
    return frames;
  }

  function buildTraversalFrames(base) {
    const frames = [];
    const state = prepareOperation(base, "traverse", null);
    const count = getTreeInfo(base).nodes.length;
    const capture = createCapture(state, frames);

    capture("中序遍历遵循“左子树 → 当前节点 → 右子树”，只输出序列，不执行伸展或旋转。");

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
    finishOperation(state, capture,
      `中序遍历完成，共 ${count} 个节点`,
      "中序遍历完成。输出序列按非递减顺序排列，树结构未改变，伸展次数与旋转次数均为 0。");
    return frames;
  }

  function buildClearFrames(base) {
    const frames = [];
    const state = prepareOperation(base, "clear", null);
    const count = getTreeInfo(base).nodes.length;
    const capture = createCapture(state, frames);

    capture(`准备清空 ${count} 个节点；此操作不执行伸展，可以通过“撤销操作”恢复。`);
    state.root = null;
    state.nodes = {};
    finishOperation(state, capture,
      `已清空 ${count} 个节点`,
      "root 已设为 null，所有节点链接和临时伸展状态已清除；点击“撤销操作”可恢复清空前的树。");
    return frames;
  }

  function renderSequence(frame, inorderIds) {
    const outputIds = new Set(frame.traversal);
    sequenceEmpty.hidden = inorderIds.length > 0;
    sequenceList.hidden = inorderIds.length === 0;

    const items = inorderIds.map((id, index) => {
      const node = frame.nodes[id];
      const item = document.createElement("li");
      item.className = "splay-inorder-item";
      item.dataset.nodeId = id;
      item.classList.toggle("is-output", outputIds.has(id));
      item.classList.toggle("is-current", frame.activeId === id);
      item.append(document.createTextNode(String(node.value)));
      const idLabel = document.createElement("span");
      idLabel.textContent = id;
      item.append(idLabel);
      const states = [outputIds.has(id) ? "已输出" : "未输出"];
      if (frame.activeId === id) {
        states.push("当前节点");
      }
      item.setAttribute("aria-label", `第 ${index + 1} 个，值 ${node.value}，节点 ${id}，${states.join("，")}`);
      return item;
    });
    sequenceList.replaceChildren(...items);
  }

  function renderTree(frame, animationController) {
    const frameSignature = JSON.stringify(frame);
    if (frameSignature === renderedFrameSignature) {
      return;
    }
    const previousLayout = treeConnection.captureLayout();
    renderedFrameSignature = frameSignature;
    treeConnection.cancelAnimation();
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

    const movingNewNodeId = frame.connectingId !== null
      && previousLayout.nodes.has(frame.connectingId)
      && !motionPreference.matches
      ? frame.connectingId
      : null;
    const layoutDuration = Math.max(240, 800 / animationController.speed);
    const svgHeight = Math.max(240, maximumY + 100);
    svg.setAttribute("viewBox", `0 0 ${width} ${svgHeight}`);
    svg.setAttribute("width", String(width));
    svg.setAttribute("height", String(svgHeight));

    const title = createSvgElement("title", { id: "splay-svg-title" },
      count === 0 ? "空伸展树" : `伸展树，${count} 个节点，高度 ${height}`);
    const nodeDescription = renderIds.map(id => {
      const node = frame.nodes[id];
      const depth = id === pendingId ? 0 : depths.get(id);
      const left = node.left === null ? "null" : `${node.left}（值 ${frame.nodes[node.left].value}）`;
      const right = node.right === null ? "null" : `${node.right}（值 ${frame.nodes[node.right].value}）`;
      const parent = node.parent === null ? "null" : `${node.parent}（值 ${frame.nodes[node.parent].value}）`;
      return `${id} 的值 ${node.value}，深度 ${depth}，父节点 ${parent}，左孩子 ${left}，右孩子 ${right}`;
    }).join("；");
    const pendingDescription = pendingId === null ? "" : `待接入新节点 ${pendingId} 尚未连接，深度暂记为 0。`;
    const description = createSvgElement("desc", { id: "splay-svg-desc" }, count === 0
      ? `当前没有节点。插入一个整数后，新节点会成为根节点。当前步骤：${frame.description}`
      : `根节点为 ${frame.root}。${nodeDescription}。${pendingDescription}箭头方向为父节点到子节点。当前步骤：${frame.description}`);
    svg.replaceChildren(title, description);
    svg.append(treeConnection.createMarkers());

    if (count === 0) {
      svg.append(createSvgElement("text", {
        x: width / 2,
        y: 104,
        class: "splay-empty-label"
      }, "空树：插入一个整数以创建根节点"));
      renderSequence(frame, inorderIds);
      return 0;
    }

    const pathIds = new Set(frame.pathIds);
    const rotationIds = new Set(frame.rotationIds);
    const edgeGroup = createSvgElement("g", { "aria-hidden": "true" });
    const connections = [];
    const edgeMotions = [];
    for (const id of inorderIds) {
      const node = frame.nodes[id];
      for (const childId of [node.left, node.right]) {
        if (childId === null) {
          continue;
        }
        const parentPosition = positions.get(id);
        const childPosition = positions.get(childId);
        const previousEdge = previousLayout.edges.get(`${id}->${childId}`);
        const isConnecting = frame.operation === "insert" && childId === frame.newId;
        const isPath = pathIds.has(id) && pathIds.has(childId);
        const { edge, arrowhead, motion } = treeConnection.createEdge({
          parentId: id,
          childId,
          parentPosition,
          childPosition,
          nodeRadius: NODE_RADIUS,
          isConnecting,
          animateConnection: previousEdge === undefined,
          isPath,
          previousEdge,
          reduceMotion: motionPreference.matches
        });
        if (motion !== null) {
          edgeMotions.push(motion);
        }
        edgeGroup.append(edge);
        if (arrowhead !== null) {
          edgeGroup.append(arrowhead);
          connections.push({ edge, arrowhead });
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
      class: "splay-root-label"
    }, "root");
    const previousRootPosition = previousLayout.rootPosition;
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
      const depth = id === pendingId ? 0 : depths.get(id);
      const labels = [];
      if (frame.activeId === id) labels.push("当前");
      if (frame.newId === id) labels.push(id === pendingId ? "新节点 · 待接入" : "新节点");
      if (frame.operation === "find" && frame.foundId === id) labels.push("命中");
      if (frame.operation === "delete" && frame.foundId === id) labels.push("待删");
      if (frame.splay?.pivotId === id) labels.push("旋转支点");
      if (frame.splay?.promotedId === id) labels.push("旋转上提");
      if (frame.lastAccessedId === id) labels.push("最后访问");

      const classes = ["splay-node"];
      if (pathIds.has(id)) classes.push("is-path");
      if (frame.activeId === id) classes.push("is-current");
      if (frame.newId === id) classes.push("is-new");
      if (id === pendingId) classes.push("is-pending");
      if (frame.foundId === id) classes.push("is-found");
      if (rotationIds.has(id)) classes.push("is-splay");
      if (frame.lastAccessedId === id) classes.push("is-accessed");

      const group = createSvgElement("g", {
        transform: `translate(${position.x} ${position.y})`,
        class: classes.join(" "),
        "data-node-id": id,
        "data-value": node.value,
        "data-left": node.left || "",
        "data-right": node.right || "",
        "data-parent": node.parent || "",
        "data-depth": depth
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
        `${id}，值 ${node.value}，深度 ${depth}，父节点 ${node.parent || "null"}，左孩子 ${node.left || "null"}，右孩子 ${node.right || "null"}${labels.length ? `，${labels.join("、")}` : ""}`));
      group.append(createSvgElement("circle", { r: NODE_RADIUS, class: "splay-node-circle" }));
      group.append(createSvgElement("text", { y: -8, class: "splay-node-value" }, String(node.value)));
      group.append(createSvgElement("text", { y: 15, class: "splay-node-meta" }, `d${depth}`));
      group.append(createSvgElement("text", { y: 47, class: "splay-node-id" }, id));
      if (labels.length > 0) {
        group.append(createSvgElement("text", { y: -40, class: "splay-node-state" }, labels.join(" · ")));
      }
      nodeGroup.append(group);
    }
    svg.append(nodeGroup);

    let animationDuration = 0;
    if (nodeMotions.length > 0 || edgeMotions.length > 0 || connections.length > 0) {
      animationDuration = treeConnection.animateLayout({
        nodeMotions,
        edgeMotions,
        connections,
        duration: nodeMotions.length > 0 || edgeMotions.length > 0 ? layoutDuration : 0
      });
    }
    renderSequence(frame, inorderIds);
    return animationDuration;
  }

  function formatSplayType(frame) {
    if (frame.splay !== null) {
      return `${SPLAY_LABELS[frame.splay.type]} · 第 ${frame.splay.step} / ${frame.splay.steps} 步`;
    }
    return frame.lastSplayType === null ? "—" : SPLAY_LABELS[frame.lastSplayType];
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

  function renderSplay(frame, animationController) {
    const currentFrame = frame || displayedFrame;
    const animationDuration = renderTree(currentFrame, animationController);
    rootValue.value = currentFrame.root === null ? "null" : formatNode(currentFrame, currentFrame.root);
    nodeCount.value = String(getTreeInfo(currentFrame).nodes.length);
    treeHeight.value = String(getTreeInfo(currentFrame).height);
    lastAccessed.value = formatNode(currentFrame, currentFrame.lastAccessedId);
    splayType.value = formatSplayType(currentFrame);
    rotationCount.value = String(currentFrame.rotationCount);
    targetValue.value = currentFrame.target === null ? "—" : String(currentFrame.target);
    comparisonCount.value = String(currentFrame.comparisons);
    currentNode.value = formatNode(currentFrame, currentFrame.activeId);
    resultValue.value = currentFrame.result;
    stepDescription.textContent = currentFrame.description;
    const activeType = currentFrame.splay === null ? null : currentFrame.splay.type;
    splayItems.forEach(item => item.classList.toggle("is-active", item.dataset.splayType === activeType));
    updateOperationButtons(currentFrame, animationController);
    return animationDuration;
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
    preferencePrefix: "splay",
    onRender: renderSplay,
    onComplete(command) {
      displayedFrame = cloneFrame(command.frames[command.frames.length - 1]);
      syncInput(displayedFrame);
    },
    onRestore(before) {
      displayedFrame = cloneFrame(before);
      displayedFrame.description = "已恢复到此操作之前的树结构、节点链接和伸展状态。";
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
      beginCommand("清空伸展树", buildClearFrames(displayedFrame));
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
