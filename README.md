# 数据结构算法可视化

用可交互的分步动画理解数据结构。无需安装，打开浏览器即可开始学习。

# 功能特性

- **分步演示**：同步展示操作过程、指针变化和状态说明。
- **动画回放**：支持播放、暂停、逐帧前进/后退、快进、撤销和重做。
- **交互练习**：自由输入元素，观察重复值、空状态和容量边界。
- **个性化设置**：调整数组容量、动画速度、画布尺寸和主题。
- **多端适配**：支持移动端、键盘操作和减少动态效果偏好。

# 快速开始

## 方式一：直接打开

使用现代浏览器打开 [index.html](./index.html)，从首页选择想学习的数据结构。

## 方式二：启动本地服务器

在项目目录运行：

```powershell
python -m http.server 8080
```

然后访问 `http://localhost:8080/`。

项目使用原生 HTML、CSS 和 JavaScript，无需安装依赖或执行构建。

# 可视化页面

| 页面 | 支持操作 | 学习重点 |
| --- | --- | --- |
| [栈（数组实现）](./StackArray.html) | 入栈、出栈、查看栈顶、清空 | 数组下标、top 指针、剩余容量 |
| [栈（链表实现）](./StackLL.html) | 入栈、出栈、查看栈顶、清空 | 节点、data、next、top 引用 |
| [队列（数组实现）](./QueueArray.html) | 入队、出队、查看队头、清空 | 循环数组、front/rear 回绕 |
| [队列（链表实现）](./QueueLL.html) | 入队、出队、查看队头、清空 | 节点、data、next、front/rear 引用 |
| [列表（数组实现）](./ListArray.html) | 插入、删除、修改、读取、清空 | 数组索引、元素搬移、容量边界 |
| [列表（链表实现）](./ListLL.html) | 插入、删除、修改、读取、清空 | head、节点遍历、next 重连 |
| [递归阶乘](./RecFact.html) | 计算 0～20 的阶乘、重置 | 活动记录、调用栈、返回值传递 |
| [递归反转字符串](./RecReverse.html) | 反转 1～10 个 Unicode 字符、重置 | 字符串拆分、活动记录、回溯拼接 |
| [N 皇后问题](./RecQueens.html) | 搜索 1～8 皇后的第一组解、重置 | 逐列尝试、冲突检测、递归回溯 |
| [二分查找与线性查找](./Binary%26LinearSearch.html) | 自定义有序数组、线性查找、二分查找、重置 | 索引比较、low/mid/high、搜索区间 |
| [二叉搜索树](./BST.html) | 插入、删除、查找、中序遍历、清空 | 搜索路径、节点重连、前驱替换、有序序列 |
| [AVL 树](./AVLtree.html) | 插入、删除、查找、中序遍历、清空 | 高度、平衡因子、四类旋转、多级再平衡 |

数组栈、数组队列和数组列表的容量均可设置为 1～30。修改容量会清空当前数据和操作历史。二叉搜索树和 AVL 树均支持最多 40 个节点，重复值进入右子树，树高按根节点为 1 计算。AVL 树的平衡因子为左子树高度减右子树高度，所有节点的平衡因子绝对值不超过 1。

其他算法分类已展示在首页目录中，将随项目迭代逐步开放独立页面。

## 列表知识速览

列表是有先后顺序的元素集合，数组和链表是列表的不同存储实现。本项目列表页面使用从 `0` 开始的索引：**第 k 个元素对应索引 k - 1**。

- `size` 表示当前元素数量；`capacity` 仅用于数组实现，链表没有固定容量。
- 插入允许索引 `0…size`；修改、删除和读取要求索引 `0…size-1`。
- 数组在中间插入或删除时需要搬移元素；链表需要遍历定位，再通过修改 next 链接完成操作，无需搬移节点。
- 数组按索引读取和修改为 `O(1)`，中间插入、删除为 `O(n)`；链表按索引定位为 `O(n)`，找到前驱后修改链接为 `O(1)`。
- 输入有效索引可以先预览目标位置，再点击对应操作按钮；读取不会改变列表内容。

# 动画控制

| 控件 | 作用 |
| --- | --- |
| 撤销操作 | 恢复到上一操作之前的状态 |
| 后退一步 | 回退一个动画步骤 |
| 播放 / 暂停 | 连续播放或暂停在当前步骤 |
| 向前一步 | 前进一个动画步骤 |
| 快进 | 立即完成当前操作 |

后退或撤销后点击“播放”，可从当前位置连续播放到最终状态。

# 技术栈

- HTML5、CSS3、原生 JavaScript
- Web Components：复用页头、页脚、工具和动画控件
- CSS Grid / Flexbox：构建响应式布局
- Font Awesome：提供界面图标

# 项目结构

```text
├── index.html                    # 首页
├── template.html                 # 新算法页面模板
├── StackArray.html               # 数组栈
├── StackLL.html                  # 链表栈
├── QueueArray.html               # 数组队列
├── QueueLL.html                  # 链表队列
├── ListArray.html                # 数组列表
├── ListLL.html                   # 链表列表
├── RecFact.html                  # 递归阶乘
├── RecReverse.html               # 递归反转字符串
├── RecQueens.html                # N 皇后问题
├── Binary&LinearSearch.html      # 二分查找与线性查找
├── BST.html                      # 二叉搜索树
├── AVLtree.html                  # AVL 平衡二叉搜索树
└── assets/
    ├── css/                      # 共享样式与各算法样式
    ├── js/
    │   ├── animation-controller.js
    │   ├── catalog-data.js        # 公共目录与页面链接
    │   ├── components.js          # 共享组件
    │   └── ...                    # 各算法交互逻辑
    └── images/
```

# 路线图

- [x] 队列的链表实现
- [x] 列表的数组实现
- [x] 列表的链表实现
- [x] 递归阶乘
- [x] 递归反转字符串
- [x] N 皇后问题
- [x] 二分查找与线性查找
- [x] 二叉搜索树
- [x] AVL 树
- [ ] 排序算法
- [ ] 其他树、堆、图和动态规划可视化
- [ ] 持续改进移动端体验与可访问性

路线图用于记录发展方向，具体内容和顺序可能随项目演进调整。

# 参与贡献

欢迎提交 Issue 或 Pull Request，补充新算法、修复问题或改进学习体验。

添加算法页面时，请按以下流程进行：

1. 复制 `template.html`，添加算法操作区和可视化区域。
2. 创建对应的 CSS 与 JavaScript 文件。
3. 使用 `window.DSV.AnimationController` 生成和播放步骤帧。
4. 更新 `index.html` 和 `assets/js/catalog-data.js`，统一使用相对链接。
5. 验证核心操作、动画历史、输入边界和移动端布局。

提交前建议运行：

```powershell
node --check assets/js/your-algorithm.js
git diff --check
```

提交信息遵循 [Conventional Commits](https://www.conventionalcommits.org/zh-hans/)，例如 `feat: add linked queue visualization`。
