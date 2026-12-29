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
  const FIXUP_LABELS = {
    "insert-root": "插入修复 · 根节点染黑",
    "insert-red-uncle": "插入修复 · 红叔变色",
    "insert-ll": "插入修复 · LL 右单旋",
    "insert-rr": "插入修复 · RR 左单旋",
    "insert-lr": "插入修复 · LR 双旋",
    "insert-rl": "插入修复 · RL 双旋",
    "delete-double-black": "删除修复 · 双黑定位",
    "delete-red-replacement": "删除修复 · 红色替代节点染黑",
    "delete-red-sibling": "删除修复 · 红兄弟",
    "delete-black-sibling-black-children": "删除修复 · 黑兄弟且双侄子黑",
    "delete-near-red": "删除修复 · 近侄子红、远侄子黑",
    "delete-far-red": "删除修复 · 远侄子红",
    "delete-red-parent": "删除修复 · 红父节点吸收双黑",
    "delete-root": "删除修复 · 根节点吸收双黑"
  };

  const treeDemo = document.querySelector(".visualization-demo");
  const form = document.getElementById("red-black-form");
  const valueInput = document.getElementById("red-black-value");
  const insertButton = document.getElementById("insert-button");
  const deleteButton = document.getElementById("delete-button");
  const findButton = document.getElementById("find-button");
  const traverseButton = document.getElementById("traverse-button");
  const clearButton = document.getElementById("clear-button");
  const operationResult = document.getElementById("operation-result");
  const svg = document.getElementById("red-black-svg");
  const sequenceList = document.getElementById("red-black-inorder");
  const sequenceEmpty = document.getElementById("red-black-sequence-empty");
  const rootValue = document.getElementById("root-value");
  const nodeCount = document.getElementById("node-count");
  const treeHeight = document.getElementById("tree-height");
  const blackHeightValue = document.getElementById("black-height");
  const fixupType = document.getElementById("fixup-type");
  const rotationCount = document.getElementById("rotation-count");
  const targetValue = document.getElementById("target-value");
  const comparisonCount = document.getElementById("comparison-count");
  const currentNode = document.getElementById("current-node");
  const resultValue = document.getElementById("result-value");
  const stepDescription = document.getElementById("step-description");
  const motionPreference = window.matchMedia("(prefers-reduced-motion: reduce)");

  const treeConnection = new window.DSV.TreeConnection({
    svg,
    prefix: "rb",
    nodeSelector: ".rb-node",
    rootLabelSelector: ".rb-root-label"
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
      predecessorId: null,
      replacementId: null,
      copiedId: null,
      removedId: null,
      pathIds: [],
      traversal: [],
      comparisons: 0,
      result: "—",
      description,
      connectingId: null,
      rotationIds: [],
      recolorIds: [],
      rotation: null,
      lastRotation: null,
      rotationCount: 0,
      fixup: null
    };
  }

  function cloneFrame(frame) {
    return {
      ...frame,
      nodes: Object.fromEntries(Object.entries(frame.nodes).map(([id, node]) => [id, { ...node }])),
      pathIds: [...frame.pathIds],
      traversal: [...frame.traversal],
      rotationIds: [...frame.rotationIds],
      recolorIds: [...frame.recolorIds],
      rotation: frame.rotation === null ? null : { ...frame.rotation },
      fixup: frame.fixup === null ? null : { ...frame.fixup }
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
      predecessorId: null,
      replacementId: null,
      copiedId: null,
      removedId: null,
      pathIds: [],
      traversal: [],
      comparisons: 0,
      result: "—",
      connectingId: null,
      rotationIds: [],
      recolorIds: [],
      rotation: null,
      lastRotation: null,
      rotationCount: 0,
      fixup: null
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

  function getBlackHeight(frame, id) {
    if (id === null) {
      return 1;
    }
    const node = frame.nodes[id];
    const childId = node.left === null ? node.right : node.left;
    return getBlackHeight(frame, childId) + (childId !== null && frame.nodes[childId].color === "black" ? 1 : 0);
  }

  function getColor(state, id) {
    return id === null ? "black" : state.nodes[id].color;
  }

  function formatColor(color) {
    return color === "red" ? "红" : "黑";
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
      : `中间子树 ${result.transferId} 已转接到 ${result.pivotId}`;
    return `${result.direction === "right" ? "右" : "左"}旋完成：${result.promotedId} 上提，${result.pivotId} 成为其${result.direction === "right" ? "右" : "左"}孩子；${transfer}。`;
  }

  function setRotationFrame(state, type, result, step, steps) {
    state.rotationCount++;
    state.lastRotation = type;
    state.rotation = { type, ...result, step, steps };
    state.rotationIds = [...new Set([result.pivotId, result.promotedId, result.transferId].filter(id => id !== null))];
    state.activeId = result.promotedId;
  }

  function recolor(state, changes) {
    const changedIds = [];
    for (const [id, color] of changes) {
      if (id !== null && state.nodes[id] && state.nodes[id].color !== color) {
        state.nodes[id].color = color;
        changedIds.push(id);
      }
    }
    state.recolorIds = changedIds;
    return changedIds;
  }

  function createCapture(state, frames) {
    return description => {
      state.description = description;
      frames.push(cloneFrame(state));
      state.connectingId = null;
      state.rotationIds = [];
      state.recolorIds = [];
      state.rotation = null;
      state.copiedId = null;
    };
  }

  function setFixup(state, type, nodeId, parentId, side = null) {
    state.fixup = { type, nodeId, parentId, side };
  }

  function describePosition(position) {
    return position.id === null
      ? `${position.parentId} 的${position.side === "left" ? "左" : "右"}孩子 null（黑色 NIL）`
      : `节点 ${position.id}`;
  }

  function finishMutation(state, capture, summary) {
    state.result = `${summary}；${state.rotationCount === 0
      ? "无需旋转，红黑性质已经恢复"
      : `完成 ${state.rotationCount} 次旋转，红黑性质已经恢复`}`;
    state.activeId = null;
    state.pathIds = [];
    state.foundId = null;
    state.predecessorId = null;
    state.replacementId = null;
    state.copiedId = null;
    state.removedId = null;
    state.connectingId = null;
    state.rotationIds = [];
    state.recolorIds = [];
    state.rotation = null;
    state.fixup = null;
    capture(`操作完成。${state.result}；根节点为黑色，红节点不相邻，各路径黑高一致。`);
  }

  function buildInsertFrames(base, target) {
    const frames = [];
    const state = prepareOperation(base, "insert", target);
    const id = `N${nextNodeId++}`;
    const capture = createCapture(state, frames);
    state.newId = id;

    capture(`准备插入 ${target}：新节点先染红，按二叉搜索树规则寻找空链接，再修复双红并保证根黑。`);

    state.nodes[id] = { id, value: target, left: null, right: null, parent: null, color: "red" };
    if (state.root === null) {
      state.root = id;
      state.activeId = id;
      setFixup(state, "insert-root", id, null);
      capture(`树为空，创建红色节点 ${id}（值 ${target}）作为根节点；根节点必须染黑。`);
      recolor(state, [[id, "black"]]);
      capture(`${id} 已由红色染为黑色，空树插入完成，黑高为 1。`);
      finishMutation(state, capture, `已插入 ${target}，节点 ${id} 成为黑色根节点`);
      return frames;
    }

    state.activeId = id;
    capture(`已创建红色新节点 ${id}（值 ${target}），初始黑高为 1，等待接入树中。`);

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
    capture(`${parentId} 的${insertLeft ? "左" : "右"}孩子为 null，将红色节点 ${id} 接入该链接。`);

    fixInsert(state, id, capture);
    finishMutation(state, capture, `已插入 ${target}（节点 ${id}）`);
    return frames;
  }

  function fixInsert(state, startId, capture) {
    let currentId = startId;

    while (state.nodes[currentId].parent !== null) {
      let parentId = state.nodes[currentId].parent;
      if (getColor(state, parentId) === "black") {
        break;
      }

      let grandId = state.nodes[parentId].parent;
      const parentSide = state.nodes[grandId].left === parentId ? "left" : "right";
      const uncleId = parentSide === "left" ? state.nodes[grandId].right : state.nodes[grandId].left;

      if (getColor(state, uncleId) === "red") {
        setFixup(state, "insert-red-uncle", currentId, parentId, parentSide);
        state.activeId = grandId;
        recolor(state, [[parentId, "black"], [uncleId, "black"], [grandId, "red"]]);
        capture(`父节点 ${parentId} 与叔节点 ${uncleId} 都是红色：将父、叔染黑，将祖父 ${grandId} 染红，并把双红检查上传到祖父。`);
        currentId = grandId;
        continue;
      }

      const currentSide = state.nodes[parentId].left === currentId ? "left" : "right";
      const type = parentSide === "left"
        ? currentSide === "left" ? "LL" : "LR"
        : currentSide === "right" ? "RR" : "RL";
      const fixupName = `insert-${type.toLowerCase()}`;
      const steps = type === "LL" || type === "RR" ? 1 : 2;
      setFixup(state, fixupName, currentId, parentId, currentSide);
      state.lastRotation = type;
      state.rotation = { type, step: 0, steps, pivotId: grandId, promotedId: parentId };
      state.activeId = grandId;
      capture(`叔节点 ${uncleId === null ? "null（黑色 NIL）" : uncleId} 为黑色，${currentId}、${parentId}、${grandId} 构成 ${type}，采用${ROTATION_LABELS[type]}。`);

      if (type === "LR" || type === "RL") {
        const firstDirection = type === "LR" ? "left" : "right";
        const firstResult = rotate(state, parentId, firstDirection);
        setRotationFrame(state, type, firstResult, 1, 2);
        setFixup(state, fixupName, currentId, parentId, currentSide);
        capture(`${type} 第 1 / 2 步：先对 ${parentId} 执行${firstDirection === "left" ? "左" : "右"}旋。${describeRotation(firstResult)}`);
        currentId = parentId;
        parentId = state.nodes[currentId].parent;
        grandId = state.nodes[parentId].parent;
      }

      setFixup(state, fixupName, currentId, parentId, currentSide);
      recolor(state, [[parentId, "black"], [grandId, "red"]]);
      capture(`旋转前染色：将新的子树根 ${parentId} 染黑，将原祖父 ${grandId} 染红，以维持经过这些节点的黑高。`);

      const direction = parentSide === "left" ? "right" : "left";
      const result = rotate(state, grandId, direction);
      setRotationFrame(state, type, result, steps, steps);
      setFixup(state, fixupName, currentId, parentId, currentSide);
      capture(`${type} ${steps === 2 ? "第 2 / 2 步" : "旋转"}：对 ${grandId} 执行${direction === "right" ? "右" : "左"}旋。${describeRotation(result)}`);
      break;
    }

    if (getColor(state, state.root) === "red") {
      setFixup(state, "insert-root", state.root, null);
      state.activeId = state.root;
      recolor(state, [[state.root, "black"]]);
      capture(`回溯到根节点 ${state.root}；无论此处是否发生双红，都将根节点染黑，使整棵树黑高增加一。`);
    }
    state.fixup = null;
  }

  function buildFindFrames(base, target) {
    const frames = [];
    const state = prepareOperation(base, "find", target);
    const capture = createCapture(state, frames);

    capture(`准备查找 ${target}：旋转和染色不改变二叉搜索树的中序顺序，仍沿比较路径查找。`);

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
        capture(`${target} = ${node.value}，在${formatColor(node.color)}色节点 ${currentId} 找到目标，共比较 ${state.comparisons} 次。`);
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
    const capture = createCapture(state, frames);

    capture(`准备删除 ${target}：先定位节点；双孩子节点用前驱值替换，再从前驱原位置修复黑色缺失。`);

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
        capture(`${target} = ${node.value}，找到待删除的${formatColor(node.color)}色节点 ${currentId}。`);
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
    let deleteId = targetId;
    let summary = `已删除 ${target}（节点 ${targetId}）`;

    if (state.nodes[targetId].left !== null && state.nodes[targetId].right !== null) {
      capture(`${targetId} 同时有左、右孩子，需要在左子树中寻找最大值作为前驱。`);
      let predecessorId = state.nodes[targetId].left;
      state.activeId = predecessorId;
      addPathId(state, predecessorId);
      capture(`进入左孩子 ${predecessorId}，随后沿右孩子前进，直到右链接为 null。`);

      while (state.nodes[predecessorId].right !== null) {
        predecessorId = state.nodes[predecessorId].right;
        state.activeId = predecessorId;
        addPathId(state, predecessorId);
        capture(`右孩子存在，继续前进到 ${predecessorId}（值 ${state.nodes[predecessorId].value}）。`);
      }

      const predecessorValue = state.nodes[predecessorId].value;
      state.predecessorId = predecessorId;
      state.activeId = predecessorId;
      capture(`${predecessorId} 的右孩子为 null，因此它是左子树最大值 ${predecessorValue}，即目标的前驱。`);

      state.nodes[targetId].value = predecessorValue;
      state.copiedId = targetId;
      state.foundId = null;
      state.activeId = targetId;
      capture(`将前驱值 ${predecessorValue} 复制到 ${targetId}，覆盖原目标值 ${target}；接下来实际删除前驱节点 ${predecessorId}。`);

      deleteId = predecessorId;
      summary = `已删除 ${target}，使用前驱值 ${predecessorValue} 替换`;
    }

    const deleteNode = state.nodes[deleteId];
    const removedColor = deleteNode.color;
    const parentId = deleteNode.parent;
    const side = parentId === null ? null : state.nodes[parentId].left === deleteId ? "left" : "right";
    const childId = deleteNode.left !== null ? deleteNode.left : deleteNode.right;
    state.replacementId = childId;
    state.activeId = deleteId;
    capture(deleteId === targetId
      ? `${deleteId} 至多有一个孩子，实际移除该${formatColor(removedColor)}色节点${childId === null ? "，没有真实节点上提" : `，由 ${childId} 上提替代`}。`
      : `前驱 ${deleteId} 没有右孩子，实际移除该${formatColor(removedColor)}色节点${childId === null ? "，其原位置成为黑色 NIL" : `，其左孩子 ${childId} 上提替代`}。`);

    replaceParentLink(state, deleteId, childId, parentId);
    if (childId !== null) {
      state.nodes[childId].parent = parentId;
    }
    delete state.nodes[deleteId];
    state.removedId = deleteId;
    state.foundId = null;
    state.activeId = childId === null ? parentId : childId;

    let position = null;
    if (removedColor === "black" && parentId !== null) {
      position = { id: childId, parentId, side };
      setFixup(state, "delete-double-black", position.id, position.parentId, position.side);
    }
    capture(childId === null
      ? `已断开 ${parentId === null ? "root" : `${parentId} 的${side === "left" ? "左" : "右"}链接`}并移除 ${deleteId}。${removedColor === "black" && parentId !== null ? `双黑位置是 ${describePosition(position)}，高亮其父节点并从该空链接修复。` : "删除红色节点不会改变路径上的黑色节点数。"}`
      : `已将 ${childId} 重连到 ${parentId === null ? "root" : parentId} 并移除 ${deleteId}。${removedColor === "black" ? `替代位置需要补偿一个黑色，${childId} 当前为${formatColor(getColor(state, childId))}色。` : "移除的是红色节点，无需双黑修复。"}`);

    if (removedColor === "red") {
      finishMutation(state, capture, summary);
      return frames;
    }

    if (parentId === null) {
      if (state.root !== null && getColor(state, state.root) === "red") {
        setFixup(state, "delete-red-replacement", state.root, null);
        recolor(state, [[state.root, "black"]]);
        capture(`原黑色根节点已删除，红色替代节点 ${state.root} 上提为根并染黑，直接吸收额外的黑色。`);
      }
      finishMutation(state, capture, summary);
      return frames;
    }

    if (getColor(state, childId) === "red") {
      setFixup(state, "delete-red-replacement", childId, parentId, side);
      state.activeId = childId;
      recolor(state, [[childId, "black"]]);
      capture(`替代节点 ${childId} 为红色，将其染黑即可补偿被删除的黑色节点，双黑在此消失。`);
      finishMutation(state, capture, summary);
      return frames;
    }

    fixDelete(state, position, capture);
    finishMutation(state, capture, summary);
    return frames;
  }

  function fixDelete(state, startPosition, capture) {
    let position = { ...startPosition };

    while (position.parentId !== null) {
      const parentId = position.parentId;
      const side = position.side;
      const parent = state.nodes[parentId];
      const siblingId = side === "left" ? parent.right : parent.left;
      state.activeId = position.id === null ? parentId : position.id;

      if (getColor(state, siblingId) === "red") {
        setFixup(state, "delete-red-sibling", position.id, parentId, side);
        recolor(state, [[siblingId, "black"], [parentId, "red"]]);
        capture(`${describePosition(position)} 携带双黑，兄弟 ${siblingId} 为红色，属于“红兄弟”情况：先将兄弟染黑、父节点 ${parentId} 染红。`);

        const direction = side === "left" ? "left" : "right";
        const result = rotate(state, parentId, direction);
        setRotationFrame(state, "delete-red-sibling", result, 1, 1);
        setFixup(state, "delete-red-sibling", position.id, parentId, side);
        capture(`对父节点 ${parentId} 执行${direction === "left" ? "左" : "右"}旋，把红兄弟转为黑兄弟情形。${describeRotation(result)}双黑仍位于原${side === "left" ? "左" : "右"}侧，父节点与左右侧保持不变。`);
        continue;
      }

      const sibling = state.nodes[siblingId];
      const nearId = side === "left" ? sibling.left : sibling.right;
      const farId = side === "left" ? sibling.right : sibling.left;

      if (getColor(state, farId) === "red") {
        setFixup(state, "delete-far-red", position.id, parentId, side);
        recolor(state, [[siblingId, parent.color], [parentId, "black"], [farId, "black"]]);
        capture(`${describePosition(position)} 的黑兄弟 ${siblingId} 其远侄子 ${farId} 为红色：兄弟继承父节点原颜色，父节点与远侄子染黑。`);

        const direction = side === "left" ? "left" : "right";
        const result = rotate(state, parentId, direction);
        setRotationFrame(state, "delete-far-red", result, 1, 1);
        setFixup(state, "delete-far-red", position.id, parentId, side);
        capture(`对父节点 ${parentId} 执行${direction === "left" ? "左" : "右"}旋。${describeRotation(result)}远侄子提供的黑色补偿双黑，修复结束。`);
        state.fixup = null;
        return;
      }

      if (getColor(state, nearId) === "red") {
        setFixup(state, "delete-near-red", position.id, parentId, side);
        recolor(state, [[nearId, "black"], [siblingId, "red"]]);
        capture(`${describePosition(position)} 的黑兄弟 ${siblingId} 近侄子 ${nearId} 为红、远侄子为黑：先将近侄子染黑、兄弟染红。`);

        const direction = side === "left" ? "right" : "left";
        const result = rotate(state, siblingId, direction);
        setRotationFrame(state, "delete-near-red", result, 1, 1);
        setFixup(state, "delete-near-red", position.id, parentId, side);
        capture(`对兄弟 ${siblingId} 执行${direction === "right" ? "右" : "左"}旋，把近侄子红转换为远侄子红。${describeRotation(result)}双黑的位置、父节点和左右侧均未改变。`);
        continue;
      }

      setFixup(state, "delete-black-sibling-black-children", position.id, parentId, side);
      recolor(state, [[siblingId, "red"]]);
      capture(`${describePosition(position)} 的黑兄弟 ${siblingId} 两个孩子均为黑色（null 也视为黑色），将兄弟染红，使兄弟子树与双黑一侧各少一个黑色。`);

      const grandId = parent.parent;
      if (parent.color === "red") {
        const parentSide = grandId === null ? null : state.nodes[grandId].left === parentId ? "left" : "right";
        setFixup(state, "delete-red-parent", parentId, grandId, parentSide);
        state.activeId = parentId;
        recolor(state, [[parentId, "black"]]);
        capture(`双黑上传到红色父节点 ${parentId}，将父节点染黑即可吸收额外的黑色，修复结束。`);
        state.fixup = null;
        return;
      }

      if (grandId === null) {
        setFixup(state, "delete-root", parentId, null);
        state.activeId = parentId;
        capture(`父节点 ${parentId} 是黑色根节点，双黑上传到根后可直接去掉额外的黑色，无需继续旋转或染色。`);
        state.fixup = null;
        return;
      }

      position = {
        id: parentId,
        parentId: grandId,
        side: state.nodes[grandId].left === parentId ? "left" : "right"
      };
      setFixup(state, "delete-double-black", position.id, position.parentId, position.side);
      state.activeId = parentId;
      capture(`父节点 ${parentId} 也是黑色，双黑上传到 ${parentId}；它现在作为 ${grandId} 的${position.side === "left" ? "左" : "右"}孩子继续修复。`);
    }
  }

  function buildTraversalFrames(base) {
    const frames = [];
    const state = prepareOperation(base, "traverse", null);
    const count = getTreeInfo(base).nodes.length;
    const capture = createCapture(state, frames);

    capture("中序遍历遵循“左子树 → 当前节点 → 右子树”，红黑树的旋转和染色不改变非递减输出顺序。");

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
      capture(`${id} 的左子树已完成，访问${formatColor(node.color)}色节点值 ${node.value}；当前输出：${output}。`);
      visit(node.right);
    }

    visit(state.root);
    state.activeId = null;
    state.result = `中序遍历完成，共 ${count} 个节点`;
    capture("中序遍历完成。红黑树仍满足二叉搜索树性质，输出序列按非递减顺序排列。");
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
    state.description = "root 已设为 null，所有节点链接、颜色、黑高和修复状态已清除；点击“撤销操作”可恢复清空前的树。";
    frames.push(cloneFrame(state));
    return frames;
  }

  function renderSequence(frame, inorderIds) {
    const outputIds = new Set(frame.traversal);
    sequenceEmpty.hidden = inorderIds.length > 0;
    sequenceList.hidden = inorderIds.length === 0;

    const items = inorderIds.map((id, index) => {
      const node = frame.nodes[id];
      const item = document.createElement("li");
      item.className = "rb-inorder-item";
      item.dataset.nodeId = id;
      item.classList.toggle("is-output", outputIds.has(id));
      item.classList.toggle("is-current", frame.activeId === id);
      item.append(document.createTextNode(String(node.value)));
      const idLabel = document.createElement("span");
      idLabel.textContent = `${id} · ${formatColor(node.color)}`;
      item.append(idLabel);
      const states = [outputIds.has(id) ? "已输出" : "未输出"];
      if (frame.activeId === id) {
        states.push("当前节点");
      }
      item.setAttribute("aria-label", `第 ${index + 1} 个，值 ${node.value}，${formatColor(node.color)}色节点 ${id}，${states.join("，")}`);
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

    const title = createSvgElement("title", { id: "rb-svg-title" },
      count === 0 ? "空红黑树" : `红黑树，${count} 个节点，高度 ${height}，根黑高 ${getBlackHeight(frame, frame.root)}`);
    const nodeDescription = renderIds.map(id => {
      const node = frame.nodes[id];
      const left = node.left === null ? "null（黑色 NIL）" : `${node.left}（值 ${frame.nodes[node.left].value}）`;
      const right = node.right === null ? "null（黑色 NIL）" : `${node.right}（值 ${frame.nodes[node.right].value}）`;
      return `${id} 为${formatColor(node.color)}色，值 ${node.value}，黑高 ${getBlackHeight(frame, id)}，父节点 ${node.parent || "null"}，左孩子 ${left}，右孩子 ${right}`;
    }).join("；");
    const pendingDescription = pendingId === null ? "" : `待接入新节点 ${pendingId} 尚未连接。`;
    const description = createSvgElement("desc", { id: "rb-svg-desc" }, count === 0
      ? `当前没有节点。插入一个整数后，新节点会成为黑色根节点。当前步骤：${frame.description}`
      : `根节点为 ${frame.root}。${nodeDescription}。${pendingDescription}普通 NIL 不绘制；null 双黑位置通过高亮其父节点表示。箭头方向为父节点到子节点。当前步骤：${frame.description}`);
    svg.replaceChildren(title, description);

    svg.append(treeConnection.createMarkers());

    if (count === 0) {
      svg.append(createSvgElement("text", {
        x: width / 2,
        y: 104,
        class: "rb-empty-label"
      }, "空树：插入一个整数以创建黑色根节点"));
      renderSequence(frame, inorderIds);
      return 0;
    }

    const pathIds = new Set(frame.pathIds);
    const rotationIds = new Set(frame.rotationIds);
    const recolorIds = new Set(frame.recolorIds);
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
      class: "rb-root-label"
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
      const blackHeight = getBlackHeight(frame, id);
      const isNullFixupParent = frame.fixup?.nodeId === null && frame.fixup.parentId === id;
      const isRealFixupNode = frame.fixup?.nodeId === id;
      const labels = [];
      if (frame.activeId === id) labels.push("当前");
      if (frame.newId === id) labels.push(id === pendingId ? "新节点 · 待接入" : "新节点");
      if (frame.operation === "find" && frame.foundId === id) labels.push("命中");
      if (frame.operation === "delete" && frame.foundId === id) labels.push("待删");
      if (frame.predecessorId === id) labels.push("前驱");
      if (frame.replacementId === id) labels.push("上提");
      if (frame.copiedId === id) labels.push("已复制");
      if (isRealFixupNode) labels.push(frame.operation === "delete" ? "双黑 / 修复" : "插入修复");
      if (isNullFixupParent) labels.push(`双黑 · null ${frame.fixup.side === "left" ? "左" : "右"}孩子`);
      if (recolorIds.has(id)) labels.push("变色");
      if (frame.rotation?.pivotId === id) labels.push("旋转支点");
      if (frame.rotation?.promotedId === id) labels.push("旋转上提");

      const classes = ["rb-node", node.color === "red" ? "is-red" : "is-black"];
      if (pathIds.has(id)) classes.push("is-path");
      if (frame.activeId === id) classes.push("is-current");
      if (frame.newId === id) classes.push("is-new");
      if (id === pendingId) classes.push("is-pending");
      if (frame.operation === "find" && frame.foundId === id) classes.push("is-found");
      if (frame.predecessorId === id) classes.push("is-predecessor");
      if (frame.replacementId === id || frame.copiedId === id) classes.push("is-replacement");
      if (rotationIds.has(id)) classes.push("is-rotation");
      if (recolorIds.has(id)) classes.push("is-recolor");
      if (isNullFixupParent || isRealFixupNode) classes.push("is-fixup");

      const group = createSvgElement("g", {
        transform: `translate(${position.x} ${position.y})`,
        class: classes.join(" "),
        "data-node-id": id,
        "data-value": node.value,
        "data-left": node.left || "",
        "data-right": node.right || "",
        "data-parent": node.parent || "",
        "data-color": node.color,
        "data-black-height": blackHeight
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
        `${id}，${formatColor(node.color)}色，值 ${node.value}，黑高 ${blackHeight}（不含当前节点、含 NIL），父节点 ${node.parent || "null"}，左孩子 ${node.left || "null"}，右孩子 ${node.right || "null"}${labels.length ? `，${labels.join("、")}` : ""}`));
      group.append(createSvgElement("circle", { r: NODE_RADIUS, class: "rb-node-circle" }));
      group.append(createSvgElement("text", { y: -8, class: "rb-node-value" }, String(node.value)));
      group.append(createSvgElement("text", { y: 15, class: "rb-node-meta" }, `${formatColor(node.color)} · bh${blackHeight}`));
      group.append(createSvgElement("text", { y: 47, class: "rb-node-id" }, id));
      if (labels.length > 0) {
        group.append(createSvgElement("text", { y: -40, class: "rb-node-state" }, labels.join(" · ")));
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

  function renderRedBlack(frame, animationController) {
    const currentFrame = frame || displayedFrame;
    const animationDuration = renderTree(currentFrame, animationController);
    rootValue.value = currentFrame.root === null ? "null" : formatNode(currentFrame, currentFrame.root);
    nodeCount.value = String(getTreeInfo(currentFrame).nodes.length);
    treeHeight.value = String(getTreeInfo(currentFrame).height);
    blackHeightValue.value = currentFrame.root === null ? "0" : String(getBlackHeight(currentFrame, currentFrame.root));
    fixupType.value = currentFrame.fixup === null ? "—" : FIXUP_LABELS[currentFrame.fixup.type] || "红黑性质修复";
    rotationCount.value = String(currentFrame.rotationCount);
    targetValue.value = currentFrame.target === null ? "—" : String(currentFrame.target);
    comparisonCount.value = String(currentFrame.comparisons);
    currentNode.value = formatNode(currentFrame, currentFrame.activeId);
    resultValue.value = currentFrame.result;
    stepDescription.textContent = currentFrame.description;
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
    preferencePrefix: "red-black",
    onRender: renderRedBlack,
    onComplete(command) {
      displayedFrame = cloneFrame(command.frames[command.frames.length - 1]);
      syncInput(displayedFrame);
    },
    onRestore(before) {
      displayedFrame = cloneFrame(before);
      displayedFrame.description = "已恢复到此操作之前的树结构、节点颜色、黑高和链接状态。";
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
      beginCommand("清空红黑树", buildClearFrames(displayedFrame));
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
