(() => {
  const DEFAULT_CAPACITY = 29;
  const MIN_CAPACITY = 5;
  const MAX_CAPACITY = 50;
  let capacity = DEFAULT_CAPACITY;
  const MIN_INTEGER = -9999;
  const MAX_INTEGER = 9999;

  const hashDemo = document.querySelector(".visualization-demo");
  const configForm = document.getElementById("closed-hash-config-form");
  const keyTypeSelect = document.getElementById("closed-hash-key-type");
  const probeTypeSelect = document.getElementById("closed-hash-probe-type");
  const capacityInput = document.getElementById("closed-hash-capacity");
  const applyConfigButton = document.getElementById("apply-config-button");
  const operationForm = document.getElementById("closed-hash-form");
  const keyInput = document.getElementById("closed-hash-key");
  const insertButton = document.getElementById("insert-button");
  const deleteButton = document.getElementById("delete-button");
  const findButton = document.getElementById("find-button");
  const clearButton = document.getElementById("clear-button");
  const operationResult = document.getElementById("operation-result");
  const operationSlot = document.getElementById("closed-hash-operation-slot");
  const slotList = document.getElementById("closed-hash-slots");
  const hashViewport = document.getElementById("closed-hash-viewport");
  const capacityValue = document.getElementById("capacity-value");
  const sizeValue = document.getElementById("size-value");
  const tombstoneCountValue = document.getElementById("tombstone-count-value");
  const loadFactorValue = document.getElementById("load-factor-value");
  const homeIndexValue = document.getElementById("home-index-value");
  const currentIndexValue = document.getElementById("current-index-value");
  const probeCountValue = document.getElementById("probe-count-value");
  const comparisonCountValue = document.getElementById("comparison-count-value");
  const resultValue = document.getElementById("result-value");
  const stepDescription = document.getElementById("step-description");

  let keyType = "integer";
  let probeType = "linear";
  let slots = createEmptySlots();
  let nextNodeNumber = 1;
  let lastDescription = `当前有 ${capacity} 个从未使用的空槽。输入整数并点击“插入”，从 home 槽开始探测。`;
  let lastResult = null;
  let lastFrame = null;

  function createEmptySlots() {
    return Array.from({ length: capacity }, () => ({ state: "empty", key: null, id: null }));
  }

  function cloneSlots(source) {
    return source.map((slot) => ({ ...slot }));
  }

  function getSize(source) {
    return source.reduce((total, slot) => total + (slot.state === "occupied" ? 1 : 0), 0);
  }

  function getTombstoneCount(source) {
    return source.reduce((total, slot) => total + (slot.state === "deleted" ? 1 : 0), 0);
  }

  function createFrame(source, operation, description, {
    targetKey = null,
    hashValue = null,
    homeIndex = null,
    probeStep = null,
    activeIndex = null,
    probePath = [],
    comparisons = 0,
    result = null,
    newId = null,
    foundIndex = null,
    deletedIndex = null
  } = {}) {
    return {
      slots: cloneSlots(source),
      operation,
      targetKey,
      hashValue,
      homeIndex,
      probeStep,
      activeIndex,
      probePath: [...probePath],
      comparisons,
      result,
      description,
      newId,
      foundIndex,
      deletedIndex
    };
  }

  function createIdleFrame() {
    if (lastFrame === null) {
      return createFrame(slots, null, lastDescription, { result: lastResult });
    }
    return createFrame(lastFrame.slots, lastFrame.operation, lastDescription, {
      targetKey: lastFrame.targetKey,
      hashValue: lastFrame.hashValue,
      homeIndex: lastFrame.homeIndex,
      probeStep: lastFrame.probeStep,
      activeIndex: lastFrame.activeIndex,
      probePath: lastFrame.probePath,
      comparisons: lastFrame.comparisons,
      result: lastResult,
      newId: lastFrame.newId,
      foundIndex: lastFrame.foundIndex,
      deletedIndex: lastFrame.deletedIndex
    });
  }

  function mod(number, modulus) {
    return ((number % modulus) + modulus) % modulus;
  }

  function getSecondaryHash(hashValue) {
    return Math.min(capacity - 1, 7 - mod(hashValue, 7));
  }

  function calculateHash(key) {
    if (keyType === "integer") {
      const hashValue = Number(key);
      return { hashValue, homeIndex: mod(hashValue, capacity) };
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
    const hashValue = hash >>> 0;
    return { hashValue, homeIndex: mod(hashValue, capacity) };
  }

  function getProbeIndex(homeIndex, step, hashValue) {
    if (probeType === "quadratic") {
      return mod(homeIndex + step * step, capacity);
    }
    if (probeType === "double") {
      return mod(homeIndex + step * getSecondaryHash(hashValue), capacity);
    }
    return mod(homeIndex + step, capacity);
  }

  function describeHash(key, hashValue, homeIndex) {
    const hashDescription = keyType === "integer"
      ? `整数键“${key}”的原始哈希值为 ${hashValue}`
      : `字符串键“${key}”按 Unicode 码点执行 32 位 ELF 哈希，得到无符号哈希值 ${hashValue}`;
    return `${hashDescription}；home = mod(${hashValue}, ${capacity}) = ${homeIndex}。`;
  }

  function getProbeTypeName() {
    if (probeType === "quadratic") return "二次探测";
    if (probeType === "double") return "双重哈希";
    return "线性探测";
  }

  function renderOperation(frame) {
    if (frame.targetKey === null) {
      const hint = document.createElement("span");
      hint.className = "closed-hash-operation-hint";
      hint.textContent = "目标键、home 计算和当前探测公式在这里显示";
      operationSlot.replaceChildren(hint);
      return;
    }

    const operationNames = { insert: "插入", find: "查找", delete: "删除" };
    const label = document.createElement("span");
    label.className = "closed-hash-operation-label";
    label.textContent = `${operationNames[frame.operation] || "当前"}操作`;

    const target = document.createElement("span");
    target.className = "closed-hash-operation-key";
    target.textContent = `目标键：${frame.targetKey}`;
    target.style.overflowWrap = "anywhere";

    const formula = document.createElement("span");
    formula.className = "closed-hash-formula";
    const hint = document.createElement("span");
    hint.className = "closed-hash-operation-hint";

    if (frame.probeStep === null || frame.activeIndex === null) {
      formula.textContent = `home = mod(${frame.hashValue}, ${capacity}) = ${frame.homeIndex}`;
      hint.textContent = probeType === "double"
        ? `尚未探测；h2 = min(${capacity} - 1, 7 - mod(${frame.hashValue}, 7)) = ${getSecondaryHash(frame.hashValue)}，随后从 i = 0 开始。`
        : "尚未探测；先确定 home，随后从 i = 0 开始。";
    } else {
      const i = frame.probeStep;
      if (probeType === "quadratic") {
        formula.textContent = `(h + i²) % ${capacity}：mod(${frame.homeIndex} + ${i}², ${capacity}) = ${frame.activeIndex}`;
      } else if (probeType === "double") {
        const secondaryHash = getSecondaryHash(frame.hashValue);
        formula.textContent = `(h + i × h2) % ${capacity}：mod(${frame.homeIndex} + ${i} × ${secondaryHash}, ${capacity}) = ${frame.activeIndex}`;
      } else {
        formula.textContent = `(h + i) % ${capacity}：mod(${frame.homeIndex} + ${i}, ${capacity}) = ${frame.activeIndex}`;
      }
      hint.textContent = `当前 i = ${i}，这是第 ${i + 1} 次探测；已按尝试顺序记录 ${frame.probePath.length} 次探测。`;
    }

    operationSlot.replaceChildren(label, target, formula, hint);
  }

  function createSlotElement(slot, index, frame, probedIndices) {
    const item = document.createElement("li");
    const isHome = frame.homeIndex === index;
    const isCurrent = frame.activeIndex === index;
    const isProbed = probedIndices.has(index);
    const isFound = frame.foundIndex === index;
    const isNew = frame.newId !== null && slot.id === frame.newId;
    const isRemoved = frame.deletedIndex === index;

    item.className = "closed-hash-slot";
    item.classList.toggle("is-empty", slot.state === "empty");
    item.classList.toggle("is-occupied", slot.state === "occupied");
    item.classList.toggle("is-deleted", slot.state === "deleted");
    item.classList.toggle("is-current", isCurrent);
    item.classList.toggle("is-probed", isProbed);
    item.classList.toggle("is-home", isHome);
    item.classList.toggle("is-found", isFound);
    item.classList.toggle("is-new", isNew);
    item.classList.toggle("is-removed", isRemoved);
    item.dataset.index = String(index);
    item.dataset.state = slot.state;
    item.dataset.key = slot.key === null ? "" : slot.key;
    item.dataset.id = slot.id === null ? "" : slot.id;
    item.setAttribute("role", "listitem");
    item.style.minWidth = "0";

    const indexLabel = document.createElement("span");
    indexLabel.className = "closed-hash-slot-index";
    indexLabel.textContent = `槽 ${index}`;

    const stateLabel = document.createElement("span");
    stateLabel.className = "closed-hash-slot-state";
    const stateNames = { empty: "空槽", occupied: "占用", deleted: "墓碑" };
    stateLabel.textContent = stateNames[slot.state];

    const keyValue = document.createElement("span");
    keyValue.className = "closed-hash-slot-key";
    keyValue.textContent = slot.state === "empty"
      ? "key：∅"
      : slot.state === "deleted" ? `原值 key：${slot.key}` : `key：${slot.key}`;
    keyValue.style.overflowWrap = "anywhere";
    keyValue.style.wordBreak = "break-word";

    const idValue = document.createElement("span");
    idValue.className = "closed-hash-slot-id";
    idValue.textContent = `id：${slot.id || "—"}`;
    item.append(indexLabel, stateLabel, keyValue, idValue);

    const keyDescription = slot.state === "empty"
      ? "∅"
      : slot.state === "deleted" ? `原键“${slot.key}”` : `“${slot.key}”`;
    const transientStates = [];
    if (isFound) transientStates.push("查找命中");
    if (isNew) transientStates.push("新写入节点");
    if (isRemoved) transientStates.push("刚转为墓碑");
    item.setAttribute("aria-label", `槽 ${index}，状态：${stateNames[slot.state]}，键：${keyDescription}，id：${slot.id || "无"}，${isHome ? "是 home 槽" : "不是 home 槽"}，${isCurrent ? "是当前探测槽" : "不是当前探测槽"}，${isProbed ? "已探测" : "尚未探测"}${transientStates.length > 0 ? `，${transientStates.join("，")}` : ""}`);
    return item;
  }

  function renderSlots(frame) {
    const typeDescription = keyType === "integer" ? "整数" : "字符串";
    slotList.setAttribute("aria-label", `闭散列表，共 ${capacity} 个槽，键类型为${typeDescription}，采用${getProbeTypeName()}`);
    const probedIndices = new Set(frame.probePath);
    const items = frame.slots.map((slot, index) => createSlotElement(slot, index, frame, probedIndices));
    slotList.replaceChildren(...items);
  }

  function updateAlgorithmControls(controller) {
    const isActive = controller.isActive;
    const size = getSize(slots);
    const tombstoneCount = getTombstoneCount(slots);
    keyTypeSelect.disabled = isActive;
    probeTypeSelect.disabled = isActive;
    capacityInput.disabled = isActive;
    applyConfigButton.disabled = isActive;
    keyInput.disabled = isActive;
    insertButton.disabled = isActive || size === capacity;
    deleteButton.disabled = isActive || size === 0;
    findButton.disabled = isActive || size === 0;
    clearButton.disabled = isActive || (size === 0 && tombstoneCount === 0);
  }

  function renderHash(frame, controller) {
    const currentFrame = frame || createIdleFrame();
    const size = getSize(currentFrame.slots);
    const tombstoneCount = getTombstoneCount(currentFrame.slots);

    renderOperation(currentFrame);
    renderSlots(currentFrame);

    if (currentFrame.operation === "clear" && size === 0 && tombstoneCount === 0) {
      hashViewport.scrollTop = 0;
      hashViewport.scrollLeft = 0;
    }

    capacityValue.value = String(capacity);
    sizeValue.value = String(size);
    tombstoneCountValue.value = String(tombstoneCount);
    loadFactorValue.value = (size / capacity).toFixed(2);
    homeIndexValue.value = currentFrame.homeIndex === null ? "—" : String(currentFrame.homeIndex);
    currentIndexValue.value = currentFrame.activeIndex === null ? "—" : String(currentFrame.activeIndex);
    probeCountValue.value = String(currentFrame.probePath.length);
    comparisonCountValue.value = String(currentFrame.comparisons);
    resultValue.value = currentFrame.result === null ? "—" : currentFrame.result;
    stepDescription.textContent = currentFrame.description;
    updateAlgorithmControls(controller);
  }

  const controller = new window.DSV.AnimationController({
    visualizationPanel: document.getElementById("visualization-panel"),
    canvasTarget: hashDemo,
    preferencePrefix: "closed-hash",
    onRender: renderHash,
    onComplete(command) {
      const finalFrame = command.frames[command.frames.length - 1];
      lastFrame = finalFrame;
      slots = cloneSlots(finalFrame.slots);
      lastDescription = finalFrame.description;
      lastResult = finalFrame.result;
    },
    onRestore(before) {
      slots = cloneSlots(before);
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
      before: cloneSlots(slots),
      recordHistory
    });
  }

  function insertKey(key) {
    const before = cloneSlots(slots);
    const { hashValue, homeIndex } = calculateHash(key);
    const probePath = [];
    const frames = [createFrame(before, "insert", `${describeHash(key, hashValue, homeIndex)} 使用${getProbeTypeName()}，遇到第一个墓碑或空槽立即写入；占用槽只表示冲突，不检查重复键。`, {
      targetKey: key,
      hashValue,
      homeIndex
    })];
    let lastStep = null;
    let lastIndex = null;

    for (let i = 0; i < capacity; i++) {
      const index = getProbeIndex(homeIndex, i, hashValue);
      const slot = before[index];
      lastStep = i;
      lastIndex = index;
      probePath.push(index);

      if (slot.state === "occupied") {
        frames.push(createFrame(before, "insert", `第 ${probePath.length} 次探测（i = ${i}）：槽 ${index} 由 ${slot.id} 占用，发生冲突；即使键相同也允许重复键独立占槽，因此不做键比较，继续探测。`, {
          targetKey: key,
          hashValue,
          homeIndex,
          probeStep: i,
          activeIndex: index,
          probePath,
          comparisons: 0
        }));
        continue;
      }

      const after = cloneSlots(before);
      const id = `N${nextNodeNumber++}`;
      after[index] = { state: "occupied", key, id };
      const result = `已插入：${key}（槽 ${index}，节点 ${id}，探测 ${probePath.length} 次）`;
      const slotDescription = slot.state === "deleted"
        ? `槽 ${index} 是墓碑，立即复用此槽，将 ${id} 写入为占用状态；原键“${slot.key}”和原 ${slot.id} 仅属于墓碑历史。`
        : `槽 ${index} 是从未使用的空槽，立即将 ${id} 写入为占用状态。`;
      frames.push(createFrame(after, "insert", `${slotDescription} 插入完成，键比较次数保持 0，当前共有 ${getSize(after)} 个占用槽。`, {
        targetKey: key,
        hashValue,
        homeIndex,
        probeStep: i,
        activeIndex: index,
        probePath,
        comparisons: 0,
        result,
        newId: id
      }));
      beginCommand(`插入键 ${key}`, frames);
      return;
    }

    const size = getSize(before);
    const isFull = size === capacity;
    const result = isFull
      ? `插入失败：${key}，散列表已满（${capacity} 个占用槽）`
      : `插入失败：${key}（${capacity} 次探测结束，未找到可写入槽）`;
    const description = isFull
      ? `${capacity} 次探测结束，${capacity} 个槽均为占用状态，散列表确已满，无法插入。`
      : `${capacity} 次探测结束，未找到可写入槽；当前仅有 ${size} 个占用槽，不能据此判定表满。`;
    frames.push(createFrame(before, "insert", description, {
      targetKey: key,
      hashValue,
      homeIndex,
      probeStep: lastStep,
      activeIndex: lastIndex,
      probePath,
      comparisons: 0,
      result
    }));
    beginCommand(`插入键 ${key}`, frames);
  }

  function findKey(key) {
    const snapshot = cloneSlots(slots);
    const { hashValue, homeIndex } = calculateHash(key);
    const probePath = [];
    const frames = [createFrame(snapshot, "find", `${describeHash(key, hashValue, homeIndex)} 使用${getProbeTypeName()}，从 home 开始；占用槽进行真实键比较，墓碑跳过并继续，从未使用的空槽会终止查找。`, {
      targetKey: key,
      hashValue,
      homeIndex
    })];
    let comparisons = 0;

    for (let i = 0; i < capacity; i++) {
      const index = getProbeIndex(homeIndex, i, hashValue);
      const slot = snapshot[index];
      probePath.push(index);

      if (slot.state === "deleted") {
        frames.push(createFrame(snapshot, "find", `第 ${probePath.length} 次探测（i = ${i}）：槽 ${index} 是墓碑，保留原键“${slot.key}”和 ${slot.id} 供说明；跳过墓碑且不比较键，继续探测。`, {
          targetKey: key,
          hashValue,
          homeIndex,
          probeStep: i,
          activeIndex: index,
          probePath,
          comparisons
        }));
        continue;
      }

      if (slot.state === "empty") {
        const result = `未找到：${key}（遇到空槽，探测 ${probePath.length} 次，比较 ${comparisons} 次）`;
        frames.push(createFrame(snapshot, "find", `第 ${probePath.length} 次探测（i = ${i}）：槽 ${index} 是从未使用的空槽，目标键不可能位于后续探测位置，停止查找，未命中。`, {
          targetKey: key,
          hashValue,
          homeIndex,
          probeStep: i,
          activeIndex: index,
          probePath,
          comparisons,
          result
        }));
        beginCommand(`查找键 ${key}`, frames, false);
        return;
      }

      comparisons++;
      if (slot.key === key) {
        const result = `找到：${key}（槽 ${index}，节点 ${slot.id}，探测 ${probePath.length} 次，比较 ${comparisons} 次）`;
        frames.push(createFrame(snapshot, "find", `第 ${comparisons} 次真实键比较：槽 ${index} 的 ${slot.id}.key 等于目标键，命中探测序列中的首个匹配，立即停止查找。`, {
          targetKey: key,
          hashValue,
          homeIndex,
          probeStep: i,
          activeIndex: index,
          probePath,
          comparisons,
          result,
          foundIndex: index
        }));
        beginCommand(`查找键 ${key}`, frames, false);
        return;
      }

      frames.push(createFrame(snapshot, "find", `第 ${comparisons} 次真实键比较：槽 ${index} 的 ${slot.id}.key 不等于目标键，继续探测。`, {
        targetKey: key,
        hashValue,
        homeIndex,
        probeStep: i,
        activeIndex: index,
        probePath,
        comparisons
      }));
    }

    const result = `未找到：${key}（${capacity} 次探测结束，比较 ${comparisons} 次）`;
    frames.push(createFrame(snapshot, "find", `${capacity} 次探测结束，未找到目标键，查找未命中。`, {
      targetKey: key,
      hashValue,
      homeIndex,
      probeStep: capacity - 1,
      activeIndex: probePath[probePath.length - 1],
      probePath,
      comparisons,
      result
    }));
    beginCommand(`查找键 ${key}`, frames, false);
  }

  function deleteKey(key) {
    const before = cloneSlots(slots);
    const { hashValue, homeIndex } = calculateHash(key);
    const probePath = [];
    const frames = [createFrame(before, "delete", `${describeHash(key, hashValue, homeIndex)} 先按${getProbeTypeName()}定位首个匹配；删除只会把占用槽改为墓碑，不移动其他槽。`, {
      targetKey: key,
      hashValue,
      homeIndex
    })];
    let comparisons = 0;

    for (let i = 0; i < capacity; i++) {
      const index = getProbeIndex(homeIndex, i, hashValue);
      const slot = before[index];
      probePath.push(index);

      if (slot.state === "deleted") {
        frames.push(createFrame(before, "delete", `第 ${probePath.length} 次探测（i = ${i}）：槽 ${index} 是墓碑，保留原键“${slot.key}”和 ${slot.id} 供说明；跳过墓碑且不比较键，继续定位。`, {
          targetKey: key,
          hashValue,
          homeIndex,
          probeStep: i,
          activeIndex: index,
          probePath,
          comparisons
        }));
        continue;
      }

      if (slot.state === "empty") {
        const result = `未找到：${key}，未删除节点（遇到空槽，比较 ${comparisons} 次）`;
        frames.push(createFrame(before, "delete", `第 ${probePath.length} 次探测（i = ${i}）：遇到从未使用的空槽 ${index}，停止定位；目标键不存在，所有槽保持不变。`, {
          targetKey: key,
          hashValue,
          homeIndex,
          probeStep: i,
          activeIndex: index,
          probePath,
          comparisons,
          result
        }));
        beginCommand(`删除键 ${key}`, frames);
        return;
      }

      comparisons++;
      if (slot.key !== key) {
        frames.push(createFrame(before, "delete", `第 ${comparisons} 次真实键比较：槽 ${index} 的 ${slot.id}.key 不等于目标键，继续定位首个匹配。`, {
          targetKey: key,
          hashValue,
          homeIndex,
          probeStep: i,
          activeIndex: index,
          probePath,
          comparisons
        }));
        continue;
      }

      frames.push(createFrame(before, "delete", `第 ${comparisons} 次真实键比较：槽 ${index} 的 ${slot.id}.key 等于目标键，命中首个匹配，准备将此槽改为墓碑。`, {
        targetKey: key,
        hashValue,
        homeIndex,
        probeStep: i,
        activeIndex: index,
        probePath,
        comparisons,
        foundIndex: index
      }));

      const after = cloneSlots(before);
      after[index] = { state: "deleted", key: slot.key, id: slot.id };
      const result = `已删除：${key}（槽 ${index}，节点 ${slot.id}，转为墓碑）`;
      frames.push(createFrame(after, "delete", `仅将槽 ${index} 从占用改为墓碑，保留原键“${slot.key}”和 ${slot.id} 用于墓碑说明，不移动任何其他槽；后续查找会跳过此墓碑并继续。`, {
        targetKey: key,
        hashValue,
        homeIndex,
        probeStep: i,
        activeIndex: index,
        probePath,
        comparisons,
        result,
        foundIndex: index,
        deletedIndex: index
      }));
      beginCommand(`删除键 ${key}`, frames);
      return;
    }

    const result = `未找到：${key}，未删除节点（${capacity} 次探测结束，比较 ${comparisons} 次）`;
    frames.push(createFrame(before, "delete", `${capacity} 次探测结束，未找到目标键，所有槽保持不变。`, {
      targetKey: key,
      hashValue,
      homeIndex,
      probeStep: capacity - 1,
      activeIndex: probePath[probePath.length - 1],
      probePath,
      comparisons,
      result
    }));
    beginCommand(`删除键 ${key}`, frames);
  }

  function clearHash() {
    const before = cloneSlots(slots);
    const after = createEmptySlots();
    const size = getSize(before);
    const tombstoneCount = getTombstoneCount(before);
    beginCommand("清空闭散列表", [
      createFrame(before, "clear", `准备清空 ${size} 个占用槽和 ${tombstoneCount} 个墓碑，保留当前键类型、探测方式及 ${capacity} 槽容量。`),
      createFrame(after, "clear", `${capacity} 个槽均已重置为从未使用的空槽，占用数和墓碑数均为 0，可以重新插入键。`, {
        result: "已清空闭散列表"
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

  keyTypeSelect.value = keyType;
  probeTypeSelect.value = probeType;
  capacityInput.value = String(capacity);
  keyInput.inputMode = "numeric";

  configForm.addEventListener("submit", (event) => {
    event.preventDefault();
    if (controller.isActive) {
      return;
    }

    const nextKeyType = keyTypeSelect.value;
    const nextProbeType = probeTypeSelect.value;
    const nextCapacity = Number(capacityInput.value);
    capacityInput.setCustomValidity("");
    delete operationResult.dataset.tone;

    if (!capacityInput.checkValidity() || !Number.isInteger(nextCapacity)
      || nextCapacity < MIN_CAPACITY || nextCapacity > MAX_CAPACITY) {
      const message = `槽位容量必须是 ${MIN_CAPACITY}～${MAX_CAPACITY} 的整数。`;
      capacityInput.setCustomValidity(message);
      capacityInput.setAttribute("aria-invalid", "true");
      operationResult.dataset.tone = "error";
      operationResult.textContent = message;
      capacityInput.reportValidity();
      return;
    }
    capacityInput.removeAttribute("aria-invalid");
    capacityInput.value = String(nextCapacity);

    if (nextKeyType === keyType && nextProbeType === probeType && nextCapacity === capacity) {
      operationResult.textContent = "设置未变化，当前数据和操作历史保持不变。";
      return;
    }

    keyType = nextKeyType;
    probeType = nextProbeType;
    capacity = nextCapacity;
    keyInput.inputMode = keyType === "integer" ? "numeric" : "text";
    keyInput.value = "";
    keyInput.setCustomValidity("");
    keyInput.removeAttribute("aria-invalid");
    slots = createEmptySlots();
    nextNodeNumber = 1;
    lastFrame = null;
    lastDescription = `设置已应用，槽位容量为 ${capacity}，所有槽位、操作结果和操作历史已清空。`;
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

  keyTypeSelect.addEventListener("change", () => {
    keyInput.inputMode = keyTypeSelect.value === "integer" ? "numeric" : "text";
    delete operationResult.dataset.tone;
  });

  probeTypeSelect.addEventListener("change", () => {
    delete operationResult.dataset.tone;
  });

  capacityInput.addEventListener("input", () => {
    capacityInput.setCustomValidity("");
    capacityInput.removeAttribute("aria-invalid");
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
    if (getSize(slots) === capacity) {
      showError(`散列表已有 ${capacity} 个占用槽，请先删除节点或清空散列表。`);
      return;
    }
    insertKey(key);
    keyInput.value = "";
  });

  deleteButton.addEventListener("click", () => {
    if (controller.isActive || getSize(slots) === 0) {
      return;
    }
    const key = readKey();
    if (key !== null) {
      deleteKey(key);
    }
  });

  findButton.addEventListener("click", () => {
    if (controller.isActive || getSize(slots) === 0) {
      return;
    }
    const key = readKey();
    if (key !== null) {
      findKey(key);
    }
  });

  clearButton.addEventListener("click", () => {
    if (!controller.isActive && (getSize(slots) > 0 || getTombstoneCount(slots) > 0)) {
      clearHash();
    }
  });
})();
