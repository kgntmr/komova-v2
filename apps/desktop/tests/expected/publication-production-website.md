
## Confirm before publishing

核对以下信息后，Click **Review deployments**，选择 <code>desktop-production</code>  and Click **Approve and deploy**；信息有误请Click **Reject**。

| Item | Release |
| --- | --- |
| 发布Environment | <code>production</code> |
| Revision号 | <code>1.0.0</code> |
| 包内渠道标记 | <code>stable</code> |
| 发布Goal渠道 | <code>stable</code> |
| Update rollout percentage | everyone (not set) |
| Platform | <code>win-x64</code> |
| Download address preview | <a href="https&#58;//download.example.com/kmv-desk/bin/win-x64/stable/komova-1.0.0-win-x64.exe">https&#58;//download.example.com/kmv-desk/bin/win-x64/stable/komova-1.0.0-win-x64.exe</a><br>Address after publishing. It may not work before approval. |
| Update YAML | <a href="https&#58;//download.example.com/kmv-desk/feeds/win-x64/stable.yml">https&#58;//download.example.com/kmv-desk/feeds/win-x64/stable.yml</a><br>This release updates the file. Before approval it may be missing or still name the old version. |
| 打包Source | <a href="https&#58;//github.com/owner/repo/actions/runs/20/attempts/3">Inspect打包Run #20 · 第 3 次尝试</a><br>Source: <code>kmv-v1.0.0 @ aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa</code><br>Packaging machine: <code>windows-publisher</code> |
| Signing and notarization | EXE signature verified |
| Fixed website installer | <a href="https&#58;//download.deepseek.com/desktop/kmv-latest-windows-x64.exe">https&#58;//download.deepseek.com/desktop/kmv-latest-windows-x64.exe</a><br>Substitutions为Revision <code>1.0.0</code>；已有Install包会被Substitutions，无防降级保护；官网上传与Refresh在后续 job 中执行. You can 能需另行Approval。 |

### After approval

1. Check the build and the release target again; stop if they differ from the approved summary.
2. 逐个所选渠道独立加锁，上传缺少的File and SkipContent一致的已有File；DiscoverContent冲突则Stop。
3. Update上述Update YAML， and 按单渠道Save独立发布记录。

<details>
<summary>Technical details and file list</summary>

COS bucket: <code>production-1234567890</code>

Approval digest SHA-256: <code>cccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccc</code>

共 2 个File；大小及 SHA-256 对应实际上传字节，包括Update后的 YAML Content。

| File | Size | SHA-256 |
| --- | --- | --- |
| <a href="https&#58;//download.example.com/kmv-desk/bin/win-x64/stable/komova-1.0.0-win-x64.exe">komova-1.0.0-win-x64.exe</a> | 15 bytes | <code>e34210a6de4f653edf588301431c3d69a633638cbf587345cc50a7fed9f38f4c</code> |
| <a href="https&#58;//download.example.com/kmv-desk/feeds/win-x64/stable.yml">stable.yml</a> | 15 bytes | <code>8850e6075dda0080c526269a4de29848c32c2a65e3d81f4a64ed8ce53d4b47c1</code> |

</details>

In a public repository, the download paths in this summary and the test release ID are public too. A random prefix does not replace access control.
