(() => {
  const MIN_SIZE = 1;
  const MAX_SIZE = 8;
  const queensDemo = document.querySelector(".visualization-demo");
  const queensForm = document.getElementById("queens-form");
  const input = document.getElementById("queens-n");
  const queensButton = document.getElementById("queens-button");
  const clearButton = document.getElementById("clear-button");
  const operationResult = document.getElementById("operation-result");
  const codeLines = [...document.querySelectorAll(".queens-code [data-line]")];
  const boardTable = document.getElementById("queens-board");
  const boardArray = document.getElementById("board-array");
  const expression = document.getElementById("queens-expression");
  const stackView = document.getElementById("recursion-stack");
  const currentRow = document.getElementById("current-row");
  const queenCountValue = document.getElementById("queen-count");
  const callCountValue = document.getElementById("call-count");
  const checkCountValue = document.getElementById("check-count");
  const backtrackCountValue = document.getElementById("backtrack-count");
  const maxDepthValue = document.getElementById("max-depth");
  const stepDescription = document.getElementById("step-description");

  function createIdleFrame(description = "等待执行 N 皇后搜索。", size = 4) {
    return {
      input: null,
      size,
      result: null,
      board: Array(size).fill(-1),
      calls: [],
      activeId: null,
      codeLine: 0,
      expression: "board[current] = i",
      trial: null,
      compared: null,
      conflicts: [],
      removed: null,
      callCount: 0,
      checkCount: 0,
      backtrackCount: 0,
      maxDepth: 0,
      showResult: false,
      description
    };
  }

  function clonePoint(point) {
    return point ? { ...point } : null;
  }

  function cloneFrame(frame) {
    return {
      ...frame,
      board: [...frame.board],
      calls: frame.calls.map((call) => ({ ...call })),
      trial: clonePoint(frame.trial),
      compared: clonePoint(frame.compared),
      conflicts: frame.conflicts.map(clonePoint),
      removed: clonePoint(frame.removed)
    };
  }

  function formatBoard(board) {
    return `[${board.join(", ")}]`;
  }

  let displayedFrame = createIdleFrame();

  function buildQueensFrames(size) {
    const frames = [];
    const board = Array(size).fill(-1);
    let calls = [];
    let currentTrial = null;
    let callCount = 0;
    let checkCount = 0;
    let backtrackCount = 0;
    let maxDepth = 0;

    function capture(description, {
      codeLine = 0,
      expressionText = "board[current] = i",
      activeId = calls.length > 0 ? calls[calls.length - 1].id : null,
      trial = currentTrial,
      compared = null,
      conflicts = [],
      removed = null,
      showResult = false,
      result = null
    } = {}) {
      frames.push({
        input: size,
        size,
        result,
        board: [...board],
        calls: calls.map((call) => ({ ...call })),
        activeId,
        codeLine,
        expression: expressionText,
        trial: clonePoint(trial),
        compared: clonePoint(compared),
        conflicts: conflicts.map(clonePoint),
        removed: clonePoint(removed),
        callCount,
        checkCount,
        backtrackCount,
        maxDepth,
        showResult,
        description
      });
    }

    capture(`准备创建 ${size}×${size} 棋盘，所有行的 board 值均为 −1。`, {
      codeLine: 1,
      expressionText: `board = [-1] * ${size}`,
      activeId: null,
      trial: null
    });

    function noConflicts(current) {
      for (const parent of calls) {
        parent.status = "waiting";
      }

      checkCount++;
      const check = {
        id: `C${checkCount}`,
        kind: "check",
        current,
        i: null,
        result: null,
        depth: calls.length + 1,
        status: "active"
      };
      calls.push(check);
      capture(`调用 noConflicts(board, ${current})，创建检测活动记录 ${check.id}。`, {
        codeLine: 12,
        expressionText: `noConflicts(board, ${current})`
      });

      for (let row = 0; row < current; row++) {
        check.i = row;
        const compared = { row, column: board[row] };
        const candidate = { row: current, column: board[current] };
        capture(`选取此前第 ${row} 行的皇后，与第 ${current} 行的当前位置比较。`, {
          codeLine: 13,
          expressionText: `i = ${row}`,
          compared
        });
        capture(`检查同列：board[${row}] 与 board[${current}] 是否相等。`, {
          codeLine: 14,
          expressionText: `${board[row]} == ${board[current]} ?`,
          compared
        });

        if (board[row] === board[current]) {
          const conflicts = [compared, candidate];
          check.status = "returning";
          check.result = false;
          capture(`第 ${row} 行与第 ${current} 行的皇后都在第 ${board[current]} 列，发生同列冲突。`, {
            codeLine: 15,
            expressionText: "return false（同列冲突）",
            compared,
            conflicts
          });
          calls.pop();
          calls[calls.length - 1].status = "active";
          capture(`noConflicts 返回 false，释放活动记录 ${check.id}。`, {
            codeLine: 15,
            expressionText: "返回值：false",
            compared,
            conflicts
          });
          return { legal: false, conflicts };
        }

        const rowDistance = current - row;
        const columnDistance = Math.abs(board[current] - board[row]);
        capture(`检查对角线：行距 ${rowDistance} 是否等于列距 ${columnDistance}。`, {
          codeLine: 16,
          expressionText: `${current} - ${row} == abs(${board[current]} - ${board[row]}) → ${rowDistance} == ${columnDistance} ?`,
          compared
        });

        if (rowDistance === columnDistance) {
          const conflicts = [compared, candidate];
          check.status = "returning";
          check.result = false;
          capture(`第 ${row} 行与第 ${current} 行的皇后行距和列距均为 ${rowDistance}，发生对角线冲突。`, {
            codeLine: 17,
            expressionText: "return false（对角线冲突）",
            compared,
            conflicts
          });
          calls.pop();
          calls[calls.length - 1].status = "active";
          capture(`noConflicts 返回 false，释放活动记录 ${check.id}。`, {
            codeLine: 17,
            expressionText: "返回值：false",
            compared,
            conflicts
          });
          return { legal: false, conflicts };
        }
      }

      check.status = "returning";
      check.result = true;
      capture(current === 0
        ? "第 0 行没有此前皇后需要比较，当前位置合法。"
        : `此前 ${current} 行均未产生同列或对角线冲突，当前位置合法。`, {
        codeLine: 18,
        expressionText: "return true"
      });
      calls.pop();
      calls[calls.length - 1].status = "active";
      capture(`noConflicts 返回 true，释放活动记录 ${check.id}。`, {
        codeLine: 18,
        expressionText: "返回值：true"
      });
      return { legal: true, conflicts: [] };
    }

    function visit(current) {
      for (const parent of calls) {
        parent.status = "waiting";
      }

      currentTrial = null;
      callCount++;
      const call = {
        id: `Q${callCount}`,
        kind: "queens",
        current,
        size,
        i: null,
        done: null,
        depth: calls.length + 1,
        status: "active"
      };
      calls.push(call);
      maxDepth = Math.max(maxDepth, calls.filter((item) => item.kind === "queens").length);

      capture(`调用 queens(board, ${current}, ${size})，创建活动记录 ${call.id}。`, {
        codeLine: 1,
        expressionText: `queens(board, ${current}, ${size})`
      });
      capture(`判断基准情况：current == size，即 ${current} == ${size} 是否成立。`, {
        codeLine: 2,
        expressionText: `${current} == ${size} ?`
      });

      if (current === size) {
        call.status = "returning";
        call.done = true;
        capture(`已放满 ${size} 行，找到一组有效解，当前调用返回 true。`, {
          codeLine: 3,
          expressionText: "return true（已放满所有行）"
        });
        calls.pop();
        capture(`释放活动记录 ${call.id}，将 true 交还上一层调用。`, {
          codeLine: 3,
          expressionText: "返回值：true"
        });
        return true;
      }

      for (let column = 0; column < size; column++) {
        currentTrial = null;
        capture(`循环变量 i = ${column}，准备在第 ${current} 行尝试第 ${column} 列。`, {
          codeLine: 4,
          expressionText: `i = ${column}`,
          trial: null
        });
        call.status = "active";
        call.i = column;
        call.done = null;
        board[current] = column;
        currentTrial = { row: current, column };
        capture(`在第 ${current} 行尝试第 ${column} 列，写入 board[${current}] = ${column}。`, {
          codeLine: 5,
          expressionText: `board[${current}] = ${column}`
        });
        capture(`检查第 ${current} 行、第 ${column} 列是否与此前皇后冲突。`, {
          codeLine: 6,
          expressionText: `if noConflicts(board, ${current}):`
        });

        const checkResult = noConflicts(current);
        if (checkResult.legal) {
          capture(`第 ${current} 行位置合法，递归处理第 ${current + 1} 行，当前调用等待返回。`, {
            codeLine: 7,
            expressionText: `done = queens(board, ${current + 1}, ${size})`
          });

          const done = visit(current + 1);
          call.status = "active";
          call.done = done;
          currentTrial = { row: current, column };
          capture(`子调用返回 ${done}，写入活动记录 ${call.id}.done。`, {
            codeLine: 7,
            expressionText: `done = ${done}`
          });
          capture(`判断 done：${done}，${done ? "子问题已经找到完整解。" : "子问题未找到完整解。"}`, {
            codeLine: 8,
            expressionText: `if ${done}:`
          });

          if (done) {
            call.status = "returning";
            currentTrial = null;
            capture("子问题已经成功，当前调用也返回 true，不再尝试其他列。", {
              codeLine: 9,
              expressionText: "return true（沿调用链传递成功）",
              trial: null
            });
            calls.pop();
            capture(`释放活动记录 ${call.id}，继续向上传递 true。`, {
              codeLine: 9,
              expressionText: "返回值：true",
              trial: null
            });
            return true;
          }
        }

        board[current] = -1;
        backtrackCount++;
        const removed = { row: current, column };
        currentTrial = null;
        capture(checkResult.legal
          ? `第 ${current + 1} 行及其后续行无解，撤销第 ${current} 行、第 ${column} 列的皇后，尝试下一列。`
          : `当前位置发生冲突，撤销第 ${current} 行、第 ${column} 列的皇后，尝试下一列。`, {
          codeLine: 10,
          expressionText: `board[${current}] = -1`,
          compared: null,
          conflicts: checkResult.conflicts,
          removed,
          trial: null
        });
      }

      call.status = "returning";
      call.done = false;
      currentTrial = null;
      capture(`第 ${current} 行的所有列均已尝试，当前调用返回 false。`, {
        codeLine: 11,
        expressionText: "return false（本行无解）",
        trial: null
      });
      calls.pop();
      capture(`释放活动记录 ${call.id}，将 false 交还上一层调用。`, {
        codeLine: 11,
        expressionText: "返回值：false",
        trial: null
      });
      return false;
    }

    const solved = visit(0);
    currentTrial = null;
    capture(solved
      ? `找到 ${size} 皇后的第一组解：${formatBoard(board)}，所有活动记录均已返回。`
      : `${size}×${size} 棋盘的所有搜索路径均已失败，${size} 皇后无解。`, {
      codeLine: solved ? 9 : 11,
      expressionText: solved ? `第一组解：${formatBoard(board)}` : "queens(board, 0, size) = false",
      activeId: null,
      trial: null,
      showResult: true,
      result: solved
    });
    return frames;
  }

  function samePoint(left, right, row, column) {
    return left?.row === row && left?.column === column
      || right?.row === row && right?.column === column;
  }

  function renderBoard(frame) {
    const caption = document.createElement("caption");
    caption.textContent = `${frame.size}×${frame.size} 棋盘（行、列从 0 开始）${frame.showResult ? frame.result ? "，第一组有效解" : "，无解" : ""}`;

    const thead = document.createElement("thead");
    const headerRow = document.createElement("tr");
    const corner = document.createElement("th");
    corner.scope = "col";
    corner.textContent = "行\\列";
    headerRow.append(corner);
    for (let column = 0; column < frame.size; column++) {
      const header = document.createElement("th");
      header.scope = "col";
      header.textContent = String(column);
      headerRow.append(header);
    }
    thead.append(headerRow);

    const tbody = document.createElement("tbody");
    for (let row = 0; row < frame.size; row++) {
      const tableRow = document.createElement("tr");
      const rowHeader = document.createElement("th");
      rowHeader.scope = "row";
      rowHeader.textContent = String(row);
      tableRow.append(rowHeader);

      for (let column = 0; column < frame.size; column++) {
        const cell = document.createElement("td");
        const hasQueen = frame.board[row] === column;
        const isTrial = samePoint(frame.trial, null, row, column);
        const isCompared = samePoint(frame.compared, null, row, column);
        const isConflict = frame.conflicts.some((point) => point.row === row && point.column === column);
        const isRemoved = samePoint(frame.removed, null, row, column);
        const states = [];
        cell.classList.toggle("has-queen", hasQueen);
        cell.classList.toggle("is-trial", isTrial);
        cell.classList.toggle("is-compared", isCompared);
        cell.classList.toggle("is-conflict", isConflict);
        cell.classList.toggle("is-removed", isRemoved);
        cell.textContent = hasQueen ? "Q" : "";
        if (hasQueen) states.push("有皇后");
        if (isTrial) states.push("当前尝试");
        if (isCompared) states.push("正在比较");
        if (isConflict) states.push("冲突位置");
        if (isRemoved) states.push("皇后已撤销");
        cell.setAttribute("aria-label", `第 ${row} 行，第 ${column} 列，${states.length > 0 ? states.join("，") : "空位"}`);
        tableRow.append(cell);
      }
      tbody.append(tableRow);
    }

    boardTable.classList.toggle("is-solved", frame.showResult && frame.result === true);
    boardTable.replaceChildren(caption, thead, tbody);
    boardArray.textContent = formatBoard(frame.board);
  }

  function createField(label, value) {
    const field = document.createElement("div");
    field.className = "queens-field";
    const fieldLabel = document.createElement("span");
    fieldLabel.className = "queens-field-label";
    fieldLabel.textContent = label;
    const fieldValue = document.createElement("span");
    fieldValue.className = "queens-field-value";
    fieldValue.textContent = value === null ? "—" : String(value);
    field.append(fieldLabel, fieldValue);
    return field;
  }

  function renderStack(frame) {
    if (frame.calls.length === 0) {
      const empty = document.createElement("li");
      empty.className = "queens-stack-empty";
      const title = document.createElement("strong");
      title.textContent = "调用栈为空";
      const hint = document.createElement("span");
      hint.textContent = frame.showResult
        ? "所有活动记录均已返回，搜索完成。"
        : "开始搜索后，这里会按栈顶在上的顺序显示 queens 与 noConflicts 活动记录。";
      empty.append(title, hint);
      stackView.replaceChildren(empty);
      return;
    }

    const items = frame.calls.slice().reverse().map((call, index) => {
      const item = document.createElement("li");
      item.className = "queens-frame-item";
      const card = document.createElement("div");
      const isActive = frame.activeId === call.id;
      const isCheck = call.kind === "check";
      card.className = "queens-frame";
      card.classList.toggle("is-active", isActive);
      card.classList.toggle("is-check", isCheck);
      card.classList.toggle("is-returning", call.status === "returning");
      card.setAttribute("role", "img");

      const header = document.createElement("div");
      header.className = "queens-frame-header";
      const name = document.createElement("span");
      name.className = "queens-frame-name";
      name.textContent = isCheck ? `noConflicts(current=${call.current})` : `queens(current=${call.current})`;
      const depth = document.createElement("span");
      depth.className = "queens-frame-depth";
      depth.textContent = `栈层 ${call.depth}`;
      header.append(name, depth);

      const fields = document.createElement("div");
      fields.className = "queens-fields";
      if (isCheck) {
        fields.append(
          createField("current", call.current),
          createField("i", call.i),
          createField("result", call.result)
        );
        card.setAttribute("aria-label", `检测活动记录 ${call.id}，current 为 ${call.current}，i 为 ${call.i ?? "未赋值"}，result 为 ${call.result ?? "未赋值"}${index === 0 ? "，栈顶" : ""}${isActive ? "，当前活动调用" : ""}`);
      } else {
        fields.append(
          createField("current", call.current),
          createField("size", call.size),
          createField("i", call.i),
          createField("done", call.done)
        );
        card.setAttribute("aria-label", `递归活动记录 ${call.id}，current 为 ${call.current}，size 为 ${call.size}，i 为 ${call.i ?? "未赋值"}，done 为 ${call.done ?? "未赋值"}${index === 0 ? "，栈顶" : ""}${isActive ? "，当前活动调用" : call.status === "waiting" ? "，等待子调用返回" : ""}`);
      }
      card.append(header, fields);
      item.append(card);
      return item;
    });

    stackView.replaceChildren(...items);
  }

  function updateAlgorithmControls(controller) {
    const isActive = controller.isActive;
    input.disabled = isActive;
    queensButton.disabled = isActive;
    clearButton.disabled = isActive || displayedFrame.input === null;
  }

  function renderQueens(frame, controller) {
    const currentFrame = frame || displayedFrame;
    for (const line of codeLines) {
      line.classList.toggle("is-active", Number(line.dataset.line) === currentFrame.codeLine);
    }

    renderBoard(currentFrame);
    renderStack(currentFrame);
    expression.value = currentFrame.expression;
    const activeCall = currentFrame.calls.find((call) => call.id === currentFrame.activeId);
    const queenCount = currentFrame.board.filter((column) => column >= 0).length;
    currentRow.value = activeCall ? String(activeCall.current) : "—";
    queenCountValue.value = `${queenCount} / ${currentFrame.size}`;
    callCountValue.value = String(currentFrame.callCount);
    checkCountValue.value = String(currentFrame.checkCount);
    backtrackCountValue.value = String(currentFrame.backtrackCount);
    maxDepthValue.value = String(currentFrame.maxDepth);
    stepDescription.textContent = currentFrame.description;
    updateAlgorithmControls(controller);
  }

  const controller = new window.DSV.AnimationController({
    visualizationPanel: document.getElementById("visualization-panel"),
    canvasTarget: queensDemo,
    preferencePrefix: "recursive-queens",
    onRender: renderQueens,
    onComplete(command) {
      displayedFrame = cloneFrame(command.frames[command.frames.length - 1]);
    },
    onRestore(before) {
      displayedFrame = cloneFrame(before);
      displayedFrame.description = "已恢复到此操作之前的状态。";
    },
    onStatus(message) {
      delete operationResult.dataset.tone;
      operationResult.textContent = message;
    }
  });

  function beginCommand(label, result, frames) {
    controller.beginCommand({ label, result, frames, before: cloneFrame(displayedFrame) });
  }

  function calculate(size) {
    const frames = buildQueensFrames(size);
    const finalFrame = frames[frames.length - 1];
    const result = finalFrame.result
      ? `找到 ${size} 皇后的第一组解：${formatBoard(finalFrame.board)}`
      : `${size} 皇后无解，所有搜索路径均已回溯`;
    beginCommand(`寻找 ${size} 皇后的第一个解`, result, frames);
  }

  function reset() {
    const before = cloneFrame(displayedFrame);
    const size = displayedFrame.size;
    before.description = "准备重置 N 皇后搜索，清除棋盘、调用栈和结果。";
    beginCommand("重置 N 皇后搜索", "已重置 N 皇后搜索", [
      before,
      createIdleFrame("棋盘和调用栈已清空，等待新的输入。", size),
      createIdleFrame("已重置，可以输入新的 N。", size)
    ]);
  }

  function readInput() {
    input.setCustomValidity("");
    if (!input.checkValidity()) {
      input.setAttribute("aria-invalid", "true");
      operationResult.dataset.tone = "error";
      operationResult.textContent = `输入无效：请输入 ${MIN_SIZE} 到 ${MAX_SIZE} 的整数。`;
      input.reportValidity();
      return null;
    }

    const size = input.valueAsNumber;
    if (!Number.isInteger(size) || size < MIN_SIZE || size > MAX_SIZE) {
      input.setCustomValidity(`请输入 ${MIN_SIZE} 到 ${MAX_SIZE} 之间的整数。`);
      input.setAttribute("aria-invalid", "true");
      operationResult.dataset.tone = "error";
      operationResult.textContent = `输入无效：请输入 ${MIN_SIZE} 到 ${MAX_SIZE} 的整数。`;
      input.reportValidity();
      return null;
    }

    input.removeAttribute("aria-invalid");
    delete operationResult.dataset.tone;
    return size;
  }

  queensForm.addEventListener("submit", (event) => {
    event.preventDefault();
    if (controller.isActive) {
      return;
    }
    const size = readInput();
    if (size !== null) {
      calculate(size);
    }
  });

  queensForm.addEventListener("invalid", () => {
    input.setAttribute("aria-invalid", "true");
    operationResult.dataset.tone = "error";
    operationResult.textContent = `输入无效：请输入 ${MIN_SIZE} 到 ${MAX_SIZE} 的整数。`;
  }, true);

  input.addEventListener("input", () => {
    input.setCustomValidity("");
    input.removeAttribute("aria-invalid");
    delete operationResult.dataset.tone;
  });

  clearButton.addEventListener("click", () => {
    if (!controller.isActive && displayedFrame.input !== null) {
      reset();
    }
  });
})();
