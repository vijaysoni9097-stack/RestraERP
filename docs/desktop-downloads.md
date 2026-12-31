# Kavora desktop releases and Engineer Square downloads

The workflow is [Kavora desktop release](https://github.com/vijaysoni9097-stack/RestraERP/actions/workflows/kavora-desktop-release.yml). It builds from the source commit associated with each run; local uncommitted changes cannot be included in a GitHub Actions build.

## Build and verification

Pushes to `main`, `v*` tags, pull requests and manual dispatch build Windows x64 and macOS arm64 on native runners. A manual `source_sha` can require an exact source commit. Tags must match the version in `package.json`.

Windows verification silently installs the NSIS package into a temporary directory, checks the installed bundled runtime and workspace service, then uninstalls it. Mac verification checks the application signature and both native architectures, verifies and mounts the DMG, then starts the service using its bundled Node runtime. Service checks use a temporary data directory and a temporary loopback port, require the registration/activation screen, and leave existing restaurant data alone. These are runtime and installation checks; they do not automate the desktop UI or activate a customer licence.

The pairing job independently recalculates checksums and file sizes. It rejects a missing platform, mixed source commits or versions, incorrect architectures, malformed installers and changed bytes. Only the complete verified pair is saved as `Kavora-desktop-release`, with `release-manifest.json` and `SHA256SUMS`. Windows publisher signing and Apple notarization are not configured by this workflow.

Run the local checks with:

```sh
npm run test:release
npm run test:smoke
```

## First-time shared publisher setup

The current shared publisher registers HisabERP, Preclinic and Karivo. Add Kavora to it before enabling this repository's publishing job. The included [publisher patch](integrations/engineersquare-downloads-kavora.patch) was prepared against downloads-repository commit `68e04a4b075bfb673c55d5b96f99ebee74d9e992`. It adds `kavora: vijaysoni9097-stack/RestraERP`, updates the action input description, and adds tests for successful Kavora DMG publication, failed uploads and superseded source builds. It leaves existing product registrations in place.

In a checkout of `Vijaysoni9097/engineersquare-downloads`, apply the patch and run its tests:

```sh
git apply --check /Users/vijaysoni/git/RestraERP/docs/integrations/engineersquare-downloads-kavora.patch
git apply /Users/vijaysoni/git/RestraERP/docs/integrations/engineersquare-downloads-kavora.patch
node --test tests/*.test.mjs
```

Review and publish that repository change through your usual Git process. Use the resulting full commit SHA as `DOWNLOADS_PUBLISHER_REF` below. The workflow checks out this reviewed commit and invokes its local publishing action, so it does not depend on a mutable action branch or a placeholder commit. It fails before requesting the publishing token if that commit does not register this Kavora repository.

In **RestraERP → Settings → Secrets and variables → Actions**, configure:

| Kind | Name | Value |
| --- | --- | --- |
| Variable | `DOWNLOADS_APP_ID` | ID of the existing Engineer Square downloads publishing GitHub App |
| Variable | `DOWNLOADS_PUBLISHER_REF` | Full 40-character downloads-repository commit SHA containing Kavora support |
| Secret | `DOWNLOADS_APP_PRIVATE_KEY` | Existing publishing App private key, stored as an encrypted Actions secret |
| Variable | `DOWNLOADS_PUBLISH_ENABLED` | `true` when setup is complete |

The publishing App remains installed only on `Vijaysoni9097/engineersquare-downloads`, with Contents read/write and Metadata read permissions. Its action requests a short-lived token restricted to that repository and revokes it at job completion. The source repository's read-only workflow token provides build evidence. No website token or customer activation signing key is needed.

After the source changes are committed and pushed to `main`, the workflow can build, verify and publish the pair. A manual run on `main` can retry publication. Publishing stays off when `DOWNLOADS_PUBLISH_ENABLED` is unset or false. Tags and pull requests only build and verify.

## Website synchronization

The publisher verifies successful native and pair-verification jobs, checks that the source branch still points to the built commit, uploads both installers into a draft release, verifies the uploaded checksums and sizes, then publishes the release. It updates only `catalogue/kavora.json`, preserving the other applications and all previously published installer assets. Failed uploads cannot advance the catalogue; superseded builds cannot replace newer downloads.

The existing Engineer Square website source already registers Kavora in `src/lib/products.ts` and `src/lib/public-desktop-release.mjs`. Its catalogue loader reads:

```text
https://raw.githubusercontent.com/Vijaysoni9097/engineersquare-downloads/main/catalogue/kavora.json
```

It accepts only a complete Windows x64 and Mac arm64 pair from the expected repository and release, with valid checksums and source-run evidence. The `/downloads` page displays the corresponding buttons, version, sizes and checksums. Requests revalidate every 60 seconds, with a possible additional GitHub CDN delay. A first release shows download buttons when the valid catalogue is available; before that it shows “Download being prepared.” Subsequent installer updates need no website commit or deployment.

Check the first release by confirming both native jobs, pairing and publishing pass, then verify `catalogue/kavora.json`, both GitHub release assets and the two Kavora buttons at [Engineer Square downloads](https://www.engineersquare.in/downloads). Never substitute an older commit or publish a single-platform package to make a failed run appear complete.

No release or remote settings were changed while preparing this integration. The first real native pair and website download synchronization remain pending the reviewed repository changes and Actions configuration above.
