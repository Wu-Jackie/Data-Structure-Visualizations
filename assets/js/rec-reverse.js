(() => {
  const MAX_CHARACTERS = 10;
  const reverseDemo = document.querySelector(".visualization-demo");
  const reverseForm = document.getElementById("reverse-form");
  const input = document.getElementById("reverse-word");
  const reverseButton = document.getElementById("reverse-button");
  const clearButton = document.getElementById("clear-button");
  const operationResult = document.getElementById("operation-result");
  const codeLines = [...document.querySelectorAll("#reverse-code [data-line]")];
  const expression = document.getElementById("reverse-expression");
  const stackView = document.getElementById("recursion-stack");
  const currentWord = document.getElementById("current-word");
  const callCountValue = document.getElementById("call-count");
  const returnCountValue = document.getElementById("return-count");
  const maxDepthValue = document.getElementById("max-depth");
  const stepDescription = document.getElementById("step-description");

  function quote(value) {
    return JSON.stringify(value);
  }

  function createIdleFrame(description = "等待执行递归反转。") {
    return {
      input: null,
      result: null,
      calls: [],
      activeId: null,
      codeLine: 0,
      expression: "reverse(word) = reverse(word[1:]) + word[0]",
      callCount: 0,
      returnCount: 0,
      maxDepth: 0,
      showResult: false,
      description
    };
  }

  function cloneFrame(frame) {
    return { ...frame, calls: frame.calls.map((call) => ({ ...call })) };
  }

  let displayedFrame = createIdleFrame();
  let lastDescription = displayedFrame.description;

  function buildReverseFrames(value) {
    const characters = Array.from(value);
    const result = characters.slice().reverse().join("");
    const frames = [];
    let calls = [];
    let callCount = 0;
    let returnCount = 0;
    let maxDepth = 0;

    function capture(description, {
      codeLine = 0,
      expressionText = "reverse(word) = reverse(word[1:]) + word[0]",
      activeId = calls[calls.length - 1]?.id || null,
      showResult = false
    } = {}) {
      frames.push({
        input: value,
        result,
        calls: calls.map((call) => ({ ...call })),
        activeId,
        codeLine,
        expression: expressionText,
        callCount,
        returnCount,
        maxDepth,
        showResult,
        description
      });
    }

    capture(`准备计算 reverse(${quote(value)})，从函数入口开始。`, {
      codeLine: 1,
      expressionText: `reverse(${quote(value)})`,
      activeId: null
    });

    function visit(parts) {
      for (const parent of calls) {
        parent.status = "waiting";
      }

      const word = parts.join("");
      callCount++;
      const call = {
        id: `C${callCount}`,
        word,
        depth: calls.length + 1,
        subProblem: null,
        subSolution: null,
        solution: null,
        status: "active"
      };
      calls.push(call);
      maxDepth = Math.max(maxDepth, calls.length);

      capture(`调用 reverse(${quote(word)})，创建活动记录 ${call.id}。`, {
        codeLine: 1,
        expressionText: `reverse(${quote(word)})`
      });
      capture(`判断基准情况：${quote(word)} 是否为空字符串。`, {
        codeLine: 2,
        expressionText: `${quote(word)} == "" ?`
      });

      if (parts.length === 0) {
        call.status = "returning";
        call.solution = "";
        capture("到达空字符串基准情况，直接返回空字符串。", {
          codeLine: 3,
          expressionText: 'reverse("") = ""'
        });
        returnCount++;
        calls.pop();
        capture(`空字符串返回，释放活动记录 ${call.id}。`, {
          codeLine: 3,
          expressionText: '返回值：""'
        });
        return "";
      }

      const firstCharacter = parts[0];
      const subProblem = parts.slice(1).join("");
      capture(`word 非空，将首字符 ${quote(firstCharacter)} 留到回溯时拼接。`, {
        codeLine: 4,
        expressionText: `${quote(word)} != ""`
      });

      call.subProblem = subProblem;
      capture(`word[1:] 得到子问题 ${quote(subProblem)}。`, {
        codeLine: 5,
        expressionText: `subProblem = ${quote(subProblem)}`
      });
      capture(`先递归计算 reverse(${quote(subProblem)})，当前调用等待返回。`, {
        codeLine: 6,
        expressionText: `subSolution = reverse(${quote(subProblem)})`
      });

      const subSolution = visit(parts.slice(1));
      call.status = "active";
      call.subSolution = subSolution;
      capture(`接收子问题结果 ${quote(subSolution)}，写入 subSolution。`, {
        codeLine: 6,
        expressionText: `subSolution = ${quote(subSolution)}`
      });

      const solution = subSolution + firstCharacter;
      call.status = "returning";
      call.solution = solution;
      capture(`把首字符 ${quote(firstCharacter)} 接到子问题结果末尾，得到 ${quote(solution)}。`, {
        codeLine: 7,
        expressionText: `${quote(subSolution)} + ${quote(firstCharacter)} = ${quote(solution)}`
      });
      capture(`reverse(${quote(word)}) 返回 ${quote(solution)}。`, {
        codeLine: 8,
        expressionText: `return ${quote(solution)}`
      });

      returnCount++;
      calls.pop();
      capture(`释放活动记录 ${call.id}，将 ${quote(solution)} 交还上一层调用。`, {
        codeLine: 8,
        expressionText: `返回值：${quote(solution)}`
      });
      return solution;
    }

    const finalValue = visit(characters);
    capture(`reverse(${quote(value)}) = ${quote(finalValue)}，所有活动记录均已返回。`, {
      codeLine: 8,
      expressionText: `reverse(${quote(value)}) = ${quote(finalValue)}`,
      activeId: null,
      showResult: true
    });
    return frames;
  }

  function createField(label, value) {
    const field = document.createElement("div");
    field.className = "reverse-field";
    const fieldLabel = document.createElement("span");
    fieldLabel.className = "reverse-field-label";
    fieldLabel.textContent = label;
    const fieldValue = document.createElement("span");
    fieldValue.className = "reverse-field-value";
    fieldValue.textContent = value === null ? "—" : quote(value);
    field.append(fieldLabel, fieldValue);
    return field;
  }

  function renderStack(frame) {
    if (frame.calls.length === 0) {
      const empty = document.createElement("li");
      empty.className = "reverse-stack-empty";
      const title = document.createElement("strong");
      title.textContent = "调用栈为空";
      const hint = document.createElement("span");
      hint.textContent = frame.showResult
        ? "所有活动记录均已返回，递归反转完成。"
        : "开始反转后，这里会按栈顶在上的顺序显示活动记录。";
      empty.append(title, hint);
      stackView.replaceChildren(empty);
      return;
    }

    const items = frame.calls.slice().reverse().map((call, index) => {
      const item = document.createElement("li");
      item.className = "reverse-frame-item";
      const card = document.createElement("div");
      const isActive = frame.activeId === call.id;
      card.className = "reverse-frame";
      card.classList.toggle("is-active", isActive);
      card.classList.toggle("is-returning", call.status === "returning");
      card.setAttribute("role", "img");
      card.setAttribute("aria-label", `活动记录 ${call.id}，word 为 ${quote(call.word)}，深度 ${call.depth}，subProblem 为 ${call.subProblem === null ? "未赋值" : quote(call.subProblem)}，subSolution 为 ${call.subSolution === null ? "未赋值" : quote(call.subSolution)}，solution 为 ${call.solution === null ? "未赋值" : quote(call.solution)}${index === 0 ? "，栈顶" : ""}${isActive ? "，当前活动调用" : call.status === "waiting" ? "，等待子问题返回" : ""}`);

      const header = document.createElement("div");
      header.className = "reverse-frame-header";
      const name = document.createElement("span");
      name.className = "reverse-frame-name";
      name.textContent = `reverse(${quote(call.word)})`;
      const depth = document.createElement("span");
      depth.className = "reverse-frame-depth";
      depth.textContent = `深度 ${call.depth}`;
      header.append(name, depth);

      const fields = document.createElement("div");
      fields.className = "reverse-fields";
      fields.append(
        createField("word", call.word),
        createField("subProblem", call.subProblem),
        createField("subSolution", call.subSolution),
        createField("solution", call.solution)
      );
      card.append(header, fields);
      item.append(card);
      return item;
    });

    stackView.replaceChildren(...items);
  }

  function updateAlgorithmControls(controller) {
    const isActive = controller.isActive;
    input.disabled = isActive;
    reverseButton.disabled = isActive;
    clearButton.disabled = isActive || displayedFrame.input === null;
  }

  function renderReverse(frame, controller) {
    const currentFrame = frame || displayedFrame;
    for (const line of codeLines) {
      line.classList.toggle("is-active", Number(line.dataset.line) === currentFrame.codeLine);
    }

    renderStack(currentFrame);
    expression.value = currentFrame.expression;
    const activeCall = currentFrame.calls.find((call) => call.id === currentFrame.activeId);
    currentWord.value = activeCall ? quote(activeCall.word) : currentFrame.showResult ? quote(currentFrame.input) : "—";
    callCountValue.value = String(currentFrame.callCount);
    returnCountValue.value = String(currentFrame.returnCount);
    maxDepthValue.value = String(currentFrame.maxDepth);
    stepDescription.textContent = currentFrame.description;
    updateAlgorithmControls(controller);
  }

  const controller = new window.DSV.AnimationController({
    visualizationPanel: document.getElementById("visualization-panel"),
    canvasTarget: reverseDemo,
    preferencePrefix: "recursive-reverse",
    onRender: renderReverse,
    onComplete(command) {
      displayedFrame = cloneFrame(command.frames[command.frames.length - 1]);
    },
    onRestore(before) {
      displayedFrame = cloneFrame(before);
      lastDescription = "已恢复到此操作之前的状态。";
      displayedFrame.description = lastDescription;
    },
    onStatus(message) {
      delete operationResult.dataset.tone;
      operationResult.textContent = message;
    }
  });

  function beginCommand(label, result, frames) {
    lastDescription = frames[frames.length - 1].description;
    controller.beginCommand({ label, result, frames, before: cloneFrame(displayedFrame) });
  }

  function calculate(value) {
    const frames = buildReverseFrames(value);
    beginCommand(`反转 ${quote(value)}`, `reverse(${quote(value)}) = ${quote(frames[frames.length - 1].result)}`, frames);
  }

  function reset() {
    const before = cloneFrame(displayedFrame);
    before.description = "准备重置递归反转，清除当前调用栈和结果。";
    beginCommand("重置递归反转", "已重置递归反转", [
      before,
      createIdleFrame("调用栈已清空，等待新的输入。"),
      createIdleFrame("已重置，可以输入新的字符串。")
    ]);
  }

  function readInput() {
    input.setCustomValidity("");
    if (!input.checkValidity()) {
      input.setAttribute("aria-invalid", "true");
      input.reportValidity();
      return null;
    }

    const value = input.value;
    const length = Array.from(value).length;
    if (length < 1 || length > MAX_CHARACTERS) {
      input.setCustomValidity(`请输入 1 到 ${MAX_CHARACTERS} 个 Unicode 字符。`);
      input.setAttribute("aria-invalid", "true");
      input.reportValidity();
      return null;
    }

    input.removeAttribute("aria-invalid");
    return value;
  }

  reverseForm.addEventListener("submit", (event) => {
    event.preventDefault();
    if (controller.isActive) {
      return;
    }
    const value = readInput();
    if (value !== null) {
      calculate(value);
    }
  });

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
