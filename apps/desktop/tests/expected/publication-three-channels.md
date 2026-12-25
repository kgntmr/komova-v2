
## Confirm before publishing

核对以下信息后，Click **Review deployments**，选择 <code>desktop-production</code>  and Click **Approve and deploy**；信息有误请Click **Reject**。

| Item | Release |
| --- | --- |
| 发布Environment | <code>production</code> |
| Revision号 | <code>1.0.0</code> |
| 包内渠道标记 | <code>stable</code> |
| 发布Goal渠道 | <code>stable</code>、<code>develop</code>、<code>nightly</code> |
| Update rollout percentage（stable） | 20% |
| Update rollout percentage（develop） | 20% |
| Update rollout percentage（nightly） | 20% |
| Platform | <code>mac-arm64</code> |
| Download address preview | <a href="https&#58;//download.deepseek.com/kmv-desk/bin/mac-arm64/stable/komova-1.0.0-mac-arm64.dmg">https&#58;//download.deepseek.com/kmv-desk/bin/mac-arm64/stable/komova-1.0.0-mac-arm64.dmg</a><br><a href="https&#58;//download.deepseek.com/kmv-desk/bin/mac-arm64/develop/komova-1.0.0-mac-arm64.dmg">https&#58;//download.deepseek.com/kmv-desk/bin/mac-arm64/develop/komova-1.0.0-mac-arm64.dmg</a><br><a href="https&#58;//download.deepseek.com/kmv-desk/bin/mac-arm64/komova-1.0.0-mac-arm64.dmg">https&#58;//download.deepseek.com/kmv-desk/bin/mac-arm64/komova-1.0.0-mac-arm64.dmg</a><br>Address after publishing. It may not work before approval. |
| Update YAML | <a href="https&#58;//download.deepseek.com/kmv-desk/feeds/mac-arm64/stable-mac.yml">https&#58;//download.deepseek.com/kmv-desk/feeds/mac-arm64/stable-mac.yml</a><br><a href="https&#58;//download.deepseek.com/kmv-desk/feeds/mac-arm64/develop-mac.yml">https&#58;//download.deepseek.com/kmv-desk/feeds/mac-arm64/develop-mac.yml</a><br><a href="https&#58;//download.deepseek.com/kmv-desk/feeds/mac-arm64/nightly-mac.yml">https&#58;//download.deepseek.com/kmv-desk/feeds/mac-arm64/nightly-mac.yml</a><br>This release updates the file. Before approval it may be missing or still name the old version. |
| 打包Source | <a href="https&#58;//github.com/owner/repo/actions/runs/11/attempts/1">Inspect打包Run #11 · 第 1 次尝试</a><br>Source: <code>master @ bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb</code><br>Packaging machine: <code>fixture-runner</code> |
| Signing and notarization | DMG verified<br>App inside the ZIP verified |
| Fixed website installer | <a href="https&#58;//download.deepseek.com/desktop/kmv-latest-macos-arm64.dmg">https&#58;//download.deepseek.com/desktop/kmv-latest-macos-arm64.dmg</a><br>Substitutions为Revision <code>1.0.0</code>；已有Install包会被Substitutions，无防降级保护；官网上传与Refresh在后续 job 中执行. You can 能需另行Approval。 |

### After approval

1. Check the build and the release target again; stop if they differ from the approved summary.
2. 逐个所选渠道独立加锁，上传缺少的File and SkipContent一致的已有File；DiscoverContent冲突则Stop。
3. Update上述Update YAML， and 按单渠道Save独立发布记录。

<details>
<summary>Technical details and file list</summary>

COS bucket: <code>prod-1250000000</code>

Approval digest SHA-256: <code>cccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccc</code>

共 12 个File；大小及 SHA-256 对应实际上传字节，包括Update后的 YAML Content。

