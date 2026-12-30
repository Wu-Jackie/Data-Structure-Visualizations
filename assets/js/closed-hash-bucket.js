(() => {
  const BUCKET_COUNT = 11;
  const BUCKET_SIZE = 3;
  const OVERFLOW_START = BUCKET_COUNT * BUCKET_SIZE;
  const OVERFLOW_SIZE = 7;
  const CAPACITY = OVERFLOW_START + OVERFLOW_SIZE;
  const MIN_INTEGER = -9999;
  const MAX_INTEGER = 9999;

  const hashDemo = document.querySelector(".visualization-demo");
  const configForm = document.getElementById("closed-hash-bucket-config-form");
  const keyTypeSelect = document.getElementById("closed-hash-bucket-key-type");
  const applyConfigButton = document.getElementById("apply-config-button");
  const operationForm = document.getElementById("closed-hash-bucket-form");
  const keyInput = document.getElementById("closed-hash-bucket-key");
  const insertButton = document.getElementById("insert-button");
  const deleteButton = document.getElementById("delete-button");
  const findButton = document.getElementById("find-button");
  const clearButton = document.getElementById("clear-button");
  const operationResult = document.getElementById("operation-result");
  const operationSlot = document.getElementById("closed-hash-bucket-operation-slot");
  const bucketGroups = document.getElementById("closed-hash-bucket-groups");
  const hashViewport = document.getElementById("closed-hash-bucket-viewport");
  const sizeValue = document.getElementById("size-value");
  const overflowCountValue = document.getElementById("overflow-count-value");
  const tombstoneCountValue = document.getElementById("tombstone-count-value");
  const loadFactorValue = document.getElementById("load-factor-value");
  const homeBucketValue = document.getElementById("home-bucket-value");
  const currentIndexValue = document.getElementById("current-index-value");
  const comparisonCountValue = document.getElementById("comparison-count-value");
  const resultValue = document.getElementById("result-value");
  const stepDescription = document.getElementById("step-description");

  let keyType = "integer";
  let slots = createEmptySlots();
  let nextNodeNumber = 1;
  let lastDescription = "当前有 11 个空主桶和 7 个溢出槽。输入整数并点击“插入”，从目标桶开始检查。";
  let lastResult = null;
  let lastFrame = null;

  function createEmptySlots() {
    return Array.from({ length: CAPACITY }, () => ({ state: "empty", key: null, id: null }));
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

  function getOverflowCount(source) {
    return source.slice(OVERFLOW_START).reduce((total, slot) => total + (slot.state === "occupied" ? 1 : 0), 0);
  }

  function getScanOrder(homeBucket) {
    const homeStart = homeBucket * BUCKET_SIZE;
    return [
      ...Array.from({ length: BUCKET_SIZE }, (_, offset) => homeStart + offset),
      ...Array.from({ length: OVERFLOW_SIZE }, (_, offset) => OVERFLOW_START + offset)
    ];
  }

  function describeSlotLocation(index) {
    return index >= OVERFLOW_START
      ? `溢出区槽 ${index}`
      : `主桶 ${Math.floor(index / BUCKET_SIZE)} 的槽 ${index}`;
  }

  function createFrame(source, operation, description, {
    targetKey = null,
    hashValue = null,
    homeBucket = null,
    activeIndex = null,
    scanPath = [],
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
      homeBucket,
      activeIndex,
      scanPath: [...scanPath],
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
      homeBucket: lastFrame.homeBucket,
      activeIndex: lastFrame.activeIndex,
      scanPath: lastFrame.scanPath,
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

  function calculateHash(key) {
    if (keyType === "integer") {
      const hashValue = Number(key);
      return { hashValue, homeBucket: mod(hashValue, BUCKET_COUNT) };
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
    return { hashValue, homeBucket: mod(hashValue, BUCKET_COUNT) };
  }

  function describeHash(key, hashValue, homeBucket) {
    const hashDescription = keyType === "integer"
      ? `整数键“${key}”的原始哈希值为 ${hashValue}`
      : `字符串键“${key}”按 Unicode 码点执行 32 位 ELF 哈希，得到无符号哈希值 ${hashValue}`;
    return `${hashDescription}；home = mod(${hashValue}, ${BUCKET_COUNT}) = ${homeBucket}。`;
  }

  function renderOperation(frame) {
    if (frame.targetKey === null) {
      const hint = document.createElement("span");
      hint.className = "closed-hash-bucket-operation-hint";
      hint.textContent = "目标键、home 计算和当前槽位检查在这里显示";
      operationSlot.replaceChildren(hint);
      return;
    }

    const operationNames = { insert: "插入", find: "查找", delete: "删除" };
    const label = document.createElement("span");
    label.className = "closed-hash-bucket-operation-label";
    label.textContent = `${operationNames[frame.operation] || "当前"}操作`;

    const target = document.createElement("span");
    target.className = "closed-hash-bucket-operation-key";
    target.textContent = `目标键：${frame.targetKey}`;

    const formula = document.createElement("span");
    formula.className = "closed-hash-bucket-formula";
    formula.textContent = `home = mod(${frame.hashValue}, ${BUCKET_COUNT}) = ${frame.homeBucket}`;

    const hint = document.createElement("span");
    hint.className = "closed-hash-bucket-operation-hint";
    if (frame.activeIndex === null) {
      const homeStart = frame.homeBucket * BUCKET_SIZE;
      hint.textContent = `目标桶 ${frame.homeBucket} 对应槽 ${homeStart}～${homeStart + BUCKET_SIZE - 1}；三个槽均占用时，依次检查共享溢出槽 ${OVERFLOW_START}～${CAPACITY - 1}。`;
    } else {
      hint.textContent = `当前检查${describeSlotLocation(frame.activeIndex)}；这是第 ${frame.scanPath.length} 次槽位检查，已进行 ${frame.comparisons} 次真实键比较。`;
    }

    operationSlot.replaceChildren(label, target, formula, hint);
  }

  function createSlotElement(slot, index, frame, scannedIndices) {
    const item = document.createElement("li");
    const isCurrent = frame.activeIndex === index;
    const isScanned = scannedIndices.has(index);
    const isFound = frame.foundIndex === index;
    const isNew = frame.newId !== null && slot.id === frame.newId;
    const isRemoved = frame.deletedIndex === index;
    const location = index >= OVERFLOW_START ? "overflow" : String(Math.floor(index / BUCKET_SIZE));

    item.className = "closed-hash-bucket-slot";
    item.classList.toggle("is-empty", slot.state === "empty");
    item.classList.toggle("is-occupied", slot.state === "occupied");
    item.classList.toggle("is-deleted", slot.state === "deleted");
    item.classList.toggle("is-current", isCurrent);
    item.classList.toggle("is-scanned", isScanned);
    item.classList.toggle("is-found", isFound);
    item.classList.toggle("is-new", isNew);
    item.classList.toggle("is-removed", isRemoved);
    item.dataset.index = String(index);
    item.dataset.bucket = location;
    item.dataset.state = slot.state;
    item.dataset.key = slot.key === null ? "" : slot.key;
    item.dataset.id = slot.id === null ? "" : slot.id;

    const header = document.createElement("span");
    header.className = "closed-hash-bucket-slot-header";
    const indexLabel = document.createElement("span");
    indexLabel.className = "closed-hash-bucket-slot-index";
    indexLabel.textContent = `槽 ${index}`;
    const stateLabel = document.createElement("span");
    stateLabel.className = "closed-hash-bucket-slot-state";
    const stateNames = { empty: "空槽", occupied: "占用", deleted: "墓碑" };
    stateLabel.textContent = stateNames[slot.state];
    header.append(indexLabel, stateLabel);

    const keyValue = document.createElement("span");
    keyValue.className = "closed-hash-bucket-slot-key";
    keyValue.textContent = slot.state === "empty"
      ? "key：∅"
      : slot.state === "deleted" ? `原值 key：${slot.key}` : `key：${slot.key}`;

    const idValue = document.createElement("span");
    idValue.className = "closed-hash-bucket-slot-id";
    idValue.textContent = `id：${slot.id || "—"}`;
    item.append(header, keyValue, idValue);

    const keyDescription = slot.state === "empty"
      ? "∅"
      : slot.state === "deleted" ? `原键“${slot.key}”` : `“${slot.key}”`;
    const transientStates = [];
    if (isFound) transientStates.push("查找命中");
    if (isNew) transientStates.push("新写入节点");
    if (isRemoved) transientStates.push("刚转为墓碑");
    item.setAttribute("aria-label", `${describeSlotLocation(index)}，状态：${stateNames[slot.state]}，键：${keyDescription}，id：${slot.id || "无"}，${isCurrent ? "是当前检查槽" : "不是当前检查槽"}，${isScanned ? "已检查" : "尚未检查"}${transientStates.length > 0 ? `，${transientStates.join("，")}` : ""}`);
    return item;
  }

  function renderBuckets(frame) {
    const typeDescription = keyType === "integer" ? "整数" : "字符串";
    bucketGroups.setAttribute("aria-label", `闭散列表分桶结构，${BUCKET_COUNT} 个主桶，每桶 ${BUCKET_SIZE} 槽，另有 ${OVERFLOW_SIZE} 个共享溢出槽，键类型为${typeDescription}`);
    const scannedIndices = new Set(frame.scanPath);
    const groups = [];

    for (let groupIndex = 0; groupIndex <= BUCKET_COUNT; groupIndex++) {
      const isOverflow = groupIndex === BUCKET_COUNT;
      const start = isOverflow ? OVERFLOW_START : groupIndex * BUCKET_SIZE;
      const length = isOverflow ? OVERFLOW_SIZE : BUCKET_SIZE;
      const group = document.createElement("li");
      group.className = "closed-hash-bucket-group";
      group.classList.toggle("is-overflow", isOverflow);
      group.classList.toggle("is-target", !isOverflow && frame.homeBucket === groupIndex);
      group.dataset.bucketIndex = isOverflow ? "overflow" : String(groupIndex);

      const header = document.createElement("div");
      header.className = "closed-hash-bucket-group-header";
      const title = document.createElement("span");
      title.textContent = isOverflow ? "共享溢出区" : `主桶 ${groupIndex}`;
      const range = document.createElement("span");
      range.textContent = `槽 ${start}～${start + length - 1}`;
      header.append(title, range);

      const slotList = document.createElement("ol");
      slotList.className = "closed-hash-bucket-slots";
      slotList.setAttribute("aria-label", isOverflow
        ? `共享溢出区，共 ${OVERFLOW_SIZE} 个槽`
        : `主桶 ${groupIndex}，共 ${BUCKET_SIZE} 个槽`);
      for (let index = start; index < start + length; index++) {
        slotList.append(createSlotElement(frame.slots[index], index, frame, scannedIndices));
      }

      group.append(header, slotList);
      groups.push(group);
    }

    bucketGroups.replaceChildren(...groups);
  }

  function updateAlgorithmControls(controller) {
    const isActive = controller.isActive;
    const size = getSize(slots);
    const tombstoneCount = getTombstoneCount(slots);
    keyTypeSelect.disabled = isActive;
    applyConfigButton.disabled = isActive;
    keyInput.disabled = isActive;
    insertButton.disabled = isActive || size === CAPACITY;
    deleteButton.disabled = isActive || size === 0;
    findButton.disabled = isActive || size === 0;
    clearButton.disabled = isActive || (size === 0 && tombstoneCount === 0);
  }

  function renderHash(frame, controller) {
    const currentFrame = frame || createIdleFrame();
    const size = getSize(currentFrame.slots);
    const tombstoneCount = getTombstoneCount(currentFrame.slots);
    const overflowCount = getOverflowCount(currentFrame.slots);

    renderOperation(currentFrame);
    renderBuckets(currentFrame);

    if (currentFrame.operation === "clear" && size === 0 && tombstoneCount === 0) {
      hashViewport.scrollTop = 0;
      hashViewport.scrollLeft = 0;
    }

    sizeValue.value = `${size} / ${CAPACITY}`;
    overflowCountValue.value = `${overflowCount} / ${OVERFLOW_SIZE}`;
    tombstoneCountValue.value = String(tombstoneCount);
    loadFactorValue.value = (size / CAPACITY).toFixed(2);
    homeBucketValue.value = currentFrame.homeBucket === null ? "—" : String(currentFrame.homeBucket);
    currentIndexValue.value = currentFrame.activeIndex === null ? "—" : String(currentFrame.activeIndex);
    comparisonCountValue.value = String(currentFrame.comparisons);
    resultValue.value = currentFrame.result === null ? "—" : currentFrame.result;
    stepDescription.textContent = currentFrame.description;
    updateAlgorithmControls(controller);
  }

  const controller = new window.DSV.AnimationController({
    visualizationPanel: document.getElementById("visualization-panel"),
    canvasTarget: hashDemo,
    preferencePrefix: "closed-hash-bucket",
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
    const { hashValue, homeBucket } = calculateHash(key);
    const scanOrder = getScanOrder(homeBucket);
    const scanPath = [];
    const homeEnd = homeBucket * BUCKET_SIZE + BUCKET_SIZE - 1;
    const frames = [createFrame(before, "insert", `${describeHash(key, hashValue, homeBucket)} 先顺序检查目标桶的三个槽；若均占用，再检查共享溢出区。遇到第一个墓碑或空槽立即写入，不检查重复键。`, {
      targetKey: key,
      hashValue,
      homeBucket
    })];

    for (const index of scanOrder) {
      const slot = before[index];
      scanPath.push(index);

      if (slot.state === "occupied") {
        const nextStep = index === homeEnd
          ? "目标桶的三个槽均占用，转入共享溢出区"
          : "继续检查扫描顺序中的下一槽";
        frames.push(createFrame(before, "insert", `第 ${scanPath.length} 次槽位检查：${describeSlotLocation(index)}由 ${slot.id} 占用。插入不比较键，即使键相同也允许重复键独立占槽；${nextStep}。`, {
          targetKey: key,
          hashValue,
          homeBucket,
          activeIndex: index,
          scanPath,
          comparisons: 0
        }));
        continue;
      }

      const after = cloneSlots(before);
      const id = `N${nextNodeNumber++}`;
      after[index] = { state: "occupied", key, id };
      const result = `已插入：${key}（槽 ${index}，节点 ${id}，检查 ${scanPath.length} 次）`;
      const slotDescription = slot.state === "deleted"
        ? `${describeSlotLocation(index)}是墓碑，立即复用此槽，将 ${id} 写入为占用状态`
        : `${describeSlotLocation(index)}是从未使用的空槽，立即将 ${id} 写入为占用状态`;
      frames.push(createFrame(after, "insert", `${slotDescription}。插入完成，键比较次数保持 0，当前共有 ${getSize(after)} 个元素。`, {
        targetKey: key,
        hashValue,
        homeBucket,
        activeIndex: index,
        scanPath,
        comparisons: 0,
        result,
        newId: id
      }));
      beginCommand(`插入键 ${key}`, frames);
      return;
    }

    const result = `插入失败：${key}，目标桶 ${homeBucket} 与共享溢出区均无可用槽（检查 ${scanPath.length} 次）`;
    frames.push(createFrame(before, "insert", `目标桶的 ${BUCKET_SIZE} 个槽和共享溢出区的 ${OVERFLOW_SIZE} 个槽均为占用状态，其他主桶不能替代目标桶，散列表保持不变。当前共有 ${getSize(before)} 个元素。`, {
      targetKey: key,
      hashValue,
      homeBucket,
      activeIndex: scanPath[scanPath.length - 1],
      scanPath,
      comparisons: 0,
      result
    }));
    beginCommand(`插入键 ${key}`, frames);
  }

  function findKey(key) {
    const snapshot = cloneSlots(slots);
    const { hashValue, homeBucket } = calculateHash(key);
    const scanPath = [];
    const frames = [createFrame(snapshot, "find", `${describeHash(key, hashValue, homeBucket)} 从目标桶开始顺序查找，必要时进入共享溢出区；占用槽进行真实键比较，墓碑跳过，从未使用的空槽会终止查找。`, {
      targetKey: key,
      hashValue,
      homeBucket
    })];
    let comparisons = 0;

    for (const index of getScanOrder(homeBucket)) {
      const slot = snapshot[index];
      scanPath.push(index);

      if (slot.state === "deleted") {
        frames.push(createFrame(snapshot, "find", `第 ${scanPath.length} 次槽位检查：${describeSlotLocation(index)}是墓碑，保留原键“${slot.key}”和 ${slot.id} 供说明；跳过墓碑且不比较键，继续查找。`, {
          targetKey: key,
          hashValue,
          homeBucket,
          activeIndex: index,
          scanPath,
          comparisons
        }));
        continue;
      }

      if (slot.state === "empty") {
        const result = `未找到：${key}（遇到空槽，检查 ${scanPath.length} 次，比较 ${comparisons} 次）`;
        frames.push(createFrame(snapshot, "find", `第 ${scanPath.length} 次槽位检查：${describeSlotLocation(index)}是从未使用的空槽，目标键不可能位于后续扫描位置，停止查找，未命中。`, {
          targetKey: key,
          hashValue,
          homeBucket,
          activeIndex: index,
          scanPath,
          comparisons,
          result
        }));
        beginCommand(`查找键 ${key}`, frames, false);
        return;
      }

      comparisons++;
      if (slot.key === key) {
        const result = `找到：${key}（槽 ${index}，节点 ${slot.id}，检查 ${scanPath.length} 次，比较 ${comparisons} 次）`;
        frames.push(createFrame(snapshot, "find", `第 ${comparisons} 次真实键比较：${describeSlotLocation(index)}的 ${slot.id}.key 等于目标键，命中扫描顺序中的首个匹配，立即停止查找。`, {
          targetKey: key,
          hashValue,
          homeBucket,
          activeIndex: index,
          scanPath,
          comparisons,
          result,
          foundIndex: index
        }));
        beginCommand(`查找键 ${key}`, frames, false);
        return;
      }

      frames.push(createFrame(snapshot, "find", `第 ${comparisons} 次真实键比较：${describeSlotLocation(index)}的 ${slot.id}.key 不等于目标键，继续按主桶优先、溢出区其次的顺序查找。`, {
        targetKey: key,
        hashValue,
        homeBucket,
        activeIndex: index,
        scanPath,
        comparisons
      }));
    }

    const result = `未找到：${key}（检查 ${scanPath.length} 次，比较 ${comparisons} 次）`;
    frames.push(createFrame(snapshot, "find", `目标桶和共享溢出区均已检查完毕，未找到目标键，查找未命中。`, {
      targetKey: key,
      hashValue,
      homeBucket,
      activeIndex: scanPath[scanPath.length - 1],
      scanPath,
      comparisons,
      result
    }));
    beginCommand(`查找键 ${key}`, frames, false);
  }

  function deleteKey(key) {
    const before = cloneSlots(slots);
    const { hashValue, homeBucket } = calculateHash(key);
    const scanPath = [];
    const frames = [createFrame(before, "delete", `${describeHash(key, hashValue, homeBucket)} 先按主桶优先、溢出区其次的顺序定位首个匹配；删除只会把占用槽改为墓碑，不移动其他槽。`, {
      targetKey: key,
      hashValue,
      homeBucket
    })];
    let comparisons = 0;

    for (const index of getScanOrder(homeBucket)) {
      const slot = before[index];
      scanPath.push(index);

      if (slot.state === "deleted") {
        frames.push(createFrame(before, "delete", `第 ${scanPath.length} 次槽位检查：${describeSlotLocation(index)}是墓碑，跳过且不比较键，继续定位首个匹配。`, {
          targetKey: key,
          hashValue,
          homeBucket,
          activeIndex: index,
          scanPath,
          comparisons
        }));
        continue;
      }

      if (slot.state === "empty") {
        const result = `未找到：${key}，未删除节点（遇到空槽，比较 ${comparisons} 次）`;
        frames.push(createFrame(before, "delete", `第 ${scanPath.length} 次槽位检查：遇到从未使用的${describeSlotLocation(index)}，停止定位；目标键不存在，所有槽保持不变。`, {
          targetKey: key,
          hashValue,
          homeBucket,
          activeIndex: index,
          scanPath,
          comparisons,
          result
        }));
        beginCommand(`删除键 ${key}`, frames);
        return;
      }

      comparisons++;
      if (slot.key !== key) {
        frames.push(createFrame(before, "delete", `第 ${comparisons} 次真实键比较：${describeSlotLocation(index)}的 ${slot.id}.key 不等于目标键，继续定位首个匹配。`, {
          targetKey: key,
          hashValue,
          homeBucket,
          activeIndex: index,
          scanPath,
          comparisons
        }));
        continue;
      }

      frames.push(createFrame(before, "delete", `第 ${comparisons} 次真实键比较：${describeSlotLocation(index)}的 ${slot.id}.key 等于目标键，命中首个匹配，准备将此槽改为墓碑。`, {
        targetKey: key,
        hashValue,
        homeBucket,
        activeIndex: index,
        scanPath,
        comparisons,
        foundIndex: index
      }));

      const after = cloneSlots(before);
      after[index] = { state: "deleted", key: slot.key, id: slot.id };
      const result = `已删除：${key}（槽 ${index}，节点 ${slot.id}，转为墓碑）`;
      frames.push(createFrame(after, "delete", `仅将${describeSlotLocation(index)}从占用改为墓碑，保留原键“${slot.key}”和 ${slot.id} 用于墓碑说明，不移动任何其他槽；后续查找会跳过此墓碑并继续。`, {
        targetKey: key,
        hashValue,
        homeBucket,
        activeIndex: index,
        scanPath,
        comparisons,
        result,
        foundIndex: index,
        deletedIndex: index
      }));
      beginCommand(`删除键 ${key}`, frames);
      return;
    }

    const result = `未找到：${key}，未删除节点（检查 ${scanPath.length} 次，比较 ${comparisons} 次）`;
    frames.push(createFrame(before, "delete", `目标桶和共享溢出区均已检查完毕，未找到目标键，所有槽保持不变。`, {
      targetKey: key,
      hashValue,
      homeBucket,
      activeIndex: scanPath[scanPath.length - 1],
      scanPath,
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
    beginCommand("清空闭散列表（分桶）", [
      createFrame(before, "clear", `准备清空 ${size} 个元素和 ${tombstoneCount} 个墓碑，保留当前键类型及 11 × 3 + 7 的分桶结构。`),
      createFrame(after, "clear", `${CAPACITY} 个槽均已重置为从未使用的空槽，元素数和墓碑数均为 0，可以重新插入键。`, {
        result: "已清空闭散列表（分桶）"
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
  keyInput.inputMode = "numeric";

  configForm.addEventListener("submit", (event) => {
    event.preventDefault();
    if (controller.isActive) {
      return;
    }

    const nextKeyType = keyTypeSelect.value;
    delete operationResult.dataset.tone;
    if (nextKeyType === keyType) {
      operationResult.textContent = "设置未变化，当前数据和操作历史保持不变。";
      return;
    }

    keyType = nextKeyType;
    keyInput.inputMode = keyType === "integer" ? "numeric" : "text";
    keyInput.value = "";
    keyInput.setCustomValidity("");
    keyInput.removeAttribute("aria-invalid");
    slots = createEmptySlots();
    nextNodeNumber = 1;
    lastFrame = null;
    lastDescription = "设置已应用，所有槽位、操作结果和操作历史已清空。";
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
    if (getSize(slots) === CAPACITY) {
      showError(`散列表已有 ${CAPACITY} 个占用槽，请先删除节点或清空散列表。`);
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
