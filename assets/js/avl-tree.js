(() => {
  const MIN_VALUE = -9999;
  const MAX_VALUE = 9999;
  const MAX_NODES = 40;
  const NODE_RADIUS = 30;
  const X_GAP = 88;
  const Y_GAP = 100;
  const MIN_SVG_WIDTH = 640;
  const SVG_NAMESPACE = "http://www.w3.org/2000/svg";
  const ROTATION_LABELS = {
    LL: "LL · 右单旋",
    RR: "RR · 左单旋",
    LR: "LR · 先左旋，再右旋",
    RL: "RL · 先右旋，再左旋"
  };

  const treeDemo = document.querySelector(".visualization-demo");
  const form = document.getElementById("avl-form");
  const valueInput = document.getElementById("avl-value");
  const insertButton = document.getElementById("insert-button");
  const deleteButton = document.getElementById("delete-button");
  const findButton = document.getElementById("find-button");
  const traverseButton = document.getElementById("traverse-button");
  const clearButton = document.getElementById("clear-button");
  const operationResult = document.getElementById("operation-result");
  const svg = document.getElementById("avl-svg");
  const sequenceList = document.getElementById("avl-inorder");
  const sequenceEmpty = document.getElementById("avl-sequence-empty");
  const rootValue = document.getElementById("root-value");
  const nodeCount = document.getElementById("node-count");
  const treeHeight = document.getElementById("tree-height");
  const balanceFactorValue = document.getElementById("balance-factor");
  const rotationType = document.getElementById("rotation-type");
  const rotationCount = document.getElementById("rotation-count");
  const targetValue = document.getElementById("target-value");
  const comparisonCount = document.getElementById("comparison-count");
  const currentNode = document.getElementById("current-node");
  const resultValue = document.getElementById("result-value");
  const stepDescription = document.getElementById("step-description");
  const rotationItems = [...document.querySelectorAll("[data-rotation-type]")];
  const motionPreference = window.matchMedia("(prefers-reduced-motion: reduce)");

  const treeConnection = new window.DSV.TreeConnection({
    svg,
    prefix: "avl",
    nodeSelector: ".avl-node",
    rootLabelSelector: ".avl-root-label"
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
      pathIds: [],
      newId: null,
      connectingId: null,
      foundId: null,
      predecessorId: null,
      replacementId: null,
      copiedId: null,
      removedId: null,
      unbalancedId: null,
      rotation: null,
      rotationIds: [],
      lastRotation: null,
      rotationCount: 0,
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
      rotation: frame.rotation === null ? null : { ...frame.rotation },
      rotationIds: [...frame.rotationIds],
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
      connectingId: null,
      foundId: null,
      predecessorId: null,
      replacementId: null,
      copiedId: null,
      removedId: null,
      unbalancedId: null,
      rotation: null,
      rotationIds: [],
      lastRotation: null,
      rotationCount: 0,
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

  function getHeight(state, id) {
    return id === null ? 0 : state.nodes[id].height;
  }

  function getBalanceFactor(state, id) {
    if (id === null || !state.nodes[id]) {
      return null;
    }
    const node = state.nodes[id];
    return getHeight(state, node.left) - getHeight(state, node.right);
  }

  function formatBalanceFactor(value) {
    return value === null ? "—" : value > 0 ? `+${value}` : String(value);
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

  function refreshAllHeights(state) {
    function visit(id) {
      if (id === null) {
        return 0;
      }
      const node = state.nodes[id];
      const height = Math.max(visit(node.left), visit(node.right)) + 1;
      node.height = height;
      return height;
    }
    visit(state.root);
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
    refreshAllHeights(state);
    return { pivotId, promotedId, transferId, parentId };
  }

  function getRotationType(state, id) {
    const factor = getBalanceFactor(state, id);
    if (factor > 1) {
      return getBalanceFactor(state, state.nodes[id].left) < 0 ? "LR" : "LL";
    }
    if (factor < -1) {
      return getBalanceFactor(state, state.nodes[id].right) > 0 ? "RL" : "RR";
    }
    return null;
  }

  function describeRotation(result, direction) {
    const transfer = result.transferId === null
      ? "中间子树为 null，无需搬移"
      : `中间子树 ${result.transferId} 已转接到 ${result.pivotId}`;
    return direction === "right"
      ? `右旋完成：${result.promotedId} 上提，${result.pivotId} 成为其右孩子；${transfer}。`
      : `左旋完成：${result.promotedId} 上提，${result.pivotId} 成为其左孩子；${transfer}。`;
  }

  function rebalancePath(state, startId, capture) {
    const path = [];
    let id = startId;
    while (id !== null) {
      path.push(id);
      id = state.nodes[id].parent;
    }

    for (const currentId of path) {
      state.rotation = null;
      state.rotationIds = [];
      state.unbalancedId = null;
      state.activeId = currentId;
      const node = state.nodes[currentId];
      const oldHeight = node.height;
      node.height = Math.max(getHeight(state, node.left), getHeight(state, node.right)) + 1;
      const factor = getBalanceFactor(state, currentId);
      const type = getRotationType(state, currentId);
      const heightDescription = oldHeight === node.height
        ? `高度保持 ${node.height}`
        : `高度由 ${oldHeight} 更新为 ${node.height}`;

      if (type === null) {
        capture(`回溯到 ${currentId}：${heightDescription}，BF = ${formatBalanceFactor(factor)}，绝对值不超过 1，无需旋转。`);
        continue;
      }

      const heavyId = factor > 1 ? node.left : node.right;
      const heavyFactor = getBalanceFactor(state, heavyId);
      const innerId = type === "LR" || type === "RL"
        ? type === "LR" ? state.nodes[heavyId].right : state.nodes[heavyId].left
        : null;
      state.unbalancedId = currentId;
      state.lastRotation = type;
      state.rotation = { type, unbalancedId: currentId, step: 0, steps: innerId === null ? 1 : 2 };
      state.rotationIds = innerId === null ? [currentId, heavyId] : [currentId, heavyId, innerId];
      capture(`${currentId} ${heightDescription}，BF = ${formatBalanceFactor(factor)}，失去平衡；${factor > 1 ? "左" : "右"}孩子 ${heavyId} 的 BF = ${formatBalanceFactor(heavyFactor)}，判定为 ${type}，采用${ROTATION_LABELS[type]}。`);

      if (innerId === null) {
        const direction = type === "LL" ? "right" : "left";
        const result = rotate(state, currentId, direction);
        state.rotationCount++;
        state.rotation = { type, ...result, unbalancedId: currentId, step: 1, steps: 1 };
        state.rotationIds = [result.pivotId, result.promotedId];
        state.activeId = result.promotedId;
        capture(`${type}：对 ${currentId} 执行${direction === "right" ? "右" : "左"}单旋。${describeRotation(result, direction)}`);
        continue;
      }

      const firstDirection = type === "LR" ? "left" : "right";
      const firstResult = rotate(state, heavyId, firstDirection);
      state.rotationCount++;
      state.rotation = { type, ...firstResult, unbalancedId: currentId, step: 1, steps: 2 };
      state.rotationIds = [firstResult.pivotId, firstResult.promotedId, currentId];
      state.activeId = firstResult.promotedId;
      capture(`${type} 第 1 / 2 步：先对 ${heavyId} ${firstDirection === "left" ? "左" : "右"}旋。${describeRotation(firstResult, firstDirection)}`);

      const secondDirection = firstDirection === "left" ? "right" : "left";
      const secondResult = rotate(state, currentId, secondDirection);
      state.rotationCount++;
      state.rotation = { type, ...secondResult, unbalancedId: currentId, step: 2, steps: 2 };
      state.rotationIds = [secondResult.pivotId, secondResult.promotedId];
      state.activeId = secondResult.promotedId;
      capture(`${type} 第 2 / 2 步：再对 ${currentId} ${secondDirection === "left" ? "左" : "右"}旋。${describeRotation(secondResult, secondDirection)}`);
    }

    state.activeId = state.root;
    state.unbalancedId = null;
    state.rotation = null;
    state.rotationIds = [];
  }

  function finishMutation(state, capture, summary) {
    state.result = `${summary}；${state.rotationCount === 0
      ? "无需旋转，整棵树保持 AVL 平衡"
      : `完成 ${state.rotationCount} 次单旋，所有节点满足 |BF| ≤ 1`}`;
    capture(`回溯结束。${state.result}。`);
  }

  function buildInsertFrames(base, target) {
    const frames = [];
    const state = prepareOperation(base, "insert", target);
    const id = `N${nextNodeId++}`;
    state.newId = id;

    function capture(description) {
      state.description = description;
      frames.push(cloneFrame(state));
      state.connectingId = null;
    }

    capture(`准备插入 ${target}：先按二叉搜索树规则寻找空链接，再回溯检查平衡因子。`);

    if (state.root === null) {
      state.nodes[id] = { id, value: target, left: null, right: null, parent: null, height: 1 };
      state.root = id;
      state.activeId = id;
      state.result = `已插入 ${target}，新节点 ${id} 成为根节点，高度为 1，BF 为 0`;
      capture(`树为空，创建 ${id}（值 ${target}）作为根节点。h = 1，BF = 0，无需旋转。`);
      return frames;
    }

    state.nodes[id] = { id, value: target, left: null, right: null, parent: null, height: 1 };
    capture(`已创建新节点 ${id}（值 ${target}），初始 h = 1、BF = 0，等待接入树中。`);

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
    state.connectingId = id;
    capture(`${parentId} 的${insertLeft ? "左" : "右"}孩子为 null，将 ${id} 接入该链接，随后从 ${parentId} 开始回溯。`);

    rebalancePath(state, parentId, capture);
    finishMutation(state, capture, `已插入 ${target}（节点 ${id}）`);
    return frames;
  }

  function buildFindFrames(base, target) {
    const frames = [];
    const state = prepareOperation(base, "find", target);

    function capture(description) {
      state.description = description;
      frames.push(cloneFrame(state));
    }

    capture(`准备查找 ${target}：AVL 旋转不改变二叉搜索树的大小关系，仍沿比较路径查找。`);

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

    capture(`准备删除 ${target}：先沿搜索路径定位节点，完成链接调整后再逐级恢复平衡。`);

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
    let rebalanceStartId = parentId;
    let summary = `已删除 ${target}`;

    if (leftId === null && rightId === null) {
      capture(`${targetId} 是叶节点，可以直接移除，随后检查其父节点的平衡因子。`);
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
      summary = `已删除叶节点 ${targetId}（值 ${target}）`;
      capture(parentId === null
        ? `${targetId} 是没有孩子的根节点，已移除该节点并将 root 设为 null。`
        : `已断开 ${parentId} 指向 ${targetId} 的链接并移除叶节点，开始向上回溯。`);
    } else if (leftId === null || rightId === null) {
      const childId = leftId === null ? rightId : leftId;
      const side = leftId === null ? "右" : "左";
      state.replacementId = childId;
      capture(`${targetId} 只有${side}孩子 ${childId}，将用这个孩子替代待删除节点。`);

      replaceParentLink(state, targetId, childId, parentId);
      state.nodes[childId].parent = parentId;
      delete state.nodes[targetId];
      state.removedId = targetId;
      state.foundId = null;
      state.activeId = childId;
      rebalanceStartId = childId;
      summary = `已删除 ${target}，子节点 ${childId} 完成上提`;
      capture(parentId === null
        ? `${childId} 已上提为新根节点，其 parent 设为 null；原根节点 ${targetId} 已移除。`
        : `已将 ${parentId} 重新连接到 ${childId}，并更新 ${childId}.parent；${targetId} 已移除。`);
    } else {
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

      replaceParentLink(state, predecessorId, predecessorLeftId, predecessorParentId);
      if (predecessorLeftId !== null) {
        state.nodes[predecessorLeftId].parent = predecessorParentId;
      }
      delete state.nodes[predecessorId];
      state.removedId = predecessorId;
      state.predecessorId = null;
      state.activeId = predecessorParentId;
      rebalanceStartId = predecessorParentId;
      summary = `已删除 ${target}，使用前驱 ${predecessorValue} 替换`;
      capture(predecessorLeftId === null
        ? `前驱 ${predecessorId} 没有左孩子，已将其父链接设为 null 并移除该节点；开始向上回溯。`
        : `已移除前驱 ${predecessorId}，其左孩子 ${predecessorLeftId} 上提并连接到 ${predecessorParentId}；开始向上回溯。`);
    }

    rebalancePath(state, rebalanceStartId, capture);
    finishMutation(state, capture, summary);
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

    capture("中序遍历遵循“左子树 → 当前节点 → 右子树”，AVL 旋转后仍按非递减顺序输出。");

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
    capture("中序遍历完成。AVL 树仍满足二叉搜索树性质，输出序列按非递减顺序排列。");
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
    state.description = "root 已设为 null，所有节点链接、高度和旋转状态已清除；点击“撤销操作”可恢复清空前的树。";
    frames.push(cloneFrame(state));
    return frames;
  }

  function renderSequence(frame, inorderIds) {
    const outputIds = new Set(frame.traversal);
    sequenceEmpty.hidden = inorderIds.length > 0;
    sequenceList.hidden = inorderIds.length === 0;

    const items = inorderIds.map((id, index) => {
      const item = document.createElement("li");
      item.className = "avl-inorder-item";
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

    const title = createSvgElement("title", { id: "avl-svg-title" },
      count === 0 ? "空 AVL 树" : `AVL 树，${count} 个节点，高度 ${height}`);
    const nodeDescription = inorderIds.map(id => {
      const node = frame.nodes[id];
      const left = node.left === null ? "null" : `${node.left}（值 ${frame.nodes[node.left].value}）`;
      const right = node.right === null ? "null" : `${node.right}（值 ${frame.nodes[node.right].value}）`;
      return `${id} 的值 ${node.value}，高度 ${node.height}，平衡因子 ${getBalanceFactor(frame, id)}，左孩子 ${left}，右孩子 ${right}`;
    }).join("；");
    const pendingDescription = pendingId === null ? "" : `待接入新节点 ${pendingId}，值 ${frame.nodes[pendingId].value}。`;
    const description = createSvgElement("desc", { id: "avl-svg-desc" }, count === 0
      ? "当前没有节点。插入一个整数后，新节点会成为根节点。"
      : `根节点为 ${frame.root}。${nodeDescription}。${pendingDescription}箭头方向为父节点到子节点。当前步骤：${frame.description}`);
    svg.replaceChildren(title, description);

    svg.append(treeConnection.createMarkers());

    if (count === 0) {
      svg.append(createSvgElement("text", {
        x: width / 2,
        y: 104,
        class: "avl-empty-label"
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
      class: "avl-root-label"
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
      const factor = getBalanceFactor(frame, id);
      const labels = [];
      if (frame.activeId === id) labels.push("当前");
      if (frame.newId === id) labels.push(id === pendingId ? "新节点 · 待接入" : "新节点");
      if (frame.operation === "find" && frame.foundId === id) labels.push("命中");
      if (frame.operation === "delete" && frame.foundId === id) labels.push("待删");
      if (frame.predecessorId === id) labels.push("前驱");
      if (frame.replacementId === id) labels.push("上提");
      if (frame.copiedId === id) labels.push("已复制");
      if (frame.unbalancedId === id) labels.push("失衡");
      if (frame.rotation?.pivotId === id) labels.push("旋转支点");
      if (frame.rotation?.promotedId === id) labels.push("旋转上提");

      const classes = ["avl-node"];
      if (pathIds.has(id)) classes.push("is-path");
      if (frame.activeId === id) classes.push("is-current");
      if (frame.newId === id) classes.push("is-new");
      if (id === pendingId) classes.push("is-pending");
      if (frame.operation === "find" && frame.foundId === id) classes.push("is-found");
      if (frame.predecessorId === id) classes.push("is-predecessor");
      if (frame.replacementId === id || frame.copiedId === id) classes.push("is-replacement");
      if (rotationIds.has(id)) classes.push("is-rotation");

      const group = createSvgElement("g", {
        transform: `translate(${position.x} ${position.y})`,
        class: classes.join(" "),
        "data-node-id": id,
        "data-value": node.value,
        "data-left": node.left || "",
        "data-right": node.right || "",
        "data-parent": node.parent || "",
        "data-height": node.height,
        "data-balance-factor": factor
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
        `${id}，值 ${node.value}，高度 ${node.height}，BF ${formatBalanceFactor(factor)}，父节点 ${node.parent || "null"}，左孩子 ${node.left || "null"}，右孩子 ${node.right || "null"}${labels.length ? `，${labels.join("、")}` : ""}`));
      group.append(createSvgElement("circle", { r: NODE_RADIUS, class: "avl-node-circle" }));
      group.append(createSvgElement("text", { y: -8, class: "avl-node-value" }, String(node.value)));
      group.append(createSvgElement("text", { y: 15, class: "avl-node-meta" }, `h${node.height} · BF ${formatBalanceFactor(factor)}`));
      group.append(createSvgElement("text", { y: 47, class: "avl-node-id" }, id));
      if (labels.length > 0) {
        group.append(createSvgElement("text", { y: -40, class: "avl-node-state" }, labels.join(" · ")));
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

  function formatRotation(frame) {
    if (frame.rotation !== null) {
      const step = frame.rotation.step === 0 ? "判定" : `第 ${frame.rotation.step} / ${frame.rotation.steps} 步`;
      return `${frame.rotation.type} · ${step}`;
    }
    return frame.lastRotation === null ? "—" : ROTATION_LABELS[frame.lastRotation];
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

  function renderAvl(frame, animationController) {
    const currentFrame = frame || displayedFrame;
    const animationDuration = renderTree(currentFrame, animationController);
    rootValue.value = currentFrame.root === null ? "null" : formatNode(currentFrame, currentFrame.root);
    nodeCount.value = String(getTreeInfo(currentFrame).nodes.length);
    treeHeight.value = String(getTreeInfo(currentFrame).height);
    balanceFactorValue.value = formatBalanceFactor(getBalanceFactor(currentFrame, currentFrame.activeId));
    rotationType.value = formatRotation(currentFrame);
    rotationCount.value = String(currentFrame.rotationCount);
    targetValue.value = currentFrame.target === null ? "—" : String(currentFrame.target);
    comparisonCount.value = String(currentFrame.comparisons);
    currentNode.value = formatNode(currentFrame, currentFrame.activeId);
    resultValue.value = currentFrame.result;
    stepDescription.textContent = currentFrame.description;
    const activeType = currentFrame.rotation?.type || currentFrame.lastRotation;
    rotationItems.forEach(item => item.classList.toggle("is-active", item.dataset.rotationType === activeType));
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
    preferencePrefix: "avl",
    onRender: renderAvl,
    onComplete(command) {
      displayedFrame = cloneFrame(command.frames[command.frames.length - 1]);
      syncInput(displayedFrame);
    },
    onRestore(before) {
      displayedFrame = cloneFrame(before);
      displayedFrame.description = "已恢复到此操作之前的树结构、高度和平衡状态。";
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
      beginCommand("清空 AVL 树", buildClearFrames(displayedFrame));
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
