(() => {
  const DEFAULT_BUCKET_COUNT = 13;
  const MIN_BUCKET_COUNT = 5;
  const MAX_BUCKET_COUNT = 17;
  const MAX_NODES = 60;
  const MIN_INTEGER = -9999;
  const MAX_INTEGER = 9999;

  const hashDemo = document.querySelector(".visualization-demo");
  const configForm = document.getElementById("open-hash-config-form");
  const keyTypeSelect = document.getElementById("open-hash-key-type");
  const bucketCountInput = document.getElementById("open-hash-bucket-count");
  const applyConfigButton = document.getElementById("apply-config-button");
  const operationForm = document.getElementById("open-hash-form");
  const keyInput = document.getElementById("open-hash-key");
  const insertButton = document.getElementById("insert-button");
  const deleteButton = document.getElementById("delete-button");
  const findButton = document.getElementById("find-button");
  const clearButton = document.getElementById("clear-button");
  const operationResult = document.getElementById("operation-result");
  const operationSlot = document.getElementById("open-hash-operation-slot");
  const bucketList = document.getElementById("open-hash-buckets");
  const hashViewport = document.getElementById("open-hash-viewport");
  const bucketCountValue = document.getElementById("bucket-count-value");
  const sizeValue = document.getElementById("size-value");
  const loadFactorValue = document.getElementById("load-factor-value");
  const maxChainValue = document.getElementById("max-chain-value");
  const targetBucketValue = document.getElementById("target-bucket-value");
  const hashValueOutput = document.getElementById("hash-value");
  const comparisonCountValue = document.getElementById("comparison-count-value");
  const currentNodeValue = document.getElementById("current-node-value");
  const resultValue = document.getElementById("result-value");
  const stepDescription = document.getElementById("step-description");

  let bucketCount = DEFAULT_BUCKET_COUNT;
  let keyType = "integer";
  let buckets = createEmptyBuckets(bucketCount);
  let nextNodeNumber = 1;
  let lastDescription = "当前有 13 个空桶。输入整数并点击“插入”，创建第一个节点。";
  let lastResult = null;
  let lastFrame = null;

  function createEmptyBuckets(count) {
    return Array.from({ length: count }, () => []);
  }

  function cloneBuckets(source) {
    return source.map((bucket) => bucket.map((node) => ({ ...node })));
  }

  function cloneCandidate(candidate) {
    return candidate
      ? { kind: candidate.kind, node: { ...candidate.node }, nextId: candidate.nextId }
      : null;
  }

  function getNodeCount(source) {
    return source.reduce((total, bucket) => total + bucket.length, 0);
  }

  function createFrame(source, operation, description, {
    targetKey = null,
    targetBucket = null,
    hashValue = null,
    activeId = null,
    previousId = null,
    foundId = null,
    newId = null,
    candidate = null,
    comparisons = 0,
    result = null,
    focus = null
  } = {}) {
    return {
      buckets: cloneBuckets(source),
      operation,
      targetKey,
      targetBucket,
      hashValue,
      activeId,
      previousId,
      foundId,
      newId,
      candidate: cloneCandidate(candidate),
      comparisons,
      result,
      description,
      focus
    };
  }

  function createIdleFrame() {
    if (lastFrame === null) {
      return createFrame(buckets, null, lastDescription, { result: lastResult });
    }
    return createFrame(lastFrame.buckets, lastFrame.operation, lastDescription, {
      targetKey: lastFrame.targetKey,
      targetBucket: lastFrame.targetBucket,
      hashValue: lastFrame.hashValue,
      activeId: lastFrame.activeId,
      previousId: lastFrame.previousId,
      foundId: lastFrame.foundId,
      newId: lastFrame.newId,
      candidate: lastFrame.candidate,
      comparisons: lastFrame.comparisons,
      result: lastResult,
      focus: lastFrame.focus
    });
  }

  function calculateHash(key) {
    if (keyType === "integer") {
      const numericKey = Number(key);
      const targetBucket = ((numericKey % bucketCount) + bucketCount) % bucketCount;
      return { hashValue: numericKey, targetBucket };
    }

    let hash = 0;
    for (const character of key) {
      const codePoint = character.codePointAt(0);
      hash = ((hash << 4) + codePoint) >>> 0;
      const g = hash & 0xF0000000;
      if (g !== 0) {
        hash = (hash ^ (g >>> 24)) >>> 0;
      }
      hash = (hash & ~g) >>> 0;
    }
    return { hashValue: hash >>> 0, targetBucket: hash % bucketCount };
  }

  function describeHash(key, hashValue, targetBucket) {
    if (keyType === "integer") {
      return `整数键“${key}”的原始哈希值为 ${hashValue}；按 ((Number(key) % ${bucketCount}) + ${bucketCount}) % ${bucketCount} 计算，得到非负桶索引 ${targetBucket}。`;
    }
    return `字符串键“${key}”按 Unicode 码点执行 32 位 ELF 哈希，得到无符号哈希值 ${hashValue}；${hashValue} % ${bucketCount} = ${targetBucket}，目标桶为 ${targetBucket}。`;
  }

  function createNodeCard(node, nextId, {
    bucketIndex = null,
    isHead = false,
    isCurrent = false,
    isPrevious = false,
    isFound = false,
    isNew = false,
    isRemoved = false,
    focus = null,
    occurrence = 0,
    duplicateCount = 0,
    context = ""
  } = {}) {
    const card = document.createElement("div");
    card.className = "open-hash-node-card";
    card.classList.toggle("is-head", isHead);
    card.classList.toggle("is-current", isCurrent);
    card.classList.toggle("is-previous", isPrevious);
    card.classList.toggle("is-found", isFound);
    card.classList.toggle("is-new", isNew);
    card.classList.toggle("is-removed", isRemoved);
    card.classList.toggle("focus-key", focus === "key");
    card.classList.toggle("focus-next", focus === "next");
    card.setAttribute("role", "img");
    card.dataset.nodeId = node.id;
    card.dataset.key = node.key;
    card.dataset.bucket = bucketIndex === null ? "—" : String(bucketIndex);
    card.dataset.next = nextId || "null";

    const header = document.createElement("div");
    header.className = "open-hash-node-header";
    const nodeId = document.createElement("span");
    nodeId.textContent = node.id;
    const nodeLabel = document.createElement("span");
    nodeLabel.textContent = "节点";
    header.append(nodeId, nodeLabel);

    const data = document.createElement("div");
    data.className = "open-hash-node-data";
    const keyLabel = document.createElement("span");
    keyLabel.className = "open-hash-field-label";
    keyLabel.textContent = "key";
    const keyValue = document.createElement("span");
    keyValue.className = "open-hash-node-value";
    keyValue.textContent = node.key;

    if (duplicateCount > 1) {
      const duplicateMarker = document.createElement("span");
      duplicateMarker.className = "open-hash-duplicate-marker";
      duplicateMarker.textContent = `#${occurrence}`;
      duplicateMarker.setAttribute("aria-hidden", "true");
      keyValue.append(duplicateMarker);
    }
    data.append(keyLabel, keyValue);

    const next = document.createElement("div");
    next.className = "open-hash-node-next";
    const nextLabel = document.createElement("span");
    nextLabel.className = "open-hash-field-label";
    nextLabel.textContent = "next";
    const nextReference = document.createElement("span");
    nextReference.className = "open-hash-next-value";
    nextReference.textContent = nextId || "null";
    next.append(nextLabel, nextReference);
    card.append(header, data, next);

    const states = [];
    if (isHead) states.push("head 指向此节点");
    if (isCurrent) states.push("当前操作或比较节点");
    if (isPrevious) states.push("当前节点的前驱");
    if (isFound) states.push("查找命中");
    if (isNew) states.push("新节点");
    if (isRemoved) states.push("已删除节点");
    if (focus === "key") states.push("正在检查 key");
    if (focus === "next") states.push("正在操作 next 指针");
    const duplicateDescription = duplicateCount > 1
      ? `，相同键第 ${occurrence} 个，共 ${duplicateCount} 个`
      : "";
    const bucketDescription = bucketIndex === null ? "" : `，所属桶 ${bucketIndex}`;
    card.setAttribute("aria-label", `节点 ${node.id}，键“${node.key}”${bucketDescription}${duplicateDescription}，next 指向 ${nextId || "null"}${context ? `，${context}` : ""}${states.length > 0 ? `，${states.join("，")}` : ""}`);
    return card;
  }

  function createArrow() {
    const arrow = document.createElement("span");
    arrow.className = "open-hash-arrow";
    arrow.setAttribute("aria-hidden", "true");
    arrow.textContent = "→";
    return arrow;
  }

  function createNullTerminal(frame, bucketIndex) {
    const terminal = document.createElement("li");
    const isTarget = frame.targetBucket === bucketIndex && frame.activeId === "null";
    terminal.className = "open-hash-null-terminal";
    terminal.classList.toggle("is-target", isTarget);
    terminal.textContent = "null";
    terminal.setAttribute("aria-label", `桶 ${bucketIndex} 的 null 链尾${isTarget ? "，已扫描到此处" : ""}`);
    return terminal;
  }

  function renderOperation(frame) {
    if (frame.candidate) {
      const { kind, node, nextId } = frame.candidate;
      const label = document.createElement("span");
      label.className = "open-hash-operation-label";
      label.textContent = kind === "new" ? `新节点 ${node.id}` : `删除节点 ${node.id}`;
      const isActive = frame.activeId === node.id;
      const card = createNodeCard(node, nextId, {
        bucketIndex: frame.targetBucket,
        isCurrent: isActive,
        isFound: frame.foundId === node.id,
        isNew: kind === "new" || frame.newId === node.id,
        isRemoved: kind === "removed",
        focus: isActive ? frame.focus : null,
        context: kind === "new"
          ? `等待接入桶 ${frame.targetBucket} 的链头`
          : `已从桶 ${frame.targetBucket} 移除，保留原 next 引用`
      });
      operationSlot.replaceChildren(label, card);
      return;
    }

    const hint = document.createElement("span");
    hint.className = "open-hash-operation-hint";
    hint.textContent = "新节点和删除节点在这里显示";
    operationSlot.replaceChildren(hint);
  }

  function renderBuckets(frame) {
    const typeDescription = keyType === "integer" ? "整数" : "字符串";
    const hashRule = keyType === "integer"
      ? "整数哈希采用非负模运算"
      : "字符串哈希采用 32 位 ELF，再按桶数量取模";
    bucketList.setAttribute("aria-label", `开散列表桶数组，共 ${frame.buckets.length} 个桶，键类型为${typeDescription}，${hashRule}`);

    const rows = frame.buckets.map((bucket, bucketIndex) => {
      const row = document.createElement("li");
      row.className = "open-hash-bucket-row";
      row.classList.toggle("is-target", frame.targetBucket === bucketIndex);
      row.dataset.bucketIndex = String(bucketIndex);

      const label = document.createElement("div");
      label.className = "open-hash-bucket-label";
      label.textContent = `桶 ${bucketIndex} / head →`;

      const chain = document.createElement("ol");
      chain.className = "open-hash-chain";
      chain.setAttribute("aria-label", `桶 ${bucketIndex} 的节点链，共 ${bucket.length} 个节点`);

      if (bucket.length === 0) {
        chain.append(createNullTerminal(frame, bucketIndex));
      } else {
        const keyCounts = new Map();
        const keyOccurrences = new Map();
        for (const node of bucket) {
          keyCounts.set(node.key, (keyCounts.get(node.key) || 0) + 1);
        }

        bucket.forEach((node, position) => {
          const occurrence = (keyOccurrences.get(node.key) || 0) + 1;
          keyOccurrences.set(node.key, occurrence);
          const isCurrent = frame.activeId === node.id;
          const isPrevious = frame.previousId === node.id;
          const item = document.createElement("li");
          item.className = "open-hash-node-item";
          const card = createNodeCard(node, bucket[position + 1]?.id || null, {
            bucketIndex,
            isHead: position === 0,
            isCurrent,
            isPrevious,
            isFound: frame.foundId === node.id,
            isNew: frame.newId === node.id,
            focus: isCurrent || (isPrevious && frame.focus === "next") ? frame.focus : null,
            occurrence,
            duplicateCount: keyCounts.get(node.key) || 0,
            context: `桶内第 ${position + 1} 个节点`
          });
          item.append(card, createArrow());
          chain.append(item);
        });
        chain.append(createNullTerminal(frame, bucketIndex));
      }

      row.append(label, chain);
      return row;
    });

    bucketList.replaceChildren(...rows);
  }

  function findNode(frame, id) {
    for (const bucket of frame.buckets) {
      const node = bucket.find((item) => item.id === id);
      if (node) {
        return node;
      }
    }
    return frame.candidate?.node.id === id ? frame.candidate.node : null;
  }

  function updateAlgorithmControls(controller) {
    const isActive = controller.isActive;
    const size = getNodeCount(buckets);
    keyTypeSelect.disabled = isActive;
    bucketCountInput.disabled = isActive;
    applyConfigButton.disabled = isActive;
    keyInput.disabled = isActive;
    insertButton.disabled = isActive || size >= MAX_NODES;
    deleteButton.disabled = isActive || size === 0;
    findButton.disabled = isActive || size === 0;
    clearButton.disabled = isActive || size === 0;
  }

  function renderHash(frame, controller) {
    const currentFrame = frame || createIdleFrame();
    const size = getNodeCount(currentFrame.buckets);
    const maxChain = currentFrame.buckets.reduce((maximum, bucket) => Math.max(maximum, bucket.length), 0);
    const currentNode = currentFrame.activeId === "null"
      ? null
      : findNode(currentFrame, currentFrame.activeId);

    renderOperation(currentFrame);
    renderBuckets(currentFrame);

    if (currentFrame.operation === "clear" && size === 0) {
      hashViewport.scrollTop = 0;
      hashViewport.scrollLeft = 0;
    }

    bucketCountValue.value = String(currentFrame.buckets.length);
    sizeValue.value = String(size);
    loadFactorValue.value = (size / currentFrame.buckets.length).toFixed(2);
    maxChainValue.value = String(maxChain);
    targetBucketValue.value = currentFrame.targetBucket === null ? "—" : String(currentFrame.targetBucket);
    hashValueOutput.value = currentFrame.hashValue === null ? "—" : String(currentFrame.hashValue);
    comparisonCountValue.value = String(currentFrame.comparisons);
    currentNodeValue.value = currentFrame.activeId === "null"
      ? "null"
      : currentNode ? `${currentNode.key} (${currentNode.id})` : "—";
    resultValue.value = currentFrame.result === null ? "—" : currentFrame.result;
    stepDescription.textContent = currentFrame.description;
    updateAlgorithmControls(controller);
  }

  const controller = new window.DSV.AnimationController({
    visualizationPanel: document.getElementById("visualization-panel"),
    canvasTarget: hashDemo,
    preferencePrefix: "open-hash",
    onRender: renderHash,
    onComplete(command) {
      const finalFrame = command.frames[command.frames.length - 1];
      lastFrame = finalFrame;
      buckets = cloneBuckets(finalFrame.buckets);
      lastDescription = finalFrame.description;
      lastResult = finalFrame.result;
    },
    onRestore(before) {
      buckets = cloneBuckets(before);
      lastFrame = null;
      lastDescription = "已恢复到此操作之前的状态。";
      lastResult = null;
    },
    onStatus(message) {
      delete operationResult.dataset.tone;
      operationResult.textContent = message;
    }
  });

  function beginCommand(label, frames, recordHistory = true) {
    const finalFrame = frames[frames.length - 1];
    lastDescription = finalFrame.description;
    controller.beginCommand({
      label,
      result: finalFrame.result,
      frames,
      before: cloneBuckets(buckets),
      recordHistory
    });
  }

  function insertKey(key) {
    const before = cloneBuckets(buckets);
    const { hashValue, targetBucket } = calculateHash(key);
    const oldHeadId = before[targetBucket][0]?.id || null;
    const node = { id: `N${nextNodeNumber++}`, key };
    const candidate = { kind: "new", node, nextId: oldHeadId };
    const after = cloneBuckets(before);
    after[targetBucket].unshift({ ...node });
    const result = `已插入：${key}（桶 ${targetBucket}，节点 ${node.id}）`;

    beginCommand(`插入键 ${key}`, [
      createFrame(before, "insert", `${describeHash(key, hashValue, targetBucket)} 创建待接入节点 ${node.id}，其 next 为旧桶头 ${oldHeadId || "null"}。`, {
        targetKey: key,
        targetBucket,
        hashValue,
        activeId: node.id,
        newId: node.id,
        candidate,
        focus: "key"
      }),
      createFrame(before, "insert", `执行 ${node.id}.next = head，使新节点指向 ${oldHeadId || "null"}；下一步更新桶 ${targetBucket} 的 head。`, {
        targetKey: key,
        targetBucket,
        hashValue,
        activeId: node.id,
        newId: node.id,
        candidate,
        focus: "next"
      }),
      createFrame(after, "insert", `执行桶 ${targetBucket} 的 head = ${node.id}，新节点已接入链头。插入完成，共有 ${getNodeCount(after)} 个节点。`, {
        targetKey: key,
        targetBucket,
        hashValue,
        activeId: node.id,
        newId: node.id,
        result,
        focus: "next"
      })
    ]);
  }

  function findKey(key) {
    const snapshot = cloneBuckets(buckets);
    const { hashValue, targetBucket } = calculateHash(key);
    const bucket = snapshot[targetBucket];
    const frames = [createFrame(snapshot, "find", `${describeHash(key, hashValue, targetBucket)} 从该桶 head 开始逐节点比较。`, {
      targetKey: key,
      targetBucket,
      hashValue
    })];
    let comparisons = 0;

    for (let position = 0; position < bucket.length; position++) {
      const node = bucket[position];
      comparisons++;
      if (node.key === key) {
        const result = `找到：${key}（桶 ${targetBucket}，节点 ${node.id}，比较 ${comparisons} 次）`;
        frames.push(createFrame(snapshot, "find", `第 ${comparisons} 次真实键比较：${node.id}.key 等于目标键，命中链头起首个匹配节点，停止查找。`, {
          targetKey: key,
          targetBucket,
          hashValue,
          activeId: node.id,
          foundId: node.id,
          comparisons,
          result,
          focus: "key"
        }));
        beginCommand(`查找键 ${key}`, frames, false);
        return;
      }

      frames.push(createFrame(snapshot, "find", `第 ${comparisons} 次真实键比较：${node.id}.key 不等于目标键，沿 next 前往 ${bucket[position + 1]?.id || "null"}。`, {
        targetKey: key,
        targetBucket,
        hashValue,
        activeId: node.id,
        previousId: position > 0 ? bucket[position - 1].id : null,
        comparisons,
        focus: "key"
      }));
    }

    const result = `未找到：${key}（比较 ${comparisons} 次）`;
    frames.push(createFrame(snapshot, "find", bucket.length === 0
      ? `桶 ${targetBucket} 的 head 为 null，没有可比较节点，查找未命中。`
      : `已沿 next 到达 null，目标键不在桶 ${targetBucket} 中，查找未命中。`, {
      targetKey: key,
      targetBucket,
      hashValue,
      activeId: "null",
      previousId: bucket[bucket.length - 1]?.id || null,
      comparisons,
      result,
      focus: "next"
    }));
    beginCommand(`查找键 ${key}`, frames, false);
  }

  function deleteKey(key) {
    const before = cloneBuckets(buckets);
    const { hashValue, targetBucket } = calculateHash(key);
    const bucket = before[targetBucket];
    const frames = [createFrame(before, "delete", `${describeHash(key, hashValue, targetBucket)} 从该桶 head 开始查找首个匹配节点。`, {
      targetKey: key,
      targetBucket,
      hashValue
    })];
    let comparisons = 0;

    for (let position = 0; position < bucket.length; position++) {
      const node = bucket[position];
      const previousId = position > 0 ? bucket[position - 1].id : null;
      comparisons++;

      if (node.key !== key) {
        frames.push(createFrame(before, "delete", `第 ${comparisons} 次真实键比较：${node.id}.key 不等于目标键，继续检查 ${bucket[position + 1]?.id || "null"}。`, {
          targetKey: key,
          targetBucket,
          hashValue,
          activeId: node.id,
          previousId,
          comparisons,
          focus: "key"
        }));
        continue;
      }

      const nextId = bucket[position + 1]?.id || null;
      const candidate = { kind: "removed", node: { ...node }, nextId };
      const after = cloneBuckets(before);
      after[targetBucket].splice(position, 1);
      const result = `已删除：${key}（桶 ${targetBucket}，节点 ${node.id}）`;

      frames.push(createFrame(before, "delete", `第 ${comparisons} 次真实键比较：${node.id}.key 等于目标键，命中链头起首个匹配节点，准备删除。`, {
        targetKey: key,
        targetBucket,
        hashValue,
        activeId: node.id,
        previousId,
        foundId: node.id,
        comparisons,
        focus: "key"
      }));
      frames.push(createFrame(after, "delete", position === 0
        ? `待删除节点是桶头，执行桶 ${targetBucket} 的 head = ${node.id}.next，桶头改为 ${nextId || "null"}。`
        : `执行 ${previousId}.next = ${node.id}.next，使前驱指向 ${nextId || "null"}，绕过待删除节点 ${node.id}。`, {
        targetKey: key,
        targetBucket,
        hashValue,
        activeId: node.id,
        previousId,
        candidate,
        comparisons,
        focus: "next"
      }));
      frames.push(createFrame(after, "delete", `节点 ${node.id} 已移除，其原 next 为 ${nextId || "null"}。删除完成，共有 ${getNodeCount(after)} 个节点。`, {
        targetKey: key,
        targetBucket,
        hashValue,
        activeId: node.id,
        previousId,
        candidate,
        comparisons,
        result,
        focus: "next"
      }));
      beginCommand(`删除键 ${key}`, frames);
      return;
    }

    const result = `未找到：${key}，未删除节点（比较 ${comparisons} 次）`;
    frames.push(createFrame(before, "delete", bucket.length === 0
      ? `桶 ${targetBucket} 的 head 为 null，没有可比较节点，散列表保持不变。`
      : `已沿 next 到达 null，未找到目标键，散列表保持不变。`, {
      targetKey: key,
      targetBucket,
      hashValue,
      activeId: "null",
      previousId: bucket[bucket.length - 1]?.id || null,
      comparisons,
      result,
      focus: "next"
    }));
    beginCommand(`删除键 ${key}`, frames);
  }

  function clearHash() {
    const before = cloneBuckets(buckets);
    const after = createEmptyBuckets(bucketCount);
    const size = getNodeCount(before);
    beginCommand("清空开散列表", [
      createFrame(before, "clear", `准备清空 ${size} 个节点，保留 ${bucketCount} 个桶及当前键类型。`),
      createFrame(after, "clear", "所有桶的 head 均已置为 null，节点总数为 0，可以重新插入键。", {
        result: "已清空开散列表"
      })
    ]);
  }

  function showError(message) {
    operationResult.dataset.tone = "error";
    operationResult.textContent = message;
    lastDescription = message;
    lastResult = message;
    controller.render();
  }

  function showInputError(message) {
    keyInput.setCustomValidity(message);
    keyInput.setAttribute("aria-invalid", "true");
    keyInput.reportValidity();
  }

  function readKey() {
    keyInput.setCustomValidity("");
    if (!keyInput.checkValidity()) {
      keyInput.setAttribute("aria-invalid", "true");
      keyInput.reportValidity();
      return null;
    }

    const value = keyInput.value.trim();
    let normalizedKey;
    if (keyType === "integer") {
      if (!/^-?\d+$/.test(value)) {
        showInputError("整数键只能包含可选负号和十进制数字，例如 -13、0、0012。");
        return null;
      }
      const numericKey = Number(value);
      if (!Number.isInteger(numericKey) || numericKey < MIN_INTEGER || numericKey > MAX_INTEGER) {
        showInputError(`整数键必须在 ${MIN_INTEGER} 到 ${MAX_INTEGER} 之间。`);
        return null;
      }
      normalizedKey = String(numericKey);
    } else {
      const codePointCount = Array.from(value).length;
      if (codePointCount < 1 || codePointCount > 16) {
        showInputError("字符串键去除首尾空白后应包含 1～16 个 Unicode 码点，内部空格会保留。");
        return null;
      }
      normalizedKey = value;
    }

    keyInput.setCustomValidity("");
    keyInput.removeAttribute("aria-invalid");
    return normalizedKey;
  }

  function readConfiguration() {
    bucketCountInput.setCustomValidity("");
    if (!bucketCountInput.checkValidity()) {
      bucketCountInput.setAttribute("aria-invalid", "true");
      bucketCountInput.reportValidity();
      return null;
    }

    const nextBucketCount = bucketCountInput.valueAsNumber;
    if (!Number.isInteger(nextBucketCount) || nextBucketCount < MIN_BUCKET_COUNT || nextBucketCount > MAX_BUCKET_COUNT) {
      const message = `桶数量必须是 ${MIN_BUCKET_COUNT} 到 ${MAX_BUCKET_COUNT} 之间的整数。`;
      bucketCountInput.setCustomValidity(message);
      bucketCountInput.setAttribute("aria-invalid", "true");
      bucketCountInput.reportValidity();
      return null;
    }

    bucketCountInput.removeAttribute("aria-invalid");
    return { bucketCount: nextBucketCount, keyType: keyTypeSelect.value };
  }

  configForm.addEventListener("submit", (event) => {
    event.preventDefault();
    if (controller.isActive) {
      return;
    }

    const configuration = readConfiguration();
    if (!configuration) {
      return;
    }
    delete operationResult.dataset.tone;

    if (configuration.bucketCount === bucketCount && configuration.keyType === keyType) {
      operationResult.textContent = "设置未变化，当前数据和操作历史保持不变。";
      return;
    }

    bucketCount = configuration.bucketCount;
    keyType = configuration.keyType;
    bucketCountInput.value = String(bucketCount);
    keyTypeSelect.value = keyType;
    keyInput.inputMode = keyType === "integer" ? "numeric" : "text";
    keyInput.value = "";
    keyInput.setCustomValidity("");
    keyInput.removeAttribute("aria-invalid");
    buckets = createEmptyBuckets(bucketCount);
    nextNodeNumber = 1;
    lastFrame = null;
    lastDescription = "设置已应用，数据和操作历史已清空";
    lastResult = null;
    controller.reset();
    hashViewport.scrollTop = 0;
    hashViewport.scrollLeft = 0;
    operationResult.textContent = lastDescription;
  });

  configForm.addEventListener("invalid", (event) => {
    event.target.setAttribute("aria-invalid", "true");
  }, true);

  operationForm.addEventListener("invalid", (event) => {
    event.target.setAttribute("aria-invalid", "true");
  }, true);

  bucketCountInput.addEventListener("input", () => {
    bucketCountInput.setCustomValidity("");
    bucketCountInput.removeAttribute("aria-invalid");
    delete operationResult.dataset.tone;
  });

  keyTypeSelect.addEventListener("change", () => {
    keyInput.inputMode = keyTypeSelect.value === "integer" ? "numeric" : "text";
    delete operationResult.dataset.tone;
  });

  keyInput.addEventListener("input", () => {
    keyInput.setCustomValidity("");
    keyInput.removeAttribute("aria-invalid");
    delete operationResult.dataset.tone;
  });

  operationForm.addEventListener("submit", (event) => {
    event.preventDefault();
    if (controller.isActive) {
      return;
    }
    const key = readKey();
    if (key === null) {
      return;
    }
    if (getNodeCount(buckets) >= MAX_NODES) {
      showError(`最多容纳 ${MAX_NODES} 个节点，请先删除节点或清空散列表。`);
      return;
    }
    insertKey(key);
    keyInput.value = "";
  });

  deleteButton.addEventListener("click", () => {
    if (controller.isActive || getNodeCount(buckets) === 0) {
      return;
    }
    const key = readKey();
    if (key !== null) {
      deleteKey(key);
    }
  });

  findButton.addEventListener("click", () => {
    if (controller.isActive || getNodeCount(buckets) === 0) {
      return;
    }
    const key = readKey();
    if (key !== null) {
      findKey(key);
    }
  });

  clearButton.addEventListener("click", () => {
    if (!controller.isActive && getNodeCount(buckets) > 0) {
      clearHash();
    }
  });
})();
