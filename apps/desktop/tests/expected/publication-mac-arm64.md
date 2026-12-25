
## Confirm before publishing

核对以下信息后，Click **Review deployments**，选择 <code>desktop-test</code>  and Click **Approve and deploy**；信息有误请Click **Reject**。

| Item | Release |
| --- | --- |
| 发布Environment | <code>test</code> |
| Revision号 | <code>1.0.0</code> |
| 包内渠道标记 | <code>nightly</code> |
| 发布Goal渠道 | <code>nightly</code> |
| Update rollout percentage | everyone (not set) |
| Platform | <code>mac-arm64</code> |
| Test release ID | <code>aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa</code><br>Random prefix of the test download path, so the address is hard to guess. Use the same value when testing consecutive updates. |
| Download address preview | <a href="https&#58;//example.com/kmv-desk/aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa/bin/mac-arm64/komova-1.0.0-mac-arm64.dmg">https&#58;//example.com/kmv-desk/aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa/bin/mac-arm64/komova-1.0.0-mac-arm64.dmg</a><br>Address after publishing. It may not work before approval. |
| Update YAML | <a href="https&#58;//example.com/kmv-desk/aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa/feeds/mac-arm64/nightly-mac.yml">https&#58;//example.com/kmv-desk/aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa/feeds/mac-arm64/nightly-mac.yml</a><br>This release updates the file. Before approval it may be missing or still name the old version. |
| 打包Source | <a href="https&#58;//github.com/owner/repo/actions/runs/10/attempts/2">Inspect打包Run #10 · 第 2 次尝试</a><br>Source: <code>master @ bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb</code><br>Packaging machine: <code>fixture-runner</code> |
| Signing and notarization | DMG verified<br>App inside the ZIP verified |

### After approval

1. Check the build and the release target again; stop if they differ from the approved summary.
2. 逐个所选渠道独立加锁，上传缺少的File and SkipContent一致的已有File；DiscoverContent冲突则Stop。
3. Update上述Update YAML， and 按单渠道Save独立发布记录。

**This release changes only test, not production.**

<details>
<summary>Technical details and file list</summary>

COS bucket: <code>fixture-1250000000</code>

The release ID comes from the original packaging manifest. Packaging uses the form value `test_release_id`, or `DOWNLOAD_TEST_RELEASE_ID` from `presets/test.env` on the machine when that is empty. Publishing does not choose it again.

Approval digest SHA-256: <code>cccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccc</code>

共 4 个File；大小及 SHA-256 对应实际上传字节，包括Update后的 YAML Content。

| File | Size | SHA-256 |
| --- | --- | --- |
| <a href="https&#58;//example.com/kmv-desk/aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa/bin/mac-arm64/komova-1.0.0-mac-arm64.dmg">komova-1.0.0-mac-arm64.dmg</a> | 11 bytes | <code>eac5da462cb16554774d722fa4093739ffc9ade2f4c6e8ee54041e71908f1408</code> |
| <a href="https&#58;//example.com/kmv-desk/aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa/bin/mac-arm64/komova-1.0.0-mac-arm64.zip">komova-1.0.0-mac-arm64.zip</a> | 23 bytes | <code>7039e7b3e00d39fbfb2948ba31b6216ac9ffff01b4117a1cec08025255d9ad10</code> |
| <a href="https&#58;//example.com/kmv-desk/aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa/bin/mac-arm64/komova-1.0.0-mac-arm64.zip.blockmap">komova-1.0.0-mac-arm64.zip.blockmap</a> | 16 bytes | <code>4fd6c7d73e713d7f54f173dfc845d046d267f9e62c80a92670b0696131bfb74a</code> |
| <a href="https&#58;//example.com/kmv-desk/aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa/feeds/mac-arm64/nightly-mac.yml">nightly-mac.yml</a> | 276 bytes | <code>86180a8b9207744d8300e993040f28ad8812f16cf30367b2f04f5dcfadb87452</code> |

</details>

In a public repository, the download paths in this summary and the test release ID are public too. A random prefix does not replace access control.
