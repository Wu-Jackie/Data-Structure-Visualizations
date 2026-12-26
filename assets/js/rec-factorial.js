(() => {
  const MAX_INPUT = 20;
  const factorialDemo = document.querySelector(".visualization-demo");
  const factorialForm = document.getElementById("factorial-form");
  const input = document.getElementById("factorial-n");
  const factorialButton = document.getElementById("factorial-button");
  const clearButton = document.getElementById("clear-button");
  const operationResult = document.getElementById("operation-result");
  const codeLines = [...document.querySelectorAll("#factorial-code [data-line]")];
  const expression = document.getElementById("factorial-expression");
  const stackView = document.getElementById("recursion-stack");
  const currentN = document.getElementById("current-n");
  const callCountValue = document.getElementById("call-count");
  const returnCountValue = document.getElementById("return-count");
  const maxDepthValue = document.getElementById("max-depth");
  const stepDescription = document.getElementById("step-description");

  function createIdleFrame(description = "等待执行递归阶乘。") {
    return {
      input: null,
      result: null,
      calls: [],
      activeId: null,
      codeLine: 0,
      expression: "n! = n × (n−1)!",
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

  function factorialValue(n) {
    let result = 1n;
    for (let value = 2n; value <= BigInt(n); value++) {
      result *= value;
    }
    return result;
  }

  function buildFactorialFrames(n) {
    const result = factorialValue(n).toString();
    const frames = [];
    let calls = [];
    let callCount = 0;
    let returnCount = 0;
    let maxDepth = 0;

    function capture(description, {
      codeLine = 0,
      expressionText = "n! = n × (n−1)!",
      activeId = calls[calls.length - 1]?.id || null,
      showResult = false
    } = {}) {
      frames.push({
        input: n,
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

    capture(`准备计算 factorial(${n})，从函数入口开始。`, {
      codeLine: 1,
      expressionText: `factorial(${n})`,
      activeId: null
    });

    function visit(value) {
      for (const parent of calls) {
        parent.status = "waiting";
      }

      callCount++;
      const call = {
        id: `C${callCount}`,
        n: value,
        depth: calls.length + 1,
        subValue: null,
        returnValue: null,
        status: "active"
      };
      calls.push(call);
      maxDepth = Math.max(maxDepth, calls.length);

      capture(`调用 factorial(${value})，创建活动记录 ${call.id}。`, {
        codeLine: 1,
        expressionText: `factorial(${value})`
      });
      capture(`判断基准情况：${value} <= 1 是否成立。`, {
        codeLine: 2,
        expressionText: `${value} <= 1 ?`
      });

      if (value <= 1) {
        call.status = "returning";
        call.returnValue = "1";
        capture(`到达基准情况，factorial(${value}) 直接返回 1。`, {
          codeLine: 3,
          expressionText: `factorial(${value}) = 1`
        });
        returnCount++;
        calls.pop();
        capture(`factorial(${value}) 返回 1，释放活动记录 ${call.id}。`, {
          codeLine: 3,
          expressionText: "返回值：1"
        });
        return 1n;
      }

      capture(`${value} > 1，进入 else 分支。`, {
        codeLine: 4,
        expressionText: `${value}! = ${value} × (${value - 1})!`
      });
      capture(`先计算子问题 factorial(${value - 1})，当前调用等待返回。`, {
        codeLine: 5,
        expressionText: `subValue = factorial(${value - 1})`
      });

      const subValue = visit(value - 1);
      call.status = "active";
      call.subValue = subValue.toString();
      capture(`接收子问题返回值 ${subValue}，写入 ${call.id}.subValue。`, {
        codeLine: 5,
        expressionText: `subValue = ${subValue}`
      });

      const returnValue = subValue * BigInt(value);
      call.status = "returning";
      call.returnValue = returnValue.toString();
      capture(`计算 ${subValue} × ${value}，得到 returnValue = ${returnValue}。`, {
        codeLine: 6,
        expressionText: `${subValue} × ${value} = ${returnValue}`
      });
      capture(`factorial(${value}) 返回 ${returnValue}。`, {
        codeLine: 7,
        expressionText: `return ${returnValue}`
      });

      returnCount++;
      calls.pop();
      capture(`释放活动记录 ${call.id}，将 ${returnValue} 交还上一层调用。`, {
        codeLine: 7,
        expressionText: `返回值：${returnValue}`
      });
      return returnValue;
    }

    const finalValue = visit(n);
    capture(`factorial(${n}) = ${finalValue}，所有活动记录均已返回。`, {
      codeLine: 7,
      expressionText: `factorial(${n}) = ${finalValue}`,
      activeId: null,
      showResult: true
    });
    return frames;
  }

  function createField(label, value) {
    const field = document.createElement("div");
    field.className = "factorial-field";
    const fieldLabel = document.createElement("span");
    fieldLabel.className = "factorial-field-label";
    fieldLabel.textContent = label;
    const fieldValue = document.createElement("span");
    fieldValue.className = "factorial-field-value";
    fieldValue.textContent = value ?? "—";
    field.append(fieldLabel, fieldValue);
    return field;
  }

  function renderStack(frame) {
    if (frame.calls.length === 0) {
      const empty = document.createElement("li");
      empty.className = "factorial-stack-empty";
      const title = document.createElement("strong");
      title.textContent = "调用栈为空";
      const hint = document.createElement("span");
      hint.textContent = frame.showResult
        ? "所有活动记录均已返回，递归计算完成。"
        : "开始递归后，这里会按栈顶在上的顺序显示活动记录。";
      empty.append(title, hint);
      stackView.replaceChildren(empty);
      return;
    }

    const items = frame.calls.slice().reverse().map((call, index) => {
      const item = document.createElement("li");
      item.className = "factorial-frame-item";
      const card = document.createElement("div");
      const isActive = frame.activeId === call.id;
      card.className = "factorial-frame";
      card.classList.toggle("is-active", isActive);
      card.classList.toggle("is-returning", call.status === "returning");
      card.setAttribute("role", "img");
      card.setAttribute("aria-label", `活动记录 ${call.id}，factorial(${call.n})，深度 ${call.depth}，subValue 为 ${call.subValue ?? "未赋值"}，returnValue 为 ${call.returnValue ?? "未赋值"}${index === 0 ? "，栈顶" : ""}${isActive ? "，当前活动调用" : call.status === "waiting" ? "，等待子问题返回" : ""}`);

      const header = document.createElement("div");
      header.className = "factorial-frame-header";
      const name = document.createElement("span");
      name.textContent = `factorial(${call.n})`;
      const depth = document.createElement("span");
      depth.className = "factorial-frame-depth";
      depth.textContent = `深度 ${call.depth}`;
      header.append(name, depth);

      const fields = document.createElement("div");
      fields.className = "factorial-fields";
      fields.append(
        createField("n", String(call.n)),
        createField("subValue", call.subValue),
        createField("returnValue", call.returnValue)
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
    factorialButton.disabled = isActive;
    clearButton.disabled = isActive || displayedFrame.input === null;
  }

  function renderFactorial(frame, controller) {
    const currentFrame = frame || displayedFrame;
    for (const line of codeLines) {
      line.classList.toggle("is-active", Number(line.dataset.line) === currentFrame.codeLine);
    }

    renderStack(currentFrame);
    expression.value = currentFrame.expression;
    const activeCall = currentFrame.calls.find((call) => call.id === currentFrame.activeId);
    currentN.value = activeCall ? String(activeCall.n) : currentFrame.showResult ? String(currentFrame.input) : "—";
    callCountValue.value = String(currentFrame.callCount);
    returnCountValue.value = String(currentFrame.returnCount);
    maxDepthValue.value = String(currentFrame.maxDepth);
    stepDescription.textContent = currentFrame.description;
    updateAlgorithmControls(controller);
  }

  const controller = new window.DSV.AnimationController({
    visualizationPanel: document.getElementById("visualization-panel"),
    canvasTarget: factorialDemo,
    preferencePrefix: "recursive-factorial",
    onRender: renderFactorial,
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

  function calculate(n) {
    const frames = buildFactorialFrames(n);
    beginCommand(`计算 factorial(${n})`, `factorial(${n}) = ${frames[frames.length - 1].result}`, frames);
  }

  function reset() {
    const before = cloneFrame(displayedFrame);
    before.description = "准备重置递归阶乘，清除当前调用栈和结果。";
    beginCommand("重置递归阶乘", "已重置递归阶乘", [
      before,
      createIdleFrame("调用栈已清空，等待新的输入。"),
      createIdleFrame("已重置，可以输入新的 n。")
    ]);
  }

  function readInput() {
    input.setCustomValidity("");
    if (!input.checkValidity()) {
      input.setAttribute("aria-invalid", "true");
      input.reportValidity();
      return null;
    }

    const n = input.valueAsNumber;
    if (!Number.isInteger(n) || n < 0 || n > MAX_INPUT) {
      input.setCustomValidity(`请输入 0 到 ${MAX_INPUT} 之间的整数。`);
      input.setAttribute("aria-invalid", "true");
      input.reportValidity();
      return null;
    }

    input.removeAttribute("aria-invalid");
    return n;
  }

  factorialForm.addEventListener("submit", (event) => {
    event.preventDefault();
    if (controller.isActive) {
      return;
    }
    const n = readInput();
    if (n !== null) {
      calculate(n);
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
