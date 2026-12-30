(() => {
  const ALPHABET_SIZE = 26;
  const MAX_WORD_LENGTH = 12;
  const MAX_NODES = 40;
  const NODE_RADIUS = 48;
  const LEAF_WIDTH = 112;
  const SIBLING_GAP = 20;
  const Y_GAP = 132;
  const ROOT_Y = 76;
  const MIN_SVG_WIDTH = 640;
  const HORIZONTAL_MARGIN = 56;
  const SVG_NAMESPACE = "http://www.w3.org/2000/svg";

  const treeDemo = document.querySelector(".visualization-demo");
  const form = document.getElementById("radix-form");
  const wordInput = document.getElementById("radix-word");
  const insertButton = document.getElementById("insert-button");
  const deleteButton = document.getElementById("delete-button");
  const findButton = document.getElementById("find-button");
  const traverseButton = document.getElementById("traverse-button");
  const clearButton = document.getElementById("clear-button");
  const operationResult = document.getElementById("operation-result");
  const svg = document.getElementById("radix-svg");
  const wordList = document.getElementById("radix-words");
  const sequenceEmpty = document.getElementById("radix-sequence-empty");
  const rootValue = document.getElementById("root-value");
  const nodeCount = document.getElementById("node-count");
  const wordCount = document.getElementById("word-count");
  const treeHeight = document.getElementById("tree-height");
  const targetWord = document.getElementById("target-word");
  const comparisonCount = document.getElementById("comparison-count");
  const currentPrefix = document.getElementById("current-prefix");
  const remainingValue = document.getElementById("remaining-value");
  const matchLength = document.getElementById("match-length");
  const currentNode = document.getElementById("current-node");
  const resultValue = document.getElementById("result-value");
  const stepDescription = document.getElementById("step-description");
  const motionPreference = window.matchMedia("(prefers-reduced-motion: reduce)");

  const treeConnection = new window.DSV.TreeConnection({
    svg,
    prefix: "radix",
    nodeSelector: ".radix-node",
    rootLabelSelector: ".radix-root-label"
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
      removedId: null,
      connectingIds: [],
      currentPrefix: "",
      remaining: "",
      matchLength: 0,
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
      removedId: null,
      connectingIds: [],
      currentPrefix: "",
      remaining: target || "",
      matchLength: 0,
      outputWords: [],
      comparisons: 0,
      result: "—"
    });
    return state;
  }

  function createNode(label, parent = null, isWord = false) {
    return {
      id: `N${nextNodeId++}`,
      label,
      parent,
      children: Array(ALPHABET_SIZE).fill(null),
      isWord
    };
  }

  function getCharacterIndex(character) {
    return character.charCodeAt(0) - 65;
  }

  function commonPrefixLength(left, right) {
    const limit = Math.min(left.length, right.length);
    let index = 0;
    while (index < limit && left[index] === right[index]) {
      index++;
    }
    return index;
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
      const nextPrefix = prefix + node.label;
      if (node.isWord) {
        words.push({ word: nextPrefix, nodeId: id });
      }
      node.children.forEach((childId, index) => {
        if (childId !== null) {
          visit(childId, nextPrefix);
        }
      });
    }

    visit(frame.root, "");
    return words;
  }

  function getNodePrefix(frame, id) {
    const labels = [];
    let currentId = id;
    while (currentId !== null) {
      const node = frame.nodes[currentId];
      labels.push(node.label);
      currentId = node.parent;
    }
    return labels.reverse().join("");
  }

  function formatNode(frame, id) {
    const node = id === null ? null : frame.nodes[id];
    return node ? `${node.label || "ε"} (${id})` : "—";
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

  function captureComparisons(state, node, remaining, prefix, capture) {
    const limit = Math.min(node.label.length, remaining.length);
    state.activeId = node.id;
    state.remaining = remaining;
    state.matchLength = 0;
    addPathId(state, node.id);

    if (limit === 0) {
      state.currentPrefix = prefix;
      capture(`${node.id} 的标签为 ${node.label || "ε"}，本轮无需逐字符比较，直接按剩余字符串的首字符选择分支。`);
      return 0;
    }

    for (let index = 0; index < limit; index++) {
      const matches = node.label[index] === remaining[index];
      state.comparisons++;
      state.matchLength = matches ? index + 1 : index;
      state.currentPrefix = prefix + node.label.slice(0, state.matchLength);
      capture(matches
        ? `比较 ${node.id} 的第 ${index + 1} 个字符：${node.label[index]} 与 ${remaining[index]} 相同，公共前缀增加到 ${state.matchLength}。`
        : `比较 ${node.id} 的第 ${index + 1} 个字符：${node.label[index]} 与 ${remaining[index]} 不同，公共前缀停在 ${state.matchLength}。`);
      if (!matches) {
        return index;
      }
    }

    state.matchLength = limit;
    state.currentPrefix = prefix + node.label.slice(0, limit);
    capture(`本轮比较结束，${node.id} 与剩余字符串 ${remaining} 的最长公共前缀为 ${node.label.slice(0, limit) || "ε"}，长度 ${limit}。`);
    return limit;
  }

  function getRequiredNodeCount(frame, word) {
    if (frame.root === null) {
      return 1;
    }
    let currentId = frame.root;
    let remaining = word;
    while (currentId !== null) {
      const node = frame.nodes[currentId];
      const common = commonPrefixLength(node.label, remaining);
      if (common < node.label.length) {
        return remaining.length === common ? 1 : 2;
      }
      if (remaining.length === node.label.length) {
        return 0;
      }
      remaining = remaining.slice(node.label.length);
      const childId = node.children[getCharacterIndex(remaining[0])];
      if (childId === null) {
        return 1;
      }
      currentId = childId;
    }
    return 0;
  }

  function appendLeaf(state, parentId, suffix, basePrefix, capture) {
    const child = createNode(suffix);
    state.nodes[child.id] = child;
    state.newId = child.id;
    state.pendingId = child.id;
    state.activeId = child.id;
    state.remaining = suffix;
    state.matchLength = 0;
    capture(`${parentId} 没有所需分支，创建保存 ${suffix} 的新节点 ${child.id}，等待接入。`);

    child.parent = parentId;
    state.nodes[parentId].children[getCharacterIndex(suffix[0])] = child.id;
    state.pendingId = null;
    state.activeId = child.id;
    state.connectingIds = [child.id];
    state.currentPrefix = basePrefix + suffix;
    addPathId(state, child.id);
    capture(`将 ${child.id} 接入 ${parentId} 的 ${suffix[0]} 分支，新边从父节点向子节点展开。`);

    child.isWord = true;
    state.newId = null;
    state.remaining = "";
    state.result = `已插入 ${state.target}，终点为 ${child.id}`;
    capture(`${child.id} 的 isWord 设为 true，完整单词 ${state.target} 插入完成。`);
  }

  function buildInsertFrames(base, target) {
    const frames = [];
    const state = prepareOperation(base, "insert", target);
    const capture = createCapture(state, frames);
    capture(`准备插入 ${target}：逐节点寻找最长公共前缀，必要时分裂已有字符串片段。`);

    if (state.root === null) {
      const root = createNode(target, null, true);
      state.nodes[root.id] = root;
      state.root = root.id;
      state.newId = root.id;
      state.activeId = root.id;
      state.currentPrefix = target;
      state.remaining = "";
      state.matchLength = target.length;
      state.result = `已插入 ${target}，根节点为 ${root.id}`;
      capture(`树为空，创建保存完整单词 ${target} 的根节点 ${root.id}，并设 isWord=true。`);
      return frames;
    }

    let currentId = state.root;
    let remaining = target;
    let prefix = "";
    while (currentId !== null) {
      const node = state.nodes[currentId];
      state.newId = null;
      state.pendingId = null;
      const common = captureComparisons(state, node, remaining, prefix, capture);

      if (common < node.label.length) {
        const parentId = node.parent;
        const originalLabel = node.label;
        const split = createNode(originalLabel.slice(0, common));
        state.nodes[split.id] = split;
        state.newId = split.id;
        state.pendingId = split.id;
        state.activeId = split.id;
        capture(`公共前缀在 ${originalLabel} 内部结束，创建分裂节点 ${split.id}（${split.label || "ε"}），等待替换原连接。`);

        split.parent = parentId;
        if (parentId === null) {
          state.root = split.id;
        } else {
          state.nodes[parentId].children[getCharacterIndex(originalLabel[0])] = split.id;
        }
        node.label = originalLabel.slice(common);
        node.parent = split.id;
        split.children[getCharacterIndex(node.label[0])] = node.id;
        state.pendingId = null;
        state.activeId = split.id;
        state.connectingIds = parentId === null ? [node.id] : [split.id, node.id];
        state.currentPrefix = prefix + split.label;
        addPathId(state, split.id);
        addPathId(state, node.id);
        capture(`${originalLabel} 分裂为 ${split.label || "ε"} 和 ${node.label}：${split.id} 成为 ${node.id} 的父节点。`);

        if (remaining.length === common) {
          split.isWord = true;
          state.newId = null;
          state.remaining = "";
          state.result = `已插入 ${target}，分裂节点 ${split.id} 成为终点`;
          capture(`目标字符串恰好结束于公共前缀，将 ${split.id} 的 isWord 设为 true，不再创建额外叶节点。`);
          return frames;
        }

        const suffix = remaining.slice(common);
        appendLeaf(state, split.id, suffix, prefix + split.label, capture);
        return frames;
      }

      if (remaining.length === node.label.length) {
        state.activeId = currentId;
        state.remaining = "";
        state.currentPrefix = target;
        state.newId = null;
        if (node.isWord) {
          state.result = `${target} 已存在，基数树保持不变`;
          capture(`${currentId} 已完整匹配 ${target}，且 isWord 已经为 true，无需重复插入。`);
        } else {
          node.isWord = true;
          state.result = `已插入 ${target}，终点为 ${currentId}`;
          capture(`${currentId} 完整匹配目标字符串，将 isWord 设为 true，复用已有内部节点。`);
        }
        return frames;
      }

      const suffix = remaining.slice(node.label.length);
      const childId = node.children[getCharacterIndex(suffix[0])];
      prefix += node.label;
      if (childId === null) {
        appendLeaf(state, currentId, suffix, prefix, capture);
        return frames;
      }

      state.remaining = suffix;
      state.currentPrefix = prefix;
      capture(`${currentId} 的标签已完整匹配，沿 ${suffix[0]} 分支前进到 ${childId}，继续比较剩余字符串 ${suffix}。`);
      currentId = childId;
      remaining = suffix;
    }
    return frames;
  }

  function buildFindFrames(base, target) {
    const frames = [];
    const state = prepareOperation(base, "find", target);
    const capture = createCapture(state, frames);
    capture(`准备查找 ${target}：完整匹配路径上的字符串片段，并确认终点 isWord=true。`);

    if (state.root === null) {
      state.result = `未找到 ${target}，当前为空树`;
      capture("root 为 null，没有可比较的字符串节点，查找结束。");
      return frames;
    }

    let currentId = state.root;
    let remaining = target;
    let prefix = "";
    while (currentId !== null) {
      const node = state.nodes[currentId];
      const common = captureComparisons(state, node, remaining, prefix, capture);
      if (common < node.label.length) {
        if (remaining.length === common) {
          state.result = `未找到 ${target}：它结束于节点 ${currentId} 的字符串内部`;
          capture(`目标字符串已耗尽，但 ${currentId} 仍有后缀 ${node.label.slice(common)}；${target} 不是已存储的完整单词。`);
        } else {
          state.result = `未找到 ${target}，字符在第 ${common + 1} 个位置失配`;
          capture(`${node.label} 与剩余字符串 ${remaining} 发生失配，无法沿当前路径找到 ${target}。`);
        }
        return frames;
      }

      if (remaining.length === node.label.length) {
        state.remaining = "";
        if (node.isWord) {
          state.foundId = currentId;
          state.result = `找到完整单词 ${target}，终点为 ${currentId}`;
          capture(`${currentId} 的标签完整匹配且 isWord=true，查找命中。`);
        } else {
          state.result = `未找到 ${target}：路径存在，但 ${currentId} 不是完整单词终点`;
          capture(`${currentId} 的标签完整匹配，但 isWord=false；该路径仅用于连接其他单词。`);
        }
        return frames;
      }

      const suffix = remaining.slice(node.label.length);
      const childId = node.children[getCharacterIndex(suffix[0])];
      prefix += node.label;
      if (childId === null) {
        state.result = `未找到 ${target}，前缀 ${prefix + suffix[0]} 没有对应分支`;
        capture(`${currentId} 没有 ${suffix[0]} 分支，查找路径中断。`);
        return frames;
      }

      state.currentPrefix = prefix;
      state.remaining = suffix;
      capture(`完整匹配 ${node.label || "ε"}，沿 ${suffix[0]} 分支前进到 ${childId}，剩余字符串为 ${suffix}。`);
      currentId = childId;
      remaining = suffix;
    }
    return frames;
  }

  function buildDeleteFrames(base, target) {
    const frames = [];
    const state = prepareOperation(base, "delete", target);
    const capture = createCapture(state, frames);
    capture(`准备删除 ${target}：先确认完整单词，再取消终止标记并恢复路径压缩。`);

    if (state.root === null) {
      state.result = `未找到 ${target}，空树无需删除`;
      capture("root 为 null，没有可删除的单词，树保持为空。");
      return frames;
    }

    let currentId = state.root;
    let remaining = target;
    let prefix = "";
    let found = false;
    while (currentId !== null) {
      const node = state.nodes[currentId];
      const common = captureComparisons(state, node, remaining, prefix, capture);
      if (common < node.label.length) {
        state.result = `未找到完整单词 ${target}，树保持不变`;
        capture(remaining.length === common
          ? `目标结束于 ${currentId} 的字符串 ${node.label} 内部，没有对应的完整单词节点。`
          : `${node.label} 与剩余字符串 ${remaining} 失配，删除路径中断。`);
        return frames;
      }

      if (remaining.length === node.label.length) {
        state.remaining = "";
        if (!node.isWord) {
          state.result = `未找到完整单词 ${target}，树保持不变`;
          capture(`${currentId} 的 isWord=false；路径存在不代表完整单词存在，不能删除。`);
          return frames;
        }
        found = true;
        break;
      }

      const suffix = remaining.slice(node.label.length);
      const childId = node.children[getCharacterIndex(suffix[0])];
      prefix += node.label;
      if (childId === null) {
        state.result = `未找到 ${target}，树保持不变`;
        capture(`${currentId} 没有 ${suffix[0]} 分支，无法删除不存在的单词。`);
        return frames;
      }

      state.currentPrefix = prefix;
      state.remaining = suffix;
      capture(`沿 ${suffix[0]} 分支到达 ${childId}，继续确认剩余字符串 ${suffix}。`);
      currentId = childId;
      remaining = suffix;
    }

    if (!found) {
      return frames;
    }

    const targetId = currentId;
    state.foundId = targetId;
    capture(`确认 ${targetId} 保存完整单词 ${target}，且 isWord=true。`);
    state.foundId = null;
    state.deleteId = targetId;
    state.nodes[targetId].isWord = false;
    capture(`将 ${targetId} 的 isWord 设为 false；以它为前缀的其他单词保持不变。`);
    state.matchLength = 0;

    let removedCount = 0;
    let mergedCount = 0;
    while (currentId !== null) {
      const node = state.nodes[currentId];
      const childIds = node.children.filter(childId => childId !== null);
      if (!node.isWord && childIds.length === 0) {
        const parentId = node.parent;
        state.activeId = currentId;
        state.deleteId = currentId;
        capture(`${currentId} 已成为非终止叶节点，可以安全移除。`);

        if (parentId === null) {
          state.root = null;
        } else {
          state.nodes[parentId].children[getCharacterIndex(node.label[0])] = null;
        }
        delete state.nodes[currentId];
        state.removedId = currentId;
        state.pathIds = state.pathIds.filter(id => id !== currentId);
        state.deleteId = null;
        state.activeId = parentId;
        state.currentPrefix = parentId === null ? "" : getNodePrefix(state, parentId);
        removedCount++;
        capture(`已移除 ${currentId}，继续检查父节点 ${parentId || "root"} 是否需要进一步压缩。`);
        currentId = parentId;
        continue;
      }

      if (!node.isWord && childIds.length === 1) {
        const parentId = node.parent;
        const childId = childIds[0];
        const child = state.nodes[childId];
        const oldLabel = child.label;
        state.activeId = currentId;
        state.deleteId = currentId;
        capture(`${currentId} 非终止且只有一个子节点，准备把 ${node.label || "ε"} 与 ${child.label} 合并。`);

        child.label = node.label + child.label;
        child.parent = parentId;
        if (parentId === null) {
          state.root = childId;
        } else {
          state.nodes[parentId].children[getCharacterIndex(node.label[0])] = childId;
        }
        delete state.nodes[currentId];
        state.removedId = currentId;
        state.pathIds = state.pathIds.filter(id => id !== currentId);
        addPathId(state, childId);
        state.deleteId = null;
        state.activeId = childId;
        state.connectingIds = parentId === null ? [] : [childId];
        state.currentPrefix = getNodePrefix(state, childId);
        mergedCount++;
        capture(`${oldLabel} 与父片段合并为 ${child.label}，由 ${childId} 接替原位置并恢复路径压缩。`);
        currentId = childId;
      }
      break;
    }

    state.deleteId = null;
    state.activeId = currentId;
    state.remaining = "";
    state.matchLength = 0;
    state.currentPrefix = currentId === null ? "" : getNodePrefix(state, currentId);
    state.result = `已删除 ${target}，移除 ${removedCount} 个节点，合并 ${mergedCount} 个节点`;
    capture(currentId === null
      ? `删除完成，root 设为 null；共移除 ${removedCount} 个节点。`
      : `删除与路径压缩检查完成：移除 ${removedCount} 个节点，合并 ${mergedCount} 个节点，保留其余有效分支。`);
    return frames;
  }

  function buildTraversalFrames(base) {
    const frames = [];
    const state = prepareOperation(base, "traverse", null);
    const capture = createCapture(state, frames);
    const total = getWords(base).length;
    capture("字典序遍历采用深度优先搜索；经过节点时拼接其字符串片段，子分支始终按 A～Z 顺序访问。");

    function visit(id, prefix) {
      if (id === null) {
        return;
      }
      const node = state.nodes[id];
      const nextPrefix = prefix + node.label;
      state.activeId = id;
      state.currentPrefix = nextPrefix;
      state.remaining = "";
      state.pathIds.push(id);

      if (node.isWord) {
        state.outputWords.push(nextPrefix);
        state.result = `已输出 ${state.outputWords.length} / ${total} 个单词`;
        capture(`${id} 的 isWord=true，拼接路径片段后输出完整单词 ${nextPrefix}。`);
      } else {
        capture(`访问 ${id}，拼接标签 ${node.label || "ε"} 后得到前缀 ${nextPrefix || "ε"}；继续按 A～Z 检查分支。`);
      }

      node.children.forEach((childId, index) => {
        if (childId !== null) {
          visit(childId, nextPrefix);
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
    state.remaining = "";
    state.result = `已清空 ${count} 个节点和 ${words} 个完整单词`;
    state.description = "root 已设为 null，所有字符串片段、分支和终止标记已清除；点击“撤销操作”可恢复。";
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
      const y = ROOT_Y + (depth - 1) * Y_GAP;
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

    if (frame.pendingId !== null) {
      maximumY += Y_GAP;
      positions.set(frame.pendingId, { x: width / 2, y: maximumY });
    }

    return {
      ...treeInfo,
      pendingId: frame.pendingId,
      positions,
      width,
      svgHeight: Math.max(260, maximumY + 110)
    };
  }

  function renderWords(frame) {
    const words = getWords(frame);
    const outputWords = new Set(frame.outputWords);
    sequenceEmpty.hidden = words.length > 0;
    wordList.hidden = words.length === 0;

    const items = words.map(({ word, nodeId }, index) => {
      const item = document.createElement("li");
      item.className = "radix-word-item";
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

  function getNodeFontSize(label) {
    if (label.length <= 5) {
      return 18;
    }
    if (label.length <= 8) {
      return 15;
    }
    return 12;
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
    const connectingIds = new Set(frame.connectingIds);
    const movingConnectingNodeIds = new Set(frame.connectingIds.filter(id => previousLayout.nodes.has(id) && !motionPreference.matches));
    const layoutDuration = Math.max(240, 800 / animationController.speed);

    svg.setAttribute("viewBox", `0 0 ${width} ${svgHeight}`);
    svg.setAttribute("width", String(width));
    svg.setAttribute("height", String(svgHeight));

    const title = createSvgElement("title", { id: "radix-svg-title" },
      count === 0 ? "空基数树" : `基数树，${count} 个节点，${getWords(frame).length} 个完整单词，高度 ${height}`);
    const nodeDescription = nodes.map(node => {
      const children = node.children.flatMap((childId, index) => childId === null
        ? []
        : [`${String.fromCharCode(65 + index)} 分支指向 ${childId}`]);
      return `${node.id} 的字符串片段为 ${node.label || "ε"}，isWord=${node.isWord}，父节点 ${node.parent || "null"}，${children.length ? children.join("，") : "没有子节点"}`;
    }).join("；");
    const pendingDescription = pendingId === null ? "" : `待接入新节点 ${pendingId}，字符串片段 ${frame.nodes[pendingId].label || "ε"}。`;
    const description = createSvgElement("desc", { id: "radix-svg-desc" }, count === 0
      ? `当前没有节点。插入英文单词后，将创建保存完整字符串的根节点。当前步骤：${frame.description}`
      : `根节点为 ${frame.root}。${nodeDescription}。${pendingDescription}箭头方向为父节点到子节点。当前步骤：${frame.description}`);
    svg.replaceChildren(title, description);
    svg.append(treeConnection.createMarkers());

    if (count === 0) {
      svg.append(createSvgElement("text", {
        x: width / 2,
        y: 112,
        class: "radix-empty-label"
      }, "空树：插入英文单词以创建字符串节点"));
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
      class: "radix-root-label"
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
      if (frame.activeId === id && frame.matchLength > 0) labels.push(`匹配 ${frame.matchLength}`);

      const classes = ["radix-node"];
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
        "data-label": node.label,
        "data-parent": node.parent || "",
        "data-is-word": String(node.isWord),
        "data-child-count": node.children.filter(childId => childId !== null).length
      });
      const previousPosition = previousLayout.nodes.get(id);
      if (!motionPreference.matches && previousPosition
        && (previousPosition.x !== position.x || previousPosition.y !== position.y)) {
        nodeMotions.push({ element: group, from: previousPosition, to: position });
      }
      if (movingConnectingNodeIds.has(id)) {
        group.dataset.connectingNode = "true";
      }
      const children = node.children.flatMap((childId, index) => childId === null
        ? []
        : [`${String.fromCharCode(65 + index)}:${childId}`]);
      group.append(createSvgElement("title", {},
        `${id}，字符串片段 ${node.label || "ε"}，isWord=${node.isWord}，父节点 ${node.parent || "null"}，子分支 ${children.length ? children.join("、") : "无"}${labels.length ? `，${labels.join("、")}` : ""}`));
      group.append(createSvgElement("circle", { r: NODE_RADIUS, class: "radix-node-circle" }));
      const value = createSvgElement("text", {
        y: 1,
        class: "radix-node-value",
        "font-size": getNodeFontSize(node.label)
      });
      if (frame.activeId === id && frame.matchLength > 0 && node.label) {
        value.append(createSvgElement("tspan", { class: "radix-node-match" }, node.label.slice(0, frame.matchLength)));
        value.append(createSvgElement("tspan", {}, node.label.slice(frame.matchLength)));
      } else {
        value.textContent = node.label || "ε";
      }
      group.append(value);
      group.append(createSvgElement("text", { y: 64, class: "radix-node-id" }, id));
      if (node.isWord) {
        group.append(createSvgElement("text", { y: 80, class: "radix-node-terminal" }, "word"));
      }
      if (labels.length > 0) {
        group.append(createSvgElement("text", { y: -60, class: "radix-node-state" }, labels.join(" · ")));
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

  function renderRadixTree(frame, animationController) {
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
    matchLength.value = String(currentFrame.matchLength);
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
    preferencePrefix: "radix-tree",
    onRender: renderRadixTree,
    onComplete(command) {
      displayedFrame = cloneFrame(command.frames[command.frames.length - 1]);
      syncInput(displayedFrame);
    },
    onRestore(before) {
      displayedFrame = cloneFrame(before);
      displayedFrame.description = "已恢复到此操作之前的基数树结构和状态。";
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
      beginCommand("清空基数树", buildClearFrames(displayedFrame));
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
