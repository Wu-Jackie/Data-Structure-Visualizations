(() => {
  const MAX_WORD_LENGTH = 12;
  const MAX_NODES = 40;
  const NODE_RADIUS = 29;
  const LEAF_WIDTH = 76;
  const SIBLING_GAP = 22;
  const SIDE_BRANCH_OFFSET = 44;
  const Y_GAP = 112;
  const ROOT_Y = 64;
  const MIN_SVG_WIDTH = 640;
  const HORIZONTAL_MARGIN = 44;
  const SVG_NAMESPACE = "http://www.w3.org/2000/svg";
  const DIRECTIONS = ["left", "center", "right"];
  const DIRECTION_SYMBOLS = { left: "<", center: "=", right: ">" };
  const DIRECTION_NAMES = { left: "左", center: "中", right: "右" };

  const treeDemo = document.querySelector(".visualization-demo");
  const form = document.getElementById("tst-form");
  const wordInput = document.getElementById("tst-word");
  const insertButton = document.getElementById("insert-button");
  const deleteButton = document.getElementById("delete-button");
  const findButton = document.getElementById("find-button");
  const traverseButton = document.getElementById("traverse-button");
  const clearButton = document.getElementById("clear-button");
  const operationResult = document.getElementById("operation-result");
  const svg = document.getElementById("tst-svg");
  const wordList = document.getElementById("tst-words");
  const sequenceEmpty = document.getElementById("tst-sequence-empty");
  const rootValue = document.getElementById("root-value");
  const nodeCount = document.getElementById("node-count");
  const wordCount = document.getElementById("word-count");
  const treeHeight = document.getElementById("tree-height");
  const targetWord = document.getElementById("target-word");
  const comparisonCount = document.getElementById("comparison-count");
  const currentPrefix = document.getElementById("current-prefix");
  const remainingValue = document.getElementById("remaining-value");
  const branchValue = document.getElementById("branch-value");
  const currentNode = document.getElementById("current-node");
  const resultValue = document.getElementById("result-value");
  const stepDescription = document.getElementById("step-description");
  const motionPreference = window.matchMedia("(prefers-reduced-motion: reduce)");

  const treeConnection = new window.DSV.TreeConnection({
    svg,
    prefix: "tst",
    nodeSelector: ".tst-node",
    rootLabelSelector: ".tst-root-label"
  });
  let nextNodeId = 1;
  let displayedFrame = createEmptyFrame();
  let renderedFrameSignature = "";

  function createEmptyFrame(description = "等待执行插入、删除、查找或字典序遍历。") {
    return {
      root: null,
      nodes: {},
      operation: null,
      target: null,
      activeId: null,
      pathIds: [],
      newId: null,
      pendingId: null,
      foundId: null,
      deleteId: null,
      replacementId: null,
      removedId: null,
      connectingIds: [],
      currentPrefix: "",
      remaining: "",
      branch: "—",
      outputWords: [],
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
      connectingIds: [...frame.connectingIds],
      outputWords: [...frame.outputWords]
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
      pendingId: null,
      foundId: null,
      deleteId: null,
      replacementId: null,
      removedId: null,
      connectingIds: [],
      currentPrefix: "",
      remaining: target || "",
      branch: "—",
      outputWords: [],
      comparisons: 0,
      result: "—"
    });
    return state;
  }

  function createNode(character, parent = null) {
    return {
      id: `N${nextNodeId++}`,
      character,
      parent,
      left: null,
      center: null,
      right: null,
      isWord: false
    };
  }

  function addPathId(state, id) {
    if (!state.pathIds.includes(id)) {
      state.pathIds.push(id);
    }
  }

  function createCapture(state, frames) {
    return description => {
      state.description = description;
      frames.push(cloneFrame(state));
      state.connectingIds = [];
    };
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
      for (const direction of DIRECTIONS) {
        visit(node[direction], depth + 1);
      }
    }

    visit(frame.root, 1);
    return { nodes, depths, height };
  }

  function getWords(frame) {
    const words = [];

    function visit(id, prefix) {
      if (id === null) {
        return;
      }
      const node = frame.nodes[id];
      visit(node.left, prefix);
      const nextPrefix = prefix + node.character;
      if (node.isWord) {
        words.push({ word: nextPrefix, nodeId: id });
      }
      visit(node.center, nextPrefix);
      visit(node.right, prefix);
    }

    visit(frame.root, "");
    return words;
  }

  function getRelation(frame, id) {
    const node = frame.nodes[id];
    if (!node || node.parent === null) {
      return null;
    }
    const parent = frame.nodes[node.parent];
    return DIRECTIONS.find(direction => parent[direction] === id) || null;
  }

  function formatNode(frame, id) {
    const node = id === null ? null : frame.nodes[id];
    return node ? `${node.character} (${id})` : "—";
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

  function getRequiredNodeCount(frame, word) {
    if (frame.root === null) {
      return word.length;
    }
    let currentId = frame.root;
    let index = 0;
    while (index < word.length) {
      const node = frame.nodes[currentId];
      const character = word[index];
      if (character === node.character) {
        if (index === word.length - 1) {
          return 0;
        }
        if (node.center === null) {
          return word.length - index - 1;
        }
        currentId = node.center;
        index++;
      } else {
        const direction = character < node.character ? "left" : "right";
        if (node[direction] === null) {
          return word.length - index;
        }
        currentId = node[direction];
      }
    }
    return 0;
  }

  function compareAtNode(state, nodeId, index, capture) {
    const node = state.nodes[nodeId];
    const character = state.target[index];
    state.activeId = nodeId;
    state.currentPrefix = state.target.slice(0, index);
    state.remaining = state.target.slice(index);
    state.comparisons++;
    addPathId(state, nodeId);

    const direction = character === node.character ? "center" : character < node.character ? "left" : "right";
    if (direction === "center") {
      state.branch = "= 字符相等，消耗当前字符";
      capture(`比较目标字符 ${character} 与 ${nodeId} 的字符 ${node.character}：二者相等，应选择中间分支并消耗该字符。`);
    } else {
      const relation = direction === "left" ? "小于" : "大于";
      state.branch = `${DIRECTION_SYMBOLS[direction]} ${DIRECTION_NAMES[direction]}分支，保留当前字符`;
      capture(`比较目标字符 ${character} 与 ${nodeId} 的字符 ${node.character}：目标字符${relation}节点字符，应走${DIRECTION_NAMES[direction]}分支，剩余字符串保持为 ${state.remaining}。`);
    }
    return direction;
  }

  function createDetachedNode(state, character, capture, reason) {
    const node = createNode(character);
    state.nodes[node.id] = node;
    state.newId = node.id;
    state.pendingId = node.id;
    state.replacementId = null;
    state.activeId = node.id;
    capture(`${reason}，创建字符为 ${character} 的新节点 ${node.id}，等待接入。`);
    return node;
  }

  function attachNode(state, node, parentId, direction, capture) {
    node.parent = parentId;
    state.nodes[parentId][direction] = node.id;
    state.pendingId = null;
    state.activeId = node.id;
    state.connectingIds = [node.id];
    addPathId(state, node.id);
    capture(`将 ${node.id} 接入 ${parentId} 的${DIRECTION_NAMES[direction]}分支（${DIRECTION_SYMBOLS[direction]}），新箭头从父节点向子节点展开。`);
  }

  function buildInsertFrames(base, target) {
    const frames = [];
    const state = prepareOperation(base, "insert", target);
    const capture = createCapture(state, frames);
    capture(`准备插入 ${target}：相等时走中分支并前进到下一字符，小于或大于时走侧分支且不消耗字符。`);

    let currentId = state.root;
    if (currentId === null) {
      const root = createNode(target[0]);
      state.nodes[root.id] = root;
      state.root = root.id;
      state.newId = root.id;
      state.activeId = root.id;
      state.branch = "创建根节点";
      currentId = root.id;
      addPathId(state, root.id);
      capture(`树为空，创建保存首字符 ${target[0]} 的根节点 ${root.id}。`);
    }

    let index = 0;
    while (index < target.length) {
      state.pendingId = null;
      state.replacementId = null;
      const node = state.nodes[currentId];
      const direction = compareAtNode(state, currentId, index, capture);

      if (direction !== "center") {
        let childId = node[direction];
        if (childId === null) {
          const child = createDetachedNode(state, target[index], capture,
            `${currentId} 的${DIRECTION_NAMES[direction]}分支为空`);
          attachNode(state, child, currentId, direction, capture);
          childId = child.id;
          currentId = childId;
          state.remaining = target.slice(index);
          continue;
        }
        currentId = childId;
        state.activeId = childId;
        state.newId = null;
        state.remaining = target.slice(index);
        addPathId(state, childId);
        capture(`沿${DIRECTION_NAMES[direction]}分支到达 ${childId}，继续比较同一个目标字符 ${target[index]}。`);
        continue;
      }

      if (index === target.length - 1) {
        state.activeId = currentId;
        state.currentPrefix = target;
        state.remaining = "";
        state.newId = null;
        if (node.isWord) {
          state.result = `${target} 已存在，三叉搜索树保持不变`;
          capture(`${currentId} 已匹配最后一个字符，且 isWord=true，无需重复插入 ${target}。`);
        } else {
          node.isWord = true;
          state.result = `已插入 ${target}，终点为 ${currentId}`;
          capture(`${currentId} 匹配最后一个字符，将 isWord 设为 true，完整单词 ${target} 插入完成。`);
        }
        return frames;
      }

      const nextIndex = index + 1;
      let childId = node.center;
      if (childId === null) {
        const child = createDetachedNode(state, target[nextIndex], capture,
          `${currentId} 没有中间子节点，无法继续保存下一字符 ${target[nextIndex]}`);
        index = nextIndex;
        state.currentPrefix = target.slice(0, index);
        state.remaining = target.slice(index);
        attachNode(state, child, currentId, "center", capture);
        currentId = child.id;
      } else {
        index = nextIndex;
        currentId = childId;
        state.activeId = childId;
        state.newId = null;
        state.currentPrefix = target.slice(0, index);
        state.remaining = target.slice(index);
        addPathId(state, childId);
        capture(`中间子节点 ${childId} 已存在，消耗前一个字符后到达这里，继续比较剩余字符串 ${state.remaining}。`);
      }
    }
    return frames;
  }

  function searchTarget(state, target, capture) {
    if (state.root === null) {
      state.branch = "root = null";
      capture("root 为 null，没有可比较的字符节点，搜索路径立即结束。 ");
      return null;
    }

    let currentId = state.root;
    let index = 0;
    while (index < target.length) {
      const node = state.nodes[currentId];
      const direction = compareAtNode(state, currentId, index, capture);
      if (direction === "center" && index === target.length - 1) {
        state.currentPrefix = target;
        state.remaining = "";
        capture(`${currentId} 已匹配目标的最后一个字符，接下来检查该节点的 isWord 标记。`);
        return currentId;
      }

      const childId = node[direction];
      if (childId === null) {
        state.branch = `${DIRECTION_SYMBOLS[direction]} ${DIRECTION_NAMES[direction]}分支为空`;
        capture(`${currentId} 的${DIRECTION_NAMES[direction]}分支为空，无法继续匹配剩余字符串 ${target.slice(index)}。`);
        return null;
      }

      if (direction === "center") {
        index++;
      }
      currentId = childId;
      state.activeId = childId;
      state.currentPrefix = target.slice(0, index);
      state.remaining = target.slice(index);
      addPathId(state, childId);
      capture(direction === "center"
        ? `沿中间分支到达 ${childId}，已匹配前缀 ${state.currentPrefix}，剩余字符串为 ${state.remaining}。`
        : `沿${DIRECTION_NAMES[direction]}分支到达 ${childId}，不消耗字符，继续比较 ${target[index]}。`);
    }
    return null;
  }

  function buildFindFrames(base, target) {
    const frames = [];
    const state = prepareOperation(base, "find", target);
    const capture = createCapture(state, frames);
    capture(`准备查找 ${target}：三路比较到达目标末尾后，还必须确认终点 isWord=true。`);

    const targetId = searchTarget(state, target, capture);
    if (targetId === null) {
      state.result = `未找到 ${target}，字符搜索路径中断`;
      capture(`没有找到与 ${target} 对应的完整字符路径，查找结束。`);
      return frames;
    }

    state.activeId = targetId;
    if (state.nodes[targetId].isWord) {
      state.foundId = targetId;
      state.result = `找到完整单词 ${target}，终点为 ${targetId}`;
      capture(`${targetId} 的 isWord=true，完整单词 ${target} 查找命中。`);
    } else {
      state.result = `未找到 ${target}：字符路径存在，但它不是完整单词`;
      capture(`${targetId} 的 isWord=false；${target} 只是其他单词的前缀或中间路径，查找未命中。`);
    }
    return frames;
  }

  function pruneNode(state, id, capture) {
    if (id === null) {
      return 0;
    }
    const node = state.nodes[id];
    state.activeId = id;
    state.deleteId = id;
    state.replacementId = null;

    if (node.isWord || node.center !== null) {
      const reason = node.isWord ? "仍是其他完整单词的终点" : `仍有中间子节点 ${node.center}`;
      state.deleteId = null;
      state.branch = "清理停止";
      capture(`检查 ${id}：该节点${reason}，必须保留，自底向上的清理在此停止。`);
      return 0;
    }

    capture(`${id} 既不是完整单词终点，也没有中间子节点；它不再通往任何单词，可以从当前字符层移除。`);
    const parentId = node.parent;
    const relation = getRelation(state, id);
    const connectingIds = [];
    let replacementId = null;

    if (node.left !== null && node.right !== null) {
      let predecessorId = node.left;
      state.activeId = predecessorId;
      state.branch = "寻找左子树最大节点";
      capture(`${id} 同时具有左右侧枝，进入其左子树 ${predecessorId} 寻找最大节点作为接替者。`);
      while (state.nodes[predecessorId].right !== null) {
        predecessorId = state.nodes[predecessorId].right;
        state.activeId = predecessorId;
        addPathId(state, predecessorId);
        capture(`沿右侧枝到达 ${predecessorId}，继续寻找左子树中的最大字符节点。`);
      }

      const predecessor = state.nodes[predecessorId];
      const predecessorParentId = predecessor.parent;
      const predecessorLeftId = predecessor.left;
      state.replacementId = predecessorId;
      state.deleteId = id;
      state.activeId = id;
      capture(`左子树最大节点为 ${predecessorId}（${predecessor.character}），用它接替 ${id}，保持同层字符的二叉搜索树顺序。`);

      if (predecessorParentId !== id) {
        state.nodes[predecessorParentId].right = predecessorLeftId;
        if (predecessorLeftId !== null) {
          state.nodes[predecessorLeftId].parent = predecessorParentId;
          connectingIds.push(predecessorLeftId);
        }
        predecessor.left = node.left;
        state.nodes[node.left].parent = predecessorId;
        connectingIds.push(node.left);
      }
      predecessor.right = node.right;
      state.nodes[node.right].parent = predecessorId;
      connectingIds.push(node.right);
      replacementId = predecessorId;
    } else {
      replacementId = node.left !== null ? node.left : node.right;
    }

    if (parentId === null) {
      state.root = replacementId;
    } else {
      state.nodes[parentId][relation] = replacementId;
    }
    if (replacementId !== null) {
      state.nodes[replacementId].parent = parentId;
      connectingIds.push(replacementId);
    }

    delete state.nodes[id];
    state.removedId = id;
    state.deleteId = null;
    state.replacementId = replacementId;
    state.activeId = replacementId || parentId;
    state.pathIds = state.pathIds.filter(pathId => pathId !== id);
    if (replacementId !== null) {
      addPathId(state, replacementId);
    }
    state.connectingIds = [...new Set(connectingIds)];
    state.branch = "删除清理 · 重接侧枝";
    capture(replacementId === null
      ? `已移除 ${id}，原父链接设为空；继续检查父节点 ${parentId || "root"} 是否也不再需要。`
      : `已移除 ${id}，由 ${replacementId} 接替原位置并重新连接相关侧枝，所有受影响节点同步移动。`);

    if (replacementId === null && parentId !== null) {
      return 1 + pruneNode(state, parentId, capture);
    }
    return 1;
  }

  function buildDeleteFrames(base, target) {
    const frames = [];
    const state = prepareOperation(base, "delete", target);
    const capture = createCapture(state, frames);
    capture(`准备删除 ${target}：先定位完整单词并取消 isWord，再清理不再通往任何单词的节点。`);

    const targetId = searchTarget(state, target, capture);
    if (targetId === null) {
      state.result = `未找到 ${target}，树保持不变`;
      capture(`删除路径中断，${target} 不存在，未修改任何节点或链接。`);
      return frames;
    }
    if (!state.nodes[targetId].isWord) {
      state.result = `未找到完整单词 ${target}，树保持不变`;
      capture(`${targetId} 的 isWord=false，不能把仅有字符路径的 ${target} 当作完整单词删除。`);
      return frames;
    }

    state.foundId = targetId;
    state.activeId = targetId;
    capture(`确认 ${targetId} 保存完整单词 ${target}，且 isWord=true。`);
    state.foundId = null;
    state.deleteId = targetId;
    state.nodes[targetId].isWord = false;
    state.branch = "取消终止标记";
    capture(`将 ${targetId} 的 isWord 设为 false；以 ${target} 为前缀的其他单词保持不变。`);

    const removedCount = pruneNode(state, targetId, capture);
    state.deleteId = null;
    state.replacementId = null;
    state.remaining = "";
    state.branch = "删除完成";
    state.result = `已删除 ${target}，清理 ${removedCount} 个无用节点`;
    capture(state.root === null
      ? `删除完成，树中已没有字符节点，root 设为 null；共清理 ${removedCount} 个节点。`
      : `删除与侧枝重接完成，共清理 ${removedCount} 个节点，其余完整单词及字符顺序保持不变。`);
    return frames;
  }

  function buildTraversalFrames(base) {
    const frames = [];
    const state = prepareOperation(base, "traverse", null);
    const capture = createCapture(state, frames);
    const total = getWords(base).length;
    capture("字典序遍历按“左子树 → 当前节点 → 中间子树 → 右子树”进行；只有中间分支会把当前字符加入前缀。 ");

    function visit(id, prefix) {
      if (id === null) {
        return;
      }
      const node = state.nodes[id];
      visit(node.left, prefix);

      state.activeId = id;
      state.pathIds = [id];
      state.currentPrefix = prefix + node.character;
      state.remaining = "";
      state.branch = `访问 ${node.character} · 左 → 当前 → 中 → 右`;
      if (node.isWord) {
        state.outputWords.push(state.currentPrefix);
        state.result = `已输出 ${state.outputWords.length} / ${total} 个单词`;
        capture(`${id} 的 isWord=true，输出完整单词 ${state.currentPrefix}；随后遍历其中间子树，再返回处理右侧枝。`);
      } else {
        capture(`访问 ${id}，当前候选前缀为 ${state.currentPrefix}，但它不是完整单词终点；继续检查中间和右侧分支。`);
      }

      visit(node.center, prefix + node.character);
      visit(node.right, prefix);
    }

    visit(state.root, "");
    state.activeId = null;
    state.pathIds = [];
    state.currentPrefix = "";
    state.result = `字典序遍历完成，共 ${total} 个单词`;
    capture(`遍历完成，输出顺序为：${state.outputWords.join("、")}。`);
    return frames;
  }

  function buildClearFrames(base) {
    const frames = [];
    const state = prepareOperation(base, "clear", null);
    const count = getTreeInfo(base).nodes.length;
    const words = getWords(base).length;
    state.description = `准备清空 ${count} 个字符节点和 ${words} 个完整单词；此操作可以通过“撤销操作”恢复。`;
    frames.push(cloneFrame(state));

    state.root = null;
    state.nodes = {};
    state.remaining = "";
    state.result = `已清空 ${count} 个节点和 ${words} 个完整单词`;
    state.description = "root 已设为 null，所有字符节点、三路链接和终止标记已清除；点击“撤销操作”可恢复。";
    frames.push(cloneFrame(state));
    return frames;
  }

  function getLayout(frame) {
    const treeInfo = getTreeInfo(frame);
    const widths = new Map();
    const positions = new Map();
    let maximumY = ROOT_Y;

    function measure(id) {
      const node = frame.nodes[id];
      const childIds = DIRECTIONS.map(direction => node[direction]).filter(childId => childId !== null);
      let width = LEAF_WIDTH;
      if (childIds.length > 0) {
        const childrenWidth = childIds.reduce((sum, childId) => sum + measure(childId), 0)
          + (childIds.length - 1) * SIBLING_GAP;
        const sideOffset = childIds.length === 1 && node.center === null ? SIDE_BRANCH_OFFSET : 0;
        width = Math.max(LEAF_WIDTH, childrenWidth + sideOffset);
      }
      widths.set(id, width);
      return width;
    }

    function assign(id, left, depth) {
      const node = frame.nodes[id];
      const width = widths.get(id);
      const y = ROOT_Y + (depth - 1) * Y_GAP;
      maximumY = Math.max(maximumY, y);
      let childLeft = left;
      let centerPosition = null;
      if (node.center === null && node.left === null && node.right !== null) {
        childLeft += SIDE_BRANCH_OFFSET;
      }

      for (const direction of DIRECTIONS) {
        const childId = node[direction];
        if (childId === null) {
          continue;
        }
        assign(childId, childLeft, depth + 1);
        if (direction === "center") {
          centerPosition = positions.get(childId);
        }
        childLeft += widths.get(childId) + SIBLING_GAP;
      }

      let x = left + width / 2;
      if (centerPosition !== null) {
        x = centerPosition.x;
      } else if (node.left !== null && node.right === null) {
        x = left + width - LEAF_WIDTH / 2;
      } else if (node.right !== null && node.left === null) {
        x = left + LEAF_WIDTH / 2;
      }
      positions.set(id, { x, y });
    }

    let width = MIN_SVG_WIDTH;
    if (frame.root !== null) {
      const treeWidth = measure(frame.root) + HORIZONTAL_MARGIN * 2;
      width = Math.max(MIN_SVG_WIDTH, Math.ceil(treeWidth));
      assign(frame.root, (width - treeWidth) / 2 + HORIZONTAL_MARGIN, 1);
    }

    if (frame.pendingId !== null) {
      maximumY += Y_GAP;
      positions.set(frame.pendingId, { x: width / 2, y: maximumY });
    }

    return {
      ...treeInfo,
      pendingId: frame.pendingId,
      positions,
      width,
      svgHeight: Math.max(260, maximumY + 100)
    };
  }

  function renderWords(frame) {
    const words = getWords(frame);
    const outputWords = new Set(frame.outputWords);
    sequenceEmpty.hidden = words.length > 0;
    wordList.hidden = words.length === 0;

    const items = words.map(({ word, nodeId }, index) => {
      const item = document.createElement("li");
      item.className = "tst-word-item";
      item.dataset.nodeId = nodeId;
      item.classList.toggle("is-output", outputWords.has(word));
      item.classList.toggle("is-current", frame.activeId === nodeId);
      item.append(document.createTextNode(word));
      const idLabel = document.createElement("span");
      idLabel.textContent = nodeId;
      item.append(idLabel);
      const states = [outputWords.has(word) ? "已输出" : "未输出"];
      if (frame.activeId === nodeId) {
        states.push("当前节点");
      }
      item.setAttribute("aria-label", `第 ${index + 1} 个单词 ${word}，终点 ${nodeId}，${states.join("，")}`);
      return item;
    });
    wordList.replaceChildren(...items);
  }

  function parseTranslate(element) {
    const match = /translate\(\s*(-?[\d.]+)[\s,]+(-?[\d.]+)\s*\)/.exec(element.getAttribute("transform") || "");
    return match ? { x: Number(match[1]), y: Number(match[2]) } : null;
  }

  function renderTree(frame, animationController) {
    const frameSignature = JSON.stringify(frame);
    if (frameSignature === renderedFrameSignature) {
      return;
    }
    const previousLayout = treeConnection.captureLayout();
    const previousEdgeLabels = new Map();
    svg.querySelectorAll(".tst-edge-label").forEach(label => {
      const position = parseTranslate(label);
      if (position) {
        previousEdgeLabels.set(`${label.dataset.parentId}->${label.dataset.childId}`, position);
      }
    });
    renderedFrameSignature = frameSignature;
    treeConnection.cancelAnimation();
    const layout = getLayout(frame);
    const { nodes, positions, pendingId, width, svgHeight, height } = layout;
    const count = nodes.length;
    const renderIds = pendingId === null ? nodes.map(node => node.id) : [...nodes.map(node => node.id), pendingId];
    const connectingIds = new Set(frame.connectingIds);
    const movingConnectingNodeIds = new Set(frame.connectingIds.filter(id => previousLayout.nodes.has(id) && !motionPreference.matches));
    const layoutDuration = Math.max(240, 800 / animationController.speed);

    svg.setAttribute("viewBox", `0 0 ${width} ${svgHeight}`);
    svg.setAttribute("width", String(width));
    svg.setAttribute("height", String(svgHeight));

    const title = createSvgElement("title", { id: "tst-svg-title" },
      count === 0 ? "空三叉搜索树" : `三叉搜索树，${count} 个节点，${getWords(frame).length} 个完整单词，高度 ${height}`);
    const nodeDescription = nodes.map(node => {
      const children = DIRECTIONS.flatMap(direction => node[direction] === null
        ? []
        : [`${DIRECTION_NAMES[direction]}分支 ${DIRECTION_SYMBOLS[direction]} 指向 ${node[direction]}`]);
      return `${node.id} 的字符为 ${node.character}，isWord=${node.isWord}，父节点 ${node.parent || "null"}，${children.length ? children.join("，") : "没有子节点"}`;
    }).join("；");
    const pendingDescription = pendingId === null ? "" : `待接入新节点 ${pendingId}，字符 ${frame.nodes[pendingId].character}。`;
    const description = createSvgElement("desc", { id: "tst-svg-desc" }, count === 0
      ? `当前没有节点。插入英文单词后，将创建保存首字符的根节点。当前步骤：${frame.description}`
      : `根节点为 ${frame.root}。${nodeDescription}。${pendingDescription}左分支表示小于，中分支表示相等并消耗字符，右分支表示大于；箭头方向为父节点到子节点。当前步骤：${frame.description}`);
    svg.replaceChildren(title, description);
    svg.append(treeConnection.createMarkers());

    if (count === 0) {
      svg.append(createSvgElement("text", {
        x: width / 2,
        y: 112,
        class: "tst-empty-label"
      }, "空树：插入英文单词以创建首字符节点"));
      renderWords(frame);
      return 0;
    }

    const pathIds = new Set(frame.pathIds);
    const edgeGroup = createSvgElement("g", { "aria-hidden": "true" });
    const connections = [];
    const edgeMotions = [];
    const nodeMotions = [];
    for (const node of nodes) {
      for (const direction of DIRECTIONS) {
        const childId = node[direction];
        if (childId === null) {
          continue;
        }
        const parentPosition = positions.get(node.id);
        const childPosition = positions.get(childId);
        const edgeKey = `${node.id}->${childId}`;
        const previousEdge = previousLayout.edges.get(edgeKey);
        const isConnecting = connectingIds.has(childId);
        const isPath = pathIds.has(node.id) && pathIds.has(childId);
        const { edge, arrowhead, motion } = treeConnection.createEdge({
          parentId: node.id,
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
        edge.dataset.direction = direction;
        if (motion !== null) {
          edgeMotions.push(motion);
        }
        edgeGroup.append(edge);
        if (arrowhead !== null) {
          edgeGroup.append(arrowhead);
          connections.push({ edge, arrowhead });
        }

        const labelPosition = {
          x: (parentPosition.x + childPosition.x) / 2,
          y: (parentPosition.y + childPosition.y) / 2 - 7
        };
        const label = createSvgElement("text", {
          x: 0,
          y: 0,
          transform: `translate(${labelPosition.x} ${labelPosition.y})`,
          class: `tst-edge-label is-${direction}`,
          "data-parent-id": node.id,
          "data-child-id": childId,
          "data-direction": direction
        }, DIRECTION_SYMBOLS[direction]);
        const previousLabelPosition = previousEdgeLabels.get(edgeKey);
        if (!motionPreference.matches && previousLabelPosition
          && (previousLabelPosition.x !== labelPosition.x || previousLabelPosition.y !== labelPosition.y)) {
          nodeMotions.push({ element: label, from: previousLabelPosition, to: labelPosition });
        }
        edgeGroup.append(label);
      }
    }
    svg.append(edgeGroup);

    const rootPosition = positions.get(frame.root);
    const rootLabel = createSvgElement("text", {
      x: 0,
      y: 0,
      transform: `translate(${rootPosition.x} 12)`,
      class: "tst-root-label"
    }, "root");
    const previousRootPosition = previousLayout.rootPosition;
    if (!motionPreference.matches && previousRootPosition && previousRootPosition.x !== rootPosition.x) {
      nodeMotions.push({
        element: rootLabel,
        from: previousRootPosition,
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
      if (frame.replacementId === id) labels.push("接替节点");
      if (frame.foundId === id) labels.push(frame.operation === "find" ? "命中" : "已确认");
      if (frame.deleteId === id) labels.push("待清理");

      const classes = ["tst-node"];
      if (node.isWord) classes.push("is-word");
      if (pathIds.has(id)) classes.push("is-path");
      if (frame.activeId === id) classes.push("is-current");
      if (frame.newId === id) classes.push("is-new");
      if (frame.replacementId === id) classes.push("is-replacement");
      if (frame.foundId === id) classes.push("is-found");
      if (frame.deleteId === id) classes.push("is-delete");

      const group = createSvgElement("g", {
        transform: `translate(${position.x} ${position.y})`,
        class: classes.join(" "),
        "data-node-id": id,
        "data-character": node.character,
        "data-parent": node.parent || "",
        "data-is-word": String(node.isWord),
        "data-left": node.left || "",
        "data-center": node.center || "",
        "data-right": node.right || ""
      });
      const previousPosition = previousLayout.nodes.get(id);
      if (!motionPreference.matches && previousPosition
        && (previousPosition.x !== position.x || previousPosition.y !== position.y)) {
        nodeMotions.push({ element: group, from: previousPosition, to: position });
      }
      if (movingConnectingNodeIds.has(id)) {
        group.dataset.connectingNode = "true";
      }
      const children = DIRECTIONS.flatMap(direction => node[direction] === null
        ? []
        : [`${DIRECTION_SYMBOLS[direction]}:${node[direction]}`]);
      group.append(createSvgElement("title", {},
        `${id}，字符 ${node.character}，isWord=${node.isWord}，父节点 ${node.parent || "null"}，子分支 ${children.length ? children.join("、") : "无"}${labels.length ? `，${labels.join("、")}` : ""}`));
      group.append(createSvgElement("circle", { r: NODE_RADIUS, class: "tst-node-circle" }));
      group.append(createSvgElement("text", { y: 1, class: "tst-node-value" }, node.character));
      group.append(createSvgElement("text", { y: 45, class: "tst-node-id" }, id));
      if (node.isWord) {
        group.append(createSvgElement("text", { y: 60, class: "tst-node-terminal" }, "word"));
      }
      if (labels.length > 0) {
        group.append(createSvgElement("text", { y: -41, class: "tst-node-state" }, labels.join(" · ")));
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
    renderWords(frame);
    return animationDuration;
  }

  function updateOperationButtons(frame, animationController) {
    const isActive = animationController.isActive;
    const isFull = getTreeInfo(frame).nodes.length >= MAX_NODES;
    const isEmpty = frame.root === null;
    wordInput.disabled = isActive;
    insertButton.disabled = isActive || isFull;
    deleteButton.disabled = isActive;
    findButton.disabled = isActive;
    traverseButton.disabled = isActive || isEmpty;
    clearButton.disabled = isActive || isEmpty;
  }

  function renderTst(frame, animationController) {
    const currentFrame = frame || displayedFrame;
    const treeInfo = getTreeInfo(currentFrame);
    const animationDuration = renderTree(currentFrame, animationController);
    rootValue.value = currentFrame.root === null ? "null" : formatNode(currentFrame, currentFrame.root);
    nodeCount.value = String(treeInfo.nodes.length);
    wordCount.value = String(getWords(currentFrame).length);
    treeHeight.value = String(treeInfo.height);
    targetWord.value = currentFrame.target === null ? "—" : currentFrame.target;
    comparisonCount.value = String(currentFrame.comparisons);
    currentPrefix.value = currentFrame.root === null ? "—" : currentFrame.currentPrefix || "ε（空前缀）";
    remainingValue.value = currentFrame.target === null ? "—" : currentFrame.remaining || "∅（已耗尽）";
    branchValue.value = currentFrame.branch;
    currentNode.value = formatNode(currentFrame, currentFrame.activeId);
    resultValue.value = currentFrame.result;
    stepDescription.textContent = currentFrame.description;
    updateOperationButtons(currentFrame, animationController);
    return animationDuration;
  }

  function syncInput(frame) {
    if (frame.target !== null) {
      wordInput.value = frame.target;
    }
    wordInput.setCustomValidity("");
    wordInput.setAttribute("aria-invalid", "false");
  }

  const controller = new window.DSV.AnimationController({
    visualizationPanel: document.getElementById("visualization-panel"),
    canvasTarget: treeDemo,
    preferencePrefix: "tst",
    onRender: renderTst,
    onComplete(command) {
      displayedFrame = cloneFrame(command.frames[command.frames.length - 1]);
      syncInput(displayedFrame);
    },
    onRestore(before) {
      displayedFrame = cloneFrame(before);
      displayedFrame.description = "已恢复到此操作之前的三叉搜索树结构和状态。";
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
    wordInput.setCustomValidity(message);
    wordInput.setAttribute("aria-invalid", "true");
    wordInput.reportValidity();
    operationResult.dataset.tone = "error";
    operationResult.textContent = `输入无效：${message}`;
  }

  function readWord() {
    wordInput.setCustomValidity("");
    const value = wordInput.value;
    if (value.length === 0 || value.length > MAX_WORD_LENGTH || !/^[A-Za-z]+$/.test(value)) {
      showInputError(`请输入 1～${MAX_WORD_LENGTH} 个英文字母，不要包含空格、数字或其他符号。`);
      return null;
    }
    const word = value.toUpperCase();
    wordInput.value = word;
    wordInput.setAttribute("aria-invalid", "false");
    delete operationResult.dataset.tone;
    return word;
  }

  function startInsert() {
    const word = readWord();
    if (word === null) {
      return;
    }
    const currentCount = getTreeInfo(displayedFrame).nodes.length;
    const requiredCount = getRequiredNodeCount(displayedFrame, word);
    if (currentCount + requiredCount > MAX_NODES) {
      operationResult.dataset.tone = "error";
      operationResult.textContent = `插入 ${word} 需要新增 ${requiredCount} 个节点，将超过 ${MAX_NODES} 个节点的上限；本次未修改树。`;
      return;
    }
    beginCommand(`插入 ${word}`, buildInsertFrames(displayedFrame, word));
  }

  function startDelete() {
    const word = readWord();
    if (word !== null) {
      beginCommand(`删除 ${word}`, buildDeleteFrames(displayedFrame, word));
    }
  }

  function startFind() {
    const word = readWord();
    if (word !== null) {
      beginCommand(`查找 ${word}`, buildFindFrames(displayedFrame, word));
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
      beginCommand("字典序遍历", buildTraversalFrames(displayedFrame));
    }
  });

  clearButton.addEventListener("click", () => {
    if (!controller.isActive && displayedFrame.root !== null) {
      beginCommand("清空三叉搜索树", buildClearFrames(displayedFrame));
    }
  });

  form.addEventListener("invalid", event => {
    const message = `请输入 1～${MAX_WORD_LENGTH} 个英文字母，不要包含空格、数字或其他符号。`;
    event.target.setCustomValidity(message);
    event.target.setAttribute("aria-invalid", "true");
    operationResult.dataset.tone = "error";
    operationResult.textContent = `输入无效：${message}`;
  }, true);

  wordInput.addEventListener("input", () => {
    wordInput.setCustomValidity("");
    wordInput.setAttribute("aria-invalid", "false");
    delete operationResult.dataset.tone;
  });
})();
