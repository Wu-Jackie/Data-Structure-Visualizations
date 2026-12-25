// 所有算法页面共用此目录；修改 href 后会在下次页面加载时同步生效。
window.DSV = {
  siteRoot: new URL("../../", document.currentScript.src).href,
  catalog: [
    {
      id: "basic",
      title: "基础结构",
      algorithms: [
        { name: "栈（数组实现）", href: "./index.html#stack-array" },
        { name: "栈（链表实现）", href: "./index.html#stack-linked" },
        { name: "队列（数组实现）", href: "./index.html#queue-array" },
        { name: "队列（链表实现）", href: "./index.html#queue-linked" },
        { name: "列表（数组实现）", href: "./index.html#list-array" },
        { name: "列表（链表实现）", href: "./index.html#list-linked" }
      ]
    },
    {
      id: "recursion",
      title: "递归",
      algorithms: [
        { name: "阶乘", href: "./index.html#factorial" },
        { name: "反转字符串", href: "./index.html#reverse-string" },
        { name: "N 皇后问题", href: "./index.html#n-queens" }
      ]
    },
    {
      id: "indexing",
      title: "索引与查找",
      algorithms: [
        { name: "二分查找与线性查找", href: "./index.html#search" },
        { name: "二叉搜索树", href: "./index.html#bst" },
        { name: "AVL 树", href: "./index.html#avl" },
        { name: "红黑树", href: "./index.html#red-black-tree" },
        { name: "伸展树", href: "./index.html#splay-tree" },
        { name: "开散列表", href: "./index.html#open-hash" },
        { name: "闭散列表（开放地址法）", href: "./index.html#closed-hash-open-addressing" },
        { name: "闭散列表（分桶）", href: "./index.html#closed-hash-buckets" },
        { name: "Trie", href: "./index.html#trie" },
        { name: "基数树", href: "./index.html#radix-tree" },
        { name: "三叉搜索树", href: "./index.html#tst" },
        { name: "B 树", href: "./index.html#b-tree" },
        { name: "B+ 树", href: "./index.html#b-plus-tree" }
      ]
    },
    {
      id: "sorting",
      title: "排序",
      algorithms: [
        { name: "插入排序", href: "./index.html#insertion-sort" },
        { name: "希尔排序", href: "./index.html#shell-sort" },
        { name: "冒泡排序", href: "./index.html#bubble-sort" },
        { name: "快速排序", href: "./index.html#quick-sort" },
        { name: "选择排序", href: "./index.html#selection-sort" },
        { name: "归并排序", href: "./index.html#merge-sort" },
        { name: "堆排序", href: "./index.html#heap-sort" },
        { name: "基数排序", href: "./index.html#radix-sort" },
        { name: "计数排序", href: "./index.html#counting-sort" },
        { name: "桶排序", href: "./index.html#bucket-sort" }
      ]
    },
    {
      id: "heaps",
      title: "堆类结构",
      algorithms: [
        { name: "堆", href: "./index.html#heap" },
        { name: "二项队列", href: "./index.html#binomial-queue" },
        { name: "斐波那契堆", href: "./index.html#fibonacci-heap" },
        { name: "左偏堆", href: "./index.html#leftist-heap" },
        { name: "斜堆", href: "./index.html#skew-heap" }
      ]
    },
    {
      id: "graphs",
      title: "图算法",
      algorithms: [
        { name: "广度优先搜索", href: "./index.html#bfs" },
        { name: "深度优先搜索", href: "./index.html#dfs" },
        { name: "连通分量", href: "./index.html#connected-components" },
        { name: "Dijkstra 最短路径", href: "./index.html#dijkstra" },
        { name: "Prim 最小生成树", href: "./index.html#prim" },
        { name: "拓扑排序（入度数组）", href: "./index.html#topological-sort-indegree" },
        { name: "拓扑排序（DFS）", href: "./index.html#topological-sort-dfs" },
        { name: "Floyd-Warshall", href: "./index.html#floyd-warshall" },
        { name: "Kruskal 最小生成树", href: "./index.html#kruskal" }
      ]
    },
    {
      id: "dp",
      title: "动态规划",
      algorithms: [
        { name: "计算第 n 个斐波那契数", href: "./index.html#fibonacci-dp" },
        { name: "找零问题", href: "./index.html#coin-change" },
        { name: "最长公共子序列", href: "./index.html#lcs" }
      ]
    },
    {
      id: "geometry",
      title: "几何算法",
      algorithms: [
        { name: "二维旋转与缩放矩阵", href: "./index.html#rotation-scale-2d" },
        { name: "二维旋转与平移矩阵", href: "./index.html#rotation-translation-2d" },
        { name: "二维坐标系变换", href: "./index.html#coordinate-transform-2d" },
        { name: "三维旋转与缩放矩阵", href: "./index.html#rotation-scale-3d" },
        { name: "三维坐标系变换", href: "./index.html#coordinate-transform-3d" }
      ]
    },
    {
      id: "others",
      title: "其他",
      algorithms: [
        { name: "并查集", href: "./index.html#union-find" },
        { name: "哈夫曼编码", href: "./index.html#huffman-coding" }
      ]
    }
  ]
};
