
## Confirm before publishing

Check the details below, then select **Review deployments**, choose <code>desktop-production</code> and select **Approve and deploy**. If anything is wrong, select **Reject**.

| Item | Release |
| --- | --- |
| Environment | <code>production</code> |
| Version | <code>1.0.0</code> |
| Channel in the package | <code>stable</code> |
| Release channels | <code>stable</code>, <code>develop</code>, <code>nightly</code> |
| Update rollout percentage (stable) | 20% |
| Update rollout percentage (develop) | 20% |
| Update rollout percentage (nightly) | 20% |
| Platform | <code>mac-arm64</code> |
| Download address preview | <a href="https&#58;//download.deepseek.com/kmv-desk/bin/mac-arm64/stable/komova-1.0.0-mac-arm64.dmg">https&#58;//download.deepseek.com/kmv-desk/bin/mac-arm64/stable/komova-1.0.0-mac-arm64.dmg</a><br><a href="https&#58;//download.deepseek.com/kmv-desk/bin/mac-arm64/develop/komova-1.0.0-mac-arm64.dmg">https&#58;//download.deepseek.com/kmv-desk/bin/mac-arm64/develop/komova-1.0.0-mac-arm64.dmg</a><br><a href="https&#58;//download.deepseek.com/kmv-desk/bin/mac-arm64/komova-1.0.0-mac-arm64.dmg">https&#58;//download.deepseek.com/kmv-desk/bin/mac-arm64/komova-1.0.0-mac-arm64.dmg</a><br>Address after publishing. It may not work before approval. |
| Update YAML | <a href="https&#58;//download.deepseek.com/kmv-desk/feeds/mac-arm64/stable-mac.yml">https&#58;//download.deepseek.com/kmv-desk/feeds/mac-arm64/stable-mac.yml</a><br><a href="https&#58;//download.deepseek.com/kmv-desk/feeds/mac-arm64/develop-mac.yml">https&#58;//download.deepseek.com/kmv-desk/feeds/mac-arm64/develop-mac.yml</a><br><a href="https&#58;//download.deepseek.com/kmv-desk/feeds/mac-arm64/nightly-mac.yml">https&#58;//download.deepseek.com/kmv-desk/feeds/mac-arm64/nightly-mac.yml</a><br>This release updates the file. Before approval it may be missing or still name the old version. |
| Packaging source | <a href="https&#58;//github.com/owner/repo/actions/runs/11/attempts/1">Packaging run #11 · attempt 1</a><br>Source: <code>master @ bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb</code><br>Packaging machine: <code>fixture-runner</code> |
| Signing and notarization | DMG verified<br>App inside the ZIP verified |
| Fixed website installer | <a href="https&#58;//download.deepseek.com/desktop/kmv-latest-macos-arm64.dmg">https&#58;//download.deepseek.com/desktop/kmv-latest-macos-arm64.dmg</a><br>Replaced by version <code>1.0.0</code>, without downgrade protection. A later job uploads it and purges the cache, and may need its own approval. |

### After approval

1. Check the build and the release target again; stop if they differ from the approved summary.
2. Lock each selected channel, upload missing files and skip identical ones; stop on a content conflict.
3. Update the YAML above and save one release record per channel.

<details>
<summary>Technical details and file list</summary>

COS bucket: <code>prod-1250000000</code>

Approval digest SHA-256: <code>cccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccc</code>

12 files. Sizes and SHA-256 describe the uploaded bytes, including the updated YAML.

| File | Size | SHA-256 |
| --- | --- | --- |
| <a href="https&#58;//download.deepseek.com/kmv-desk/bin/mac-arm64/stable/komova-1.0.0-mac-arm64.dmg">komova-1.0.0-mac-arm64.dmg</a> | 11 bytes | <code>eac5da462cb16554774d722fa4093739ffc9ade2f4c6e8ee54041e71908f1408</code> |
| <a href="https&#58;//download.deepseek.com/kmv-desk/bin/mac-arm64/stable/komova-1.0.0-mac-arm64.zip">komova-1.0.0-mac-arm64.zip</a> | 17 bytes | <code>2a0b19afdfe6ba2d01a822bf194bf3a6e59fb0cf1dd907141a6f081a735bfd88</code> |
| <a href="https&#58;//download.deepseek.com/kmv-desk/bin/mac-arm64/stable/komova-1.0.0-mac-arm64.zip.blockmap">komova-1.0.0-mac-arm64.zip.blockmap</a> | 16 bytes | <code>4fd6c7d73e713d7f54f173dfc845d046d267f9e62c80a92670b0696131bfb74a</code> |
| <a href="https&#58;//download.deepseek.com/kmv-desk/feeds/mac-arm64/stable-mac.yml">stable-mac.yml</a> | 272 bytes | <code>41470592ea08ec87d01f8c72e1fccabb7843be62e0f185507d2a9992eefb041b</code> |
| <a href="https&#58;//download.deepseek.com/kmv-desk/bin/mac-arm64/develop/komova-1.0.0-mac-arm64.dmg">komova-1.0.0-mac-arm64.dmg</a> | 11 bytes | <code>eac5da462cb16554774d722fa4093739ffc9ade2f4c6e8ee54041e71908f1408</code> |
| <a href="https&#58;//download.deepseek.com/kmv-desk/bin/mac-arm64/develop/komova-1.0.0-mac-arm64.zip">komova-1.0.0-mac-arm64.zip</a> | 17 bytes | <code>2a0b19afdfe6ba2d01a822bf194bf3a6e59fb0cf1dd907141a6f081a735bfd88</code> |
| <a href="https&#58;//download.deepseek.com/kmv-desk/bin/mac-arm64/develop/komova-1.0.0-mac-arm64.zip.blockmap">komova-1.0.0-mac-arm64.zip.blockmap</a> | 16 bytes | <code>4fd6c7d73e713d7f54f173dfc845d046d267f9e62c80a92670b0696131bfb74a</code> |
| <a href="https&#58;//download.deepseek.com/kmv-desk/feeds/mac-arm64/develop-mac.yml">develop-mac.yml</a> | 273 bytes | <code>28801b6ee3da68889380740dc124b30b42de5de979c810c13c1b16d3f401ef0b</code> |
| <a href="https&#58;//download.deepseek.com/kmv-desk/bin/mac-arm64/komova-1.0.0-mac-arm64.dmg">komova-1.0.0-mac-arm64.dmg</a> | 11 bytes | <code>eac5da462cb16554774d722fa4093739ffc9ade2f4c6e8ee54041e71908f1408</code> |
| <a href="https&#58;//download.deepseek.com/kmv-desk/bin/mac-arm64/komova-1.0.0-mac-arm64.zip">komova-1.0.0-mac-arm64.zip</a> | 17 bytes | <code>2a0b19afdfe6ba2d01a822bf194bf3a6e59fb0cf1dd907141a6f081a735bfd88</code> |
| <a href="https&#58;//download.deepseek.com/kmv-desk/bin/mac-arm64/komova-1.0.0-mac-arm64.zip.blockmap">komova-1.0.0-mac-arm64.zip.blockmap</a> | 16 bytes | <code>4fd6c7d73e713d7f54f173dfc845d046d267f9e62c80a92670b0696131bfb74a</code> |
| <a href="https&#58;//download.deepseek.com/kmv-desk/feeds/mac-arm64/nightly-mac.yml">nightly-mac.yml</a> | 265 bytes | <code>783cac71022aafe7a6d181d3807f4d40627a92862e28bfeb280b90ed90e0f431</code> |

</details>

In a public repository, the download paths in this summary and the test release ID are public too. A random prefix does not replace access control.
