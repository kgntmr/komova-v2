
## Confirm before publishing

Check the details below, then select **Review deployments**, choose <code>desktop-production</code> and select **Approve and deploy**. If anything is wrong, select **Reject**.

| Item | Release |
| --- | --- |
| Environment | <code>production</code> |
| Version | <code>1.0.0</code> |
| Channel in the package | <code>stable</code> |
| Release channels | <code>stable</code> |
| Update rollout percentage | everyone (not set) |
| Platform | <code>win-x64</code> |
| Download address preview | <a href="https&#58;//download.example.com/kmv-desk/bin/win-x64/stable/komova-1.0.0-win-x64.exe">https&#58;//download.example.com/kmv-desk/bin/win-x64/stable/komova-1.0.0-win-x64.exe</a><br>Address after publishing. It may not work before approval. |
| Update YAML | <a href="https&#58;//download.example.com/kmv-desk/feeds/win-x64/stable.yml">https&#58;//download.example.com/kmv-desk/feeds/win-x64/stable.yml</a><br>This release updates the file. Before approval it may be missing or still name the old version. |
| Packaging source | <a href="https&#58;//github.com/owner/repo/actions/runs/20/attempts/3">Packaging run #20 · attempt 3</a><br>Source: <code>kmv-v1.0.0 @ aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa</code><br>Packaging machine: <code>windows-publisher</code> |
| Signing and notarization | EXE signature verified |
| Fixed website installer | <a href="https&#58;//download.deepseek.com/desktop/kmv-latest-windows-x64.exe">https&#58;//download.deepseek.com/desktop/kmv-latest-windows-x64.exe</a><br>Replaced by version <code>1.0.0</code>, without downgrade protection. A later job uploads it and purges the cache, and may need its own approval. |

### After approval

1. Check the build and the release target again; stop if they differ from the approved summary.
2. Lock each selected channel, upload missing files and skip identical ones; stop on a content conflict.
3. Update the YAML above and save one release record per channel.

<details>
<summary>Technical details and file list</summary>

COS bucket: <code>production-1234567890</code>

Approval digest SHA-256: <code>cccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccc</code>

2 files. Sizes and SHA-256 describe the uploaded bytes, including the updated YAML.

| File | Size | SHA-256 |
| --- | --- | --- |
| <a href="https&#58;//download.example.com/kmv-desk/bin/win-x64/stable/komova-1.0.0-win-x64.exe">komova-1.0.0-win-x64.exe</a> | 15 bytes | <code>e34210a6de4f653edf588301431c3d69a633638cbf587345cc50a7fed9f38f4c</code> |
| <a href="https&#58;//download.example.com/kmv-desk/feeds/win-x64/stable.yml">stable.yml</a> | 15 bytes | <code>8850e6075dda0080c526269a4de29848c32c2a65e3d81f4a64ed8ce53d4b47c1</code> |

</details>

In a public repository, the download paths in this summary and the test release ID are public too. A random prefix does not replace access control.
