/** Render the verified publication plan for GitHub's native deployment reviewers. */
import { load } from 'js-yaml'
import { z } from 'zod'
import { createHash } from 'node:crypto'
import { createReadStream } from 'node:fs'
import { desktopWebsiteInstallerUrl } from '@komova/kmv-desktop-publisher/desktop-auto-update-environment.mjs'
import type { DesktopRetainedSource } from '@komova/kmv-desktop-publisher/desktop-release-store.ts'
import type { desktopDeploymentEnvironment } from '@komova/kmv-desktop-publisher/desktop-publish-route.ts'
import type { DesktopUploadPlan } from './desktop-upload-plan.ts'

function text(value: string): string {
  return value.replace(/[&<>"'|`\r\n\\*_\[\]()!~:]/gu, character => `&#${character.charCodeAt(0)};`)
}

function code(value: string): string { return `<code>${text(value)}</code>` }
function row(label: string, value: string): string { return `| ${label} | ${value} |` }
function link(url: string, label = url): string { return `<a href="${text(url)}">${text(label)}</a>` }

/**
 * Render Chinese approval details after package, destination and signature verification succeeds.
 * @param source Verified retained packaging identity; a test plan requires its validated release ID.
 * @param plans Validated per-channel upload plans; YAML contents are the bytes that will be uploaded.
 * @param approval Digest bound to the approved manifest and upload plans.
 * File SHA-256 hex supports `shasum -a 256` on downloads; upload reconciliation separately uses SHA-512 base64.
 * @param uploadWebsite Whether the selected operation also replaces the production website installer.
 * @param environment Deployment environment selected by the preparation job.
 * @param bucketOverride Bucket name used when website-only publication has no channel upload plan.
 * @param origin Production download origin from the publishing configuration.
 * @returns GitHub-flavored Markdown with final URLs and upload-byte fingerprints, without credentials or local paths.
 */
export async function desktopPublicationSummary(
  source: DesktopRetainedSource,
  plans: readonly { readonly channel: 'nightly' | 'stable' | 'develop'; readonly plan: DesktopUploadPlan }[],
  approval: string,
  uploadWebsite: boolean,
  environment: ReturnType<typeof desktopDeploymentEnvironment>,
  bucketOverride: string | undefined,
  origin: string,
): Promise<string> {
  const first = plans[0]?.plan
  const environmentName = first?.environment ?? source.preset
  const target = first?.target ?? source.target
  const version = first?.version ?? source.version
  const bucket = first?.bucket ?? bucketOverride ?? ''
  const targetChannels = plans.map(entry => entry.channel)
  const files: string[] = []
  const installers: string[] = []
  const feeds: string[] = []
  const percentageRows: string[] = []
  const signingResult = target.startsWith('win-') ? 'EXE signature verified' : 'DMG verified<br>App inside the ZIP verified'
  const installerExtension = { 'mac-arm64': '.dmg', 'mac-x64': '.dmg', 'win-x64': '.exe', 'win-arm64': '.exe', 'linux-x64': '.AppImage' }[target]
  for (const { channel, plan } of plans) {
    const origin = new URL(plan.publicUrl).origin
    const url = (key: string) => `${origin}/${key.split('/').map(encodeURIComponent).join('/')}`
    for (const file of plan.artifacts) {
      const hash = createHash('sha256')
      let size = 0
      const bytes = file.contents === undefined ? createReadStream(file.path) : [Buffer.from(file.contents)]
      for await (const chunk of bytes) { size += chunk.length; hash.update(chunk) }
      files.push(row(link(url(file.key), file.filename), `${size} bytes | ${code(hash.digest('hex'))}`))
      if (!file.channelMetadata && file.filename.endsWith(installerExtension)) installers.push(link(url(file.key)))
      if (file.channelMetadata) {
        feeds.push(link(url(file.key)))
        const metadata = z.object({ stagingPercentage: z.number().optional() }).parse(load(file.contents!))
        const label = plans.length > 1 ? `Update rollout percentage (${channel})` : 'Update rollout percentage'
        percentageRows.push(row(label, metadata.stagingPercentage === undefined ? 'everyone (not set)' : `${metadata.stagingPercentage}%`))
      }
    }
  }
  const runUrl = `https://github.com/${source.repository}/actions/runs/${source.runId}/attempts/${source.attempt}`
  const automatic = environment === 'desktop-production-nightly'
  return [
    '', '## Confirm before publishing', '',
    automatic ? `Published automatically by ${code(environment)} after the checks pass.`
      : `Check the details below, then select **Review deployments**, choose ${code(environment)} and select **Approve and deploy**. If anything is wrong, select **Reject**.`, '',
    '| Item | Release |', '| --- | --- |',
    row('Environment', code(environmentName)),
    row('Version', code(version)),
    row('Channel in the package', code(source.channel)),
    row('Release channels', targetChannels.length > 0 ? targetChannels.map(channel => code(channel)).join(', ') : 'no update channel (website installer only)'),
    ...percentageRows,
    row('Platform', code(target)),
    ...(environmentName === 'test' ? [row('Test release ID', `${code(source.testReleaseId!)}<br>Random prefix of the test download path, so the address is hard to guess. Use the same value when testing consecutive updates.`)] : []),
    ...(plans.length > 0 ? [
      row('Download address preview', `${installers.join('<br>')}<br>Address after publishing. It may not work before approval.`),
      row('Update YAML', `${feeds.join('<br>')}<br>This release updates the file. Before approval it may be missing or still name the old version.`),
    ] : []),
    row('Packaging source', `${link(runUrl, `Packaging run #${source.runId} · attempt ${source.attempt}`)}<br>Source: ${code(`${source.sourceRef} @ ${source.commit}`)}<br>Packaging machine: ${code(source.runnerName)}`),
    target === 'linux-x64' ? row('AppImage integrity', 'Size and SHA-512 verified') : row('Signing and notarization', signingResult),
    ...(uploadWebsite && environmentName === 'production' ? [row('Fixed website installer',
      `${link(desktopWebsiteInstallerUrl(target, origin))}<br>Replaced by version ${code(version)}, without downgrade protection. A later job uploads it and purges the cache, and may need its own approval.`)] : []),
    '', automatic ? '### Automatic release steps' : '### After approval', '',
    ...(plans.length > 0 ? [
      '1. Check the build and the release target again; stop if they differ from the approved summary.',
      '2. Lock each selected channel, upload missing files and skip identical ones; stop on a content conflict.',
      '3. Update the YAML above and save one release record per channel.',
    ] : [
      '1. Skip the update channels. A later website job verifies the production installer SHA-512, replaces the fixed website download and purges the cache.',
    ]), '',
    ...(environmentName === 'test' ? ['**This release changes only test, not production.**', ''] : []),
    '<details>', '<summary>Technical details and file list</summary>', '',
    `COS bucket: ${code(bucket)}`, '',
    ...(environmentName === 'test' ? [
      'The release ID comes from the original packaging manifest. Packaging uses the form value `test_release_id`, or `DOWNLOAD_TEST_RELEASE_ID` from `presets/test.env` on the machine when that is empty. Publishing does not choose it again.', '',
    ] : []),
    `Approval digest SHA-256: ${code(approval)}`, '',
    ...(files.length > 0 ? [
      `${files.length} files. Sizes and SHA-256 describe the uploaded bytes, including the updated YAML.`, '',
      '| File | Size | SHA-256 |', '| --- | --- | --- |', ...files, '',
    ] : ['No update channel is selected, so there is no list of channel files.', '']),
    '</details>', '',
    'In a public repository, the download paths in this summary and the test release ID are public too. A random prefix does not replace access control.', '',
  ].join('\n')
}