| File | Size | SHA-256 |
| --- | --- | --- |
| <a href="https&#58;//download.deepseek.com/kmv-desk/bin/mac-arm64/stable/komova-1.0.0-mac-arm64.dmg">komova-1.0.0-mac-arm64.dmg</a> | 11 bytes | <code>eac5da462cb16554774d722fa4093739ffc9ade2f4c6e8ee54041e71908f1408</code> |
| <a href="https&#58;//download.deepseek.com/kmv-desk/bin/mac-arm64/stable/komova-1.0.0-mac-arm64.zip">komova-1.0.0-mac-arm64.zip</a> | 17 bytes | <code>2a0b19afdfe6ba2d01a822bf194bf3a6e59fb0cf1dd907141a6f081a735bfd88</code> |
| <a href="https&#58;//download.deepseek.com/kmv-desk/bin/mac-arm64/stable/komova-1.0.0-mac-arm64.zip.blockmap">komova-1.0.0-mac-arm64.zip.blockmap</a> | 16 bytes | <code>4fd6c7d73e713d7f54f173dfc845d046d267f9e62c80a92670b0696131bfb74a</code> |
| <a href="https&#58;//download.deepseek.com/kmv-desk/feeds/mac-arm64/stable-mac.yml">stable-mac.yml</a> | 282 bytes | <code>bb448c67a6e5c9840045500f0a551bf6394497c7e924c31f0debb789e8b5dcd2</code> |
| <a href="https&#58;//download.deepseek.com/kmv-desk/bin/mac-arm64/develop/komova-1.0.0-mac-arm64.dmg">komova-1.0.0-mac-arm64.dmg</a> | 11 bytes | <code>eac5da462cb16554774d722fa4093739ffc9ade2f4c6e8ee54041e71908f1408</code> |
| <a href="https&#58;//download.deepseek.com/kmv-desk/bin/mac-arm64/develop/komova-1.0.0-mac-arm64.zip">komova-1.0.0-mac-arm64.zip</a> | 17 bytes | <code>2a0b19afdfe6ba2d01a822bf194bf3a6e59fb0cf1dd907141a6f081a735bfd88</code> |
| <a href="https&#58;//download.deepseek.com/kmv-desk/bin/mac-arm64/develop/komova-1.0.0-mac-arm64.zip.blockmap">komova-1.0.0-mac-arm64.zip.blockmap</a> | 16 bytes | <code>4fd6c7d73e713d7f54f173dfc845d046d267f9e62c80a92670b0696131bfb74a</code> |
| <a href="https&#58;//download.deepseek.com/kmv-desk/feeds/mac-arm64/develop-mac.yml">develop-mac.yml</a> | 283 bytes | <code>29314cc9813a543395bee880970432059e71e35e5a4d4ff1eb3f558063d6a378</code> |
| <a href="https&#58;//download.deepseek.com/kmv-desk/bin/mac-arm64/komova-1.0.0-mac-arm64.dmg">komova-1.0.0-mac-arm64.dmg</a> | 11 bytes | <code>eac5da462cb16554774d722fa4093739ffc9ade2f4c6e8ee54041e71908f1408</code> |
| <a href="https&#58;//download.deepseek.com/kmv-desk/bin/mac-arm64/komova-1.0.0-mac-arm64.zip">komova-1.0.0-mac-arm64.zip</a> | 17 bytes | <code>2a0b19afdfe6ba2d01a822bf194bf3a6e59fb0cf1dd907141a6f081a735bfd88</code> |
| <a href="https&#58;//download.deepseek.com/kmv-desk/bin/mac-arm64/komova-1.0.0-mac-arm64.zip.blockmap">komova-1.0.0-mac-arm64.zip.blockmap</a> | 16 bytes | <code>4fd6c7d73e713d7f54f173dfc845d046d267f9e62c80a92670b0696131bfb74a</code> |
| <a href="https&#58;//download.deepseek.com/kmv-desk/feeds/mac-arm64/nightly-mac.yml">nightly-mac.yml</a> | 275 bytes | <code>f4128d0bac098b054851a4e75df7a790243aaa45005f2c1fc32306750a7e2ed1</code> |

</details>

In a public repository, the download paths in this summary and the test release ID are public too. A random prefix does not replace access control.
