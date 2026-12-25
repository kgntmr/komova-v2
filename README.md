# Komova

English | [中文](README.zh.md)

Komova (`kmv`) is an open-source agent app. It is an independent project built on [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness), and it is not affiliated with or endorsed by DeepSeek. DeepSeek is the default AI provider.

It is built on an **everything-is-a-plugin** architecture and powered by [Cordis](https://github.com/cordiverse/cordis), whose design is described in [_A Programming Paradigm for Spatiotemporal Composability_](https://arxiv.org/abs/2608.25512).

Documentation: [https://github.com/kgntmr/komova-v2/tree/master/docs/user](https://github.com/kgntmr/komova-v2/tree/master/docs/user)

## Developer preview

Komova is in _developer preview_ and iterating rapidly. **THERE WILL BE COMPATIBILITY-BREAKING CHANGES.**

Review the [safety notice](SAFETY.md) before running the project.

## Run

### Run from source

Install `Node.js` and `pnpm`, then run:

```sh
git clone https://github.com/kgntmr/komova-v2.git
cd komova-v2
pnpm install
pnpm run build
pnpm kmv web
```

`pnpm run build` prepares the repository artifacts. `pnpm kmv web` uses those built artifacts without rebuilding.

The command starts the Web UI at `http://127.0.0.1:3080` by default and opens it in the default browser for a local launch. An SSH launch only prints the host URL because the SSH client or editor owns the local forwarded address. Pass `--no-open` to run the server without opening a browser. See [Web UI guide](docs/user/guide/index.md).

## Community and support

- Submit feedback or bug reports through [GitHub Issues](https://github.com/kgntmr/komova-v2/issues).
- Add the [`kmv-plugin`](https://github.com/topics/kmv-plugin) topic to your plugin repository for discoverability.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md).

## Development

Start with the [development guide](docs/development.md) and [architecture documentation](docs/architecture.md).

`pnpm run dev:web` builds, serves, and rebuilds client bundles on source edits in one terminal, and `make help` lists the matching Make targets for Web and Desktop; the guide's application commands section owns the full table.

For agents, follow [AGENTS.md](AGENTS.md).

## Citation

The architecture is the work of the DeepSeek Harness authors. Please cite the original project:

```bibtex
@misc{deepseekharness2026,
  title={DeepSeek Harness: Everything is a Plugin},
  author={DeepSeek-AI},
  year={2026},
  publisher={GitHub},
  howpublished={\url{https://github.com/deepseek-ai/deepseek-harness}},
}
```

## License

[MIT](LICENSE)

Third-party dependencies and their licenses are disclosed in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
