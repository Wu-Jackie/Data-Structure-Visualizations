(() => {
  const ALPHABET_SIZE = 26;
  const MAX_WORD_LENGTH = 12;
  const MAX_NODES = 40;
  const NODE_RADIUS = 27;
  const LEAF_WIDTH = 64;
  const SIBLING_GAP = 16;
  const Y_GAP = 92;
  const MIN_SVG_WIDTH = 640;
  const HORIZONTAL_MARGIN = 40;
  const SVG_NAMESPACE = "http://www.w3.org/2000/svg";

  const treeDemo = document.querySelector(".visualization-demo");
  const form = document.getElementById("trie-form");
  const wordInput = document.getElementById("trie-word");
  const insertButton = document.getElementById("insert-button");
  const deleteButton = document.getElementById("delete-button");
  const findButton = document.getElementById("find-button");
  const traverseButton = document.getElementById("traverse-button");
  const clearButton = document.getElementById("clear-button");
  const operationResult = document.getElementById("operation-result");
  const svg = document.getElementById("trie-svg");
  const wordList = document.getElementById("trie-words");
  const sequenceEmpty = document.getElementById("trie-sequence-empty");
  const rootValue = document.getElementById("root-value");
  const nodeCount = document.getElementById("node-count");
  const wordCount = document.getElementById("word-count");
  const treeHeight = document.getElementById("tree-height");
  const targetWord = document.getElementById("target-word");
  const comparisonCount = document.getElementById("comparison-count");
  const currentPrefix = document.getElementById("current-prefix");
  const currentNode = document.getElementById("current-node");
  const resultValue = document.getElementById("result-value");
  const stepDescription = document.getElementById("step-description");
  const motionPreference = window.matchMedia("(prefers-reduced-motion: reduce)");

  const treeConnection = new window.DSV.TreeConnection({
    svg,
    prefix: "trie",
    nodeSelector: ".trie-node",
    rootLabelSelector: ".trie-root-label"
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
      foundId: null,
      deleteId: null,
      removedId: null,
      connectingId: null,
      currentPrefix: "",
      outputWords: [],
      comparisons: 0,
      result: "—",
      description
    };
  }

  function cloneFrame(frame) {
    return {
      ...frame,
      nodes: Object.fromEntries(Object.entries(frame.nodes).map(([id, node]) => [id, {
        ...node,
        children: [...node.children]
      }])),
      pathIds: [...frame.pathIds],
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
      foundId: null,
      deleteId: null,
      removedId: null,
      connectingId: null,
      currentPrefix: "",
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
      children: Array(ALPHABET_SIZE).fill(null),
      isWord: false
    };
  }

  function getCharacterIndex(character) {
    return character.charCodeAt(0) - 65;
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
      state.connectingId = null;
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
      for (const childId of node.children) {
        visit(childId, depth + 1);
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
      if (node.isWord) {
        words.push({ word: prefix, nodeId: id });
      }
      node.children.forEach((childId, index) => {
        if (childId !== null) {
          visit(childId, prefix + String.fromCharCode(65 + index));
        }
      });
    }

    visit(frame.root, "");
    return words;
  }

  function formatNode(frame, id) {
    const node = id === null ? null : frame.nodes[id];
    return node ? `${node.character || "ε"} (${id})` : "—";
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
      return word.length + 1;
    }
    let currentId = frame.root;
    for (let index = 0; index < word.length; index++) {
      const childId = frame.nodes[currentId].children[getCharacterIndex(word[index])];
      if (childId === null) {
        return word.length - index;
      }
      currentId = childId;
    }
    return 0;
  }

  function buildInsertFrames(base, target) {
    const frames = [];
    const state = prepareOperation(base, "insert", target);
    const capture = createCapture(state, frames);
    capture(`准备插入 ${target}：从根节点开始，逐字符复用已有分支或创建新节点。`);

    if (state.root === null) {
      const root = createNode("");
      state.nodes[root.id] = root;
      state.root = root.id;
      state.newId = root.id;
      state.activeId = root.id;
      capture(`树为空，创建根节点 ${root.id}；字符 ε 表示空前缀。`);
    }

    let currentId = state.root;
    for (let index = 0; index < target.length; index++) {
      const character = target[index];
      const characterIndex = getCharacterIndex(character);
      const parentId = currentId;
      state.newId = null;
      state.activeId = parentId;
      state.comparisons++;
      addPathId(state, parentId);
      capture(`在 ${parentId} 检查第 ${index + 1} 个字符 ${character}，对应分支下标 ${characterIndex}。`);

      let childId = state.nodes[parentId].children[characterIndex];
      if (childId === null) {
        const child = createNode(character);
        childId = child.id;
        state.nodes[childId] = child;
        state.newId = childId;
        state.activeId = childId;
        capture(`${parentId} 的 ${character} 分支为空，已创建新节点 ${childId}，等待接入。`);

        state.nodes[childId].parent = parentId;
        state.nodes[parentId].children[characterIndex] = childId;
        state.connectingId = childId;
        state.currentPrefix = target.slice(0, index + 1);
        addPathId(state, childId);
        capture(`将 ${childId} 接入 ${parentId} 的 ${character} 分支，当前前缀为 ${state.currentPrefix}。`);
      } else {
        state.currentPrefix = target.slice(0, index + 1);
        state.activeId = childId;
        addPathId(state, childId);
        capture(`${character} 分支已存在，复用节点 ${childId} 并前进到前缀 ${state.currentPrefix}。`);
      }
      currentId = childId;
    }

    state.activeId = currentId;
    state.currentPrefix = target;
    state.newId = null;
    if (state.nodes[currentId].isWord) {
      state.result = `${target} 已存在，前缀树保持不变`;
      capture(`到达 ${currentId}，其终止标记已经为 true，因此无需重复插入 ${target}。`);
    } else {
      state.nodes[currentId].isWord = true;
      state.result = `已插入 ${target}，终点为 ${currentId}`;
      capture(`到达 ${currentId}，将 isWord 设为 true，标记完整单词 ${target}。`);
    }
    return frames;
  }

  function buildFindFrames(base, target) {
    const frames = [];
    const state = prepareOperation(base, "find", target);
    const capture = createCapture(state, frames);
    capture(`准备查找 ${target}：只有字符路径和终点 isWord=true 同时满足才算命中。`);

    if (state.root === null) {
      state.result = `未找到 ${target}，当前为空树`;
      capture("root 为 null，没有可检查的字符分支，查找结束。");
      return frames;
    }

    let currentId = state.root;
    for (let index = 0; index < target.length; index++) {
      const character = target[index];
      const childId = state.nodes[currentId].children[getCharacterIndex(character)];
      state.activeId = currentId;
      state.currentPrefix = target.slice(0, index);
      state.comparisons++;
      addPathId(state, currentId);
      capture(`在 ${currentId} 检查字符 ${character}，当前已匹配前缀为 ${state.currentPrefix || "ε"}。`);

      if (childId === null) {
        state.result = `未找到 ${target}，前缀 ${target.slice(0, index + 1)} 不存在`;
        capture(`${currentId} 没有 ${character} 分支，路径中断，因此 ${target} 不在树中。`);
        return frames;
      }

      currentId = childId;
      state.activeId = currentId;
      state.currentPrefix = target.slice(0, index + 1);
      addPathId(state, currentId);
      capture(`${character} 分支存在，前进到 ${currentId}，已匹配前缀 ${state.currentPrefix}。`);
    }

    if (state.nodes[currentId].isWord) {
      state.foundId = currentId;
      state.result = `找到完整单词 ${target}，终点为 ${currentId}`;
      capture(`已到达字符串末尾，${currentId} 的 isWord=true，查找命中。`);
    } else {
      state.result = `未找到 ${target}：它只是已有单词的前缀`;
      capture(`已到达 ${currentId}，但 isWord=false；路径存在不代表完整单词存在。`);
    }
    return frames;
  }

  function buildDeleteFrames(base, target) {
    const frames = [];
    const state = prepareOperation(base, "delete", target);
    const capture = createCapture(state, frames);
    capture(`准备删除 ${target}：先确认完整单词存在，再取消终止标记并清理无用节点。`);

    if (state.root === null) {
      state.result = `未找到 ${target}，空树无需删除`;
      capture("root 为 null，没有可删除的单词，树保持为空。");
      return frames;
    }

    let currentId = state.root;
    for (let index = 0; index < target.length; index++) {
      const character = target[index];
      const childId = state.nodes[currentId].children[getCharacterIndex(character)];
      state.activeId = currentId;
      state.currentPrefix = target.slice(0, index);
      state.comparisons++;
      addPathId(state, currentId);
      capture(`在 ${currentId} 检查待删除单词的字符 ${character}。`);

      if (childId === null) {
        state.result = `未找到 ${target}，树保持不变`;
        capture(`${currentId} 没有 ${character} 分支，无法删除不存在的单词。`);
        return frames;
      }

      currentId = childId;
      state.activeId = currentId;
      state.currentPrefix = target.slice(0, index + 1);
      addPathId(state, currentId);
      capture(`沿 ${character} 分支到达 ${currentId}，当前前缀为 ${state.currentPrefix}。`);
    }

    if (!state.nodes[currentId].isWord) {
      state.result = `未找到完整单词 ${target}，树保持不变`;
      capture(`${currentId} 的 isWord=false，${target} 只是已有单词的前缀，不能按完整单词删除。`);
      return frames;
    }

    const targetId = currentId;
    state.foundId = targetId;
    capture(`到达 ${targetId} 且 isWord=true，确认完整单词 ${target} 存在。`);
    state.foundId = null;
    state.deleteId = targetId;
    state.nodes[targetId].isWord = false;
    capture(`将 ${targetId} 的 isWord 设为 false；其他以其为前缀的单词不受影响。`);

    let removedCount = 0;
    while (currentId !== null) {
      const node = state.nodes[currentId];
      const hasChildren = node.children.some(childId => childId !== null);
      if (node.isWord || hasChildren) {
        break;
      }

      const parentId = node.parent;
      state.activeId = currentId;
      state.deleteId = currentId;
      capture(`${currentId} 既不是其他单词的终点，也没有子节点，可以安全移除。`);

      if (parentId === null) {
        state.root = null;
      } else {
        state.nodes[parentId].children[getCharacterIndex(node.character)] = null;
      }
      delete state.nodes[currentId];
      state.removedId = currentId;
      state.deleteId = null;
      state.pathIds = state.pathIds.filter(id => id !== currentId);
      state.currentPrefix = state.currentPrefix.slice(0, -1);
      state.activeId = parentId;
      removedCount++;
      capture(`已移除节点 ${currentId} 及其父链接，继续向上检查 ${parentId || "root"}。`);
      currentId = parentId;
    }

    state.deleteId = null;
    state.activeId = currentId;
    state.result = `已删除 ${target}，清理 ${removedCount} 个无用节点`;
    capture(currentId === null
      ? `删除完成，树中已没有字符节点，root 设为 null；共清理 ${removedCount} 个节点。`
      : `删除完成，保留 ${currentId}，因为它仍是其他单词的终点或仍拥有子节点；共清理 ${removedCount} 个节点。`);
    return frames;
  }

  function buildTraversalFrames(base) {
    const frames = [];
    const state = prepareOperation(base, "traverse", null);
    const capture = createCapture(state, frames);
    const total = getWords(base).length;
    capture("字典序遍历采用深度优先搜索，并始终按照 A～Z 的顺序访问分支。");

    function visit(id, prefix) {
      if (id === null) {
        return;
      }
      const node = state.nodes[id];
      state.activeId = id;
      state.currentPrefix = prefix;
      state.pathIds.push(id);

      if (node.isWord) {
        state.outputWords.push(prefix);
        state.result = `已输出 ${state.outputWords.length} / ${total} 个单词`;
        capture(`${id} 的 isWord=true，输出完整单词 ${prefix}；随后继续检查后续分支。`);
      } else {
        capture(`访问 ${id}，当前前缀为 ${prefix || "ε"}；它不是完整单词终点，继续按 A～Z 检查分支。`);
      }

      node.children.forEach((childId, index) => {
        if (childId !== null) {
          visit(childId, prefix + String.fromCharCode(65 + index));
        }
      });
      state.pathIds.pop();
    }

    visit(state.root, "");
    state.activeId = null;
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
    state.description = `准备清空 ${count} 个节点和 ${words} 个完整单词；此操作可以通过“撤销操作”恢复。`;
    frames.push(cloneFrame(state));

    state.root = null;
    state.nodes = {};
    state.result = `已清空 ${count} 个节点和 ${words} 个完整单词`;
    state.description = "root 已设为 null，所有字符分支和终止标记已清除；点击“撤销操作”可恢复。";
    frames.push(cloneFrame(state));
    return frames;
  }

  function getLayout(frame) {
    const treeInfo = getTreeInfo(frame);
    const widths = new Map();
    const positions = new Map();
    let maximumY = 64;

    function measure(id) {
      const node = frame.nodes[id];
      const childIds = node.children.filter(childId => childId !== null);
      const width = childIds.length === 0
        ? LEAF_WIDTH
        : Math.max(LEAF_WIDTH, childIds.reduce((sum, childId) => sum + measure(childId), 0)
          + (childIds.length - 1) * SIBLING_GAP);
      widths.set(id, width);
      return width;
    }

    function assign(id, left, depth) {
      const node = frame.nodes[id];
      const width = widths.get(id);
      const y = 64 + (depth - 1) * Y_GAP;
      maximumY = Math.max(maximumY, y);
      positions.set(id, { x: left + width / 2, y });
      let childLeft = left;
      for (const childId of node.children) {
        if (childId === null) {
          continue;
        }
        assign(childId, childLeft, depth + 1);
        childLeft += widths.get(childId) + SIBLING_GAP;
      }
    }

    let width = MIN_SVG_WIDTH;
    if (frame.root !== null) {
      const treeWidth = measure(frame.root) + HORIZONTAL_MARGIN * 2;
      width = Math.max(MIN_SVG_WIDTH, Math.ceil(treeWidth));
      assign(frame.root, (width - treeWidth) / 2 + HORIZONTAL_MARGIN, 1);
    }

    const pendingId = frame.operation === "insert"
      && frame.newId !== null
      && frame.nodes[frame.newId]
      && frame.root !== frame.newId
      && frame.nodes[frame.newId].parent === null
      ? frame.newId
      : null;
    if (pendingId !== null) {
      maximumY += Y_GAP;
      positions.set(pendingId, { x: width / 2, y: maximumY });
    }

    return {
      ...treeInfo,
      pendingId,
      positions,
      width,
      svgHeight: Math.max(240, maximumY + 96)
    };
  }

  function renderWords(frame) {
    const words = getWords(frame);
    const outputWords = new Set(frame.outputWords);
    sequenceEmpty.hidden = words.length > 0;
    wordList.hidden = words.length === 0;

    const items = words.map(({ word, nodeId }, index) => {
      const item = document.createElement("li");
      item.className = "trie-word-item";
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

  function renderTree(frame, animationController) {
    const frameSignature = JSON.stringify(frame);
    if (frameSignature === renderedFrameSignature) {
      return;
    }
    const previousLayout = treeConnection.captureLayout();
    renderedFrameSignature = frameSignature;
    treeConnection.cancelAnimation();
    const layout = getLayout(frame);
    const { nodes, positions, pendingId, width, svgHeight, height } = layout;
    const count = nodes.length;
    const renderIds = pendingId === null ? nodes.map(node => node.id) : [...nodes.map(node => node.id), pendingId];
    const movingNewNodeId = frame.connectingId !== null
      && previousLayout.nodes.has(frame.connectingId)
      && !motionPreference.matches
      ? frame.connectingId
      : null;
    const layoutDuration = Math.max(240, 800 / animationController.speed);

    svg.setAttribute("viewBox", `0 0 ${width} ${svgHeight}`);
    svg.setAttribute("width", String(width));
    svg.setAttribute("height", String(svgHeight));

    const title = createSvgElement("title", { id: "trie-svg-title" },
      count === 0 ? "空前缀树" : `前缀树，${count} 个节点，${getWords(frame).length} 个完整单词，高度 ${height}`);
    const nodeDescription = nodes.map(node => {
      const children = node.children.flatMap((childId, index) => childId === null
        ? []
        : [`${String.fromCharCode(65 + index)} 分支指向 ${childId}`]);
      return `${node.id} 的字符为 ${node.character || "ε"}，isWord=${node.isWord}，父节点 ${node.parent || "null"}，${children.length ? children.join("，") : "没有子节点"}`;
    }).join("；");
    const pendingDescription = pendingId === null ? "" : `待接入新节点 ${pendingId}，字符 ${frame.nodes[pendingId].character}。`;
    const description = createSvgElement("desc", { id: "trie-svg-desc" }, count === 0
      ? `当前没有节点。插入英文单词后，将创建根节点和逐字符连接的路径。当前步骤：${frame.description}`
      : `根节点为 ${frame.root}，ε 表示空前缀。${nodeDescription}。${pendingDescription}箭头方向为父节点到子节点。当前步骤：${frame.description}`);
    svg.replaceChildren(title, description);
    svg.append(treeConnection.createMarkers());

    if (count === 0) {
      svg.append(createSvgElement("text", {
        x: width / 2,
        y: 104,
        class: "trie-empty-label"
      }, "空树：插入英文单词以创建根节点和字符路径"));
      renderWords(frame);
      return 0;
    }

    const pathIds = new Set(frame.pathIds);
    const edgeGroup = createSvgElement("g", { "aria-hidden": "true" });
    const connections = [];
    const edgeMotions = [];
    for (const node of nodes) {
      for (const childId of node.children) {
        if (childId === null) {
          continue;
        }
        const parentPosition = positions.get(node.id);
        const childPosition = positions.get(childId);
        const previousEdge = previousLayout.edges.get(`${node.id}->${childId}`);
        const isConnecting = childId === frame.connectingId;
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
      class: "trie-root-label"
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
      if (frame.operation === "find" && frame.foundId === id) labels.push("命中");
      if (frame.deleteId === id) labels.push("待清理");

      const classes = ["trie-node"];
      if (node.isWord) classes.push("is-word");
      if (pathIds.has(id)) classes.push("is-path");
      if (frame.activeId === id) classes.push("is-current");
      if (frame.newId === id) classes.push("is-new");
      if (frame.operation === "find" && frame.foundId === id) classes.push("is-found");
      if (frame.deleteId === id) classes.push("is-delete");

      const group = createSvgElement("g", {
        transform: `translate(${position.x} ${position.y})`,
        class: classes.join(" "),
        "data-node-id": id,
        "data-character": node.character || "ε",
        "data-parent": node.parent || "",
        "data-is-word": String(node.isWord)
      });
      const previousPosition = previousLayout.nodes.get(id);
      if (!motionPreference.matches && previousPosition
        && (previousPosition.x !== position.x || previousPosition.y !== position.y)) {
        nodeMotions.push({ element: group, from: previousPosition, to: position });
      }
      if (id === movingNewNodeId) {
        group.dataset.connectingNode = "true";
      }
      const children = node.children.flatMap((childId, index) => childId === null
        ? []
        : [`${String.fromCharCode(65 + index)}:${childId}`]);
      group.append(createSvgElement("title", {},
        `${id}，字符 ${node.character || "ε"}，isWord=${node.isWord}，父节点 ${node.parent || "null"}，子分支 ${children.length ? children.join("、") : "无"}${labels.length ? `，${labels.join("、")}` : ""}`));
      group.append(createSvgElement("circle", { r: NODE_RADIUS, class: "trie-node-circle" }));
      group.append(createSvgElement("text", { y: 1, class: "trie-node-value" }, node.character || "ε"));
      group.append(createSvgElement("text", { y: 43, class: "trie-node-id" }, id));
      if (node.isWord) {
        group.append(createSvgElement("text", { y: 58, class: "trie-node-terminal" }, "word"));
      }
      if (labels.length > 0) {
        group.append(createSvgElement("text", { y: -39, class: "trie-node-state" }, labels.join(" · ")));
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

  function renderTrie(frame, animationController) {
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
    preferencePrefix: "trie",
    onRender: renderTrie,
    onComplete(command) {
      displayedFrame = cloneFrame(command.frames[command.frames.length - 1]);
      syncInput(displayedFrame);
    },
    onRestore(before) {
      displayedFrame = cloneFrame(before);
      displayedFrame.description = "已恢复到此操作之前的前缀树结构和状态。";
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
      beginCommand("清空前缀树", buildClearFrames(displayedFrame));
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
