# Komova

[English](README.md) | 中文

Komova（`kmv`）是一个开源 agent app（智能体框架）。它是基于 [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness) 构建的独立项目，与 DeepSeek 没有从属关系，也未获得其认可。DeepSeek 是默认的 AI 提供商。

它构建于**一切皆插件**的架构之上，由 [Cordis](https://github.com/cordiverse/cordis) 驱动，其设计参见论文 [_A Programming Paradigm for Spatiotemporal Composability_](https://arxiv.org/abs/2608.25512)。

文档：[https://github.com/kgntmr/komova-v2/tree/master/docs/user](https://github.com/kgntmr/komova-v2/tree/master/docs/user)

## 开发者预览

Komova 处于 _开发者预览_ 阶段，正在快速迭代。**未来将出现破坏兼容性的变更。**

运行本项目前，请阅读[安全说明](SAFETY.zh.md)。

<a id="run"></a>

## 运行

<a id="run-from-source"></a>

### 从源码运行

安装 `Node.js` 与 `pnpm`，然后运行：

```sh
git clone https://github.com/kgntmr/komova-v2.git
cd komova-v2
pnpm install
pnpm run build
pnpm kmv web
```

`pnpm run build` 会准备仓库产物。`pnpm kmv web` 会直接使用这些已构建产物，不会重新构建。

该命令默认会在 `http://127.0.0.1:3080` 启动 Web UI，本机启动时还会用默认浏览器打开页面。通过 SSH 启动时只打印宿主机 URL，因为本地转发地址由 SSH 客户端或编辑器持有。传入 `--no-open` 可仅运行服务器而不打开浏览器。详见 [Web UI 指南](docs/user/guide/index.zh.md)。

## 社区与支持

- 通过 [GitHub Issues](https://github.com/kgntmr/komova-v2/issues) 提交反馈或 bug 报告。
- 为你的插件仓库添加 [`kmv-plugin`](https://github.com/topics/kmv-plugin) 话题，便于被发现。

## 参与贡献

参见 [CONTRIBUTING.md](CONTRIBUTING.zh.md)。

## 开发

请先阅读[开发指南](docs/development.zh.md)与[架构文档](docs/architecture.zh.md)。

`pnpm run dev:web` 会在一个终端里完成构建、启动，并在源码修改时重建 client bundle；`make help` 列出 Web 与 Desktop 对应的 Make target。完整表格见开发指南的「应用命令」一节。

面向 agent：请遵循 [AGENTS.md](AGENTS.md)。

## 引用

本项目的架构由 DeepSeek Harness 作者设计。请引用原项目：

```bibtex
@misc{deepseekharness2026,
  title={DeepSeek Harness: Everything is a Plugin},
  author={DeepSeek-AI},
  year={2026},
  publisher={GitHub},
  howpublished={\url{https://github.com/deepseek-ai/deepseek-harness}},
}
```

## 许可证

[MIT](LICENSE)

第三方依赖及其许可证见 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)。
