# pnpm Standalone Runtime and Node Version Management

Research date: 2026-08-17

## Conclusion

The current pnpm installation is not corrupt. The repository shell resolves `pnpm` to a shim under `~/.local/share/pnpm/bin`, and that shim launches `@pnpm/exe`. pnpm documents `@pnpm/exe` as a standalone distribution packaged with Node.js so it can run without a system Node installation.[^installation] Its embedded Node is therefore intentional.

The Node 26 engine warning is nevertheless misleading for this project: the shell's FNM-managed `node` is Node 24, while standalone pnpm reports its own embedded Node as the current engine. pnpm itself explicitly describes the architectural split between `@pnpm/exe`'s SEA-bundled Node and the shell Node that actually runs lifecycle scripts.[^issue-11690] An open pnpm bug reports the same failure class: after pnpm activates one Node version, `node --version` reports that version but pnpm's `engines.node` check reports another.[^issue-10608] Older open reports document similar disagreement between the Node selected by NVM/FNM or pnpm's own environment manager and the Node pnpm uses for engine checks or scripts.[^issue-3016][^issue-7349]

For pnpm 11, pnpm's intended project-level replacement for `useNodeVersion` and `executionEnv.nodeVersion` is `devEngines.runtime` or `engines.runtime`; those older settings were removed.[^pnpm-11] For this application, `devEngines.runtime` is the relevant project pin. `pnpm install` resolves its version specification to an exact runtime and checksum in `pnpm-lock.yaml`, then uses that local runtime for project scripts.[^package-json] For global Node selection, pnpm 11.22.0's supported exact command is `pnpm runtime set node 24.16.0 -g`; `pnpm env` is deprecated.[^runtime][^env] The pnpm 11.22.0 release also specifically optimizes resolution of exact, stable runtime versions.[^pnpm-11.22]

That makes the pnpm-native direction:

```json
{
  "devEngines": {
    "runtime": {
      "name": "node",
      "version": "24.16.0",
      "onFail": "download"
    }
  }
}
```

Keep the existing `"engines": { "node": ">=24 <25" }` compatibility range. In pnpm, `engines.node` is a compatibility check; it does not itself install or select Node.[^package-json] The exact `devEngines.runtime` pin serves a different purpose: it makes project script execution reproducible at Node 24.16.0. An exact pin is appropriate for this migration; a range such as `>=24 <25` would allow a later `pnpm install` to resolve and lock a newer Node 24 release.

Pair the runtime pin with exact `nodeVersion: 24.16.0` in `pnpm-workspace.yaml`. `nodeVersion` tells pnpm which Node version to use for package `engines` validation; it does not install or select the shell executable.[^cli-settings] This distinction matters for standalone `@pnpm/exe`, whose embedded Node is otherwise visible in some validation paths.

```yaml
nodeVersion: 24.16.0
```

`engineStrict` is optional and defaults to `false`. Turning it on makes an incompatible dependency's `engines.node` declaration a hard install error; the root project's own incompatible `engines` declaration fails installation regardless of this setting.[^cli-settings] With `nodeVersion: 24.16.0`, enabling it is a useful guard against adding dependencies that reject the target runtime. The tradeoff is that stale or overly narrow engine metadata in a transitive dependency can block an otherwise working install. It is not required merely to select Node or to suppress the standalone-Node-26 mismatch, so it should be enabled only after that policy tradeoff is accepted.

If strict dependency enforcement is desired after accepting that tradeoff, add:

```yaml
engineStrict: true
```

## Supported pnpm 11.22.0 Migration Workflow

The supported global install-and-select command is:

```bash
pnpm runtime set node 24.16.0 --global
```

`-g` is the supported short form of `--global`. `runtime set` installs the requested runtime, and the global option selects it globally.[^runtime] There is no separate `pnpm runtime use` step: pnpm's deprecation guide maps the old install-and-use command `pnpm env use --global <version>` directly to `pnpm runtime set node <version> -g`.[^env]

In pnpm 11 on Linux, the default `globalBinDir` is `~/.local/share/pnpm/bin`; pnpm uses that directory as the target for globally installed command shims.[^other-settings] Therefore shell activation is PATH-based:

1. Keep `~/.local/share/pnpm/bin` in `PATH` exactly once and before any FNM multishell or FNM installation path.
2. Disable the FNM initialization block reversibly rather than deleting it or any installed runtimes.
3. Start a fresh login shell, or clear Bash's remembered command locations with `hash -r`, before validating `command -v node`.

`pnpm runtime set` does not make the project-local `devEngines.runtime` pin control every bare `node` invocation in pnpm 11. The global `node` shim selected through `globalBinDir` is what supplies interactive and login shells. Project-aware global shims are a pnpm 12 feature and are explicitly unavailable in pnpm 11.[^other-settings]

The project declaration and the global runtime deliberately complement each other:

- global `pnpm runtime set ... -g` supplies `node` through pnpm's global bin directory;
- `devEngines.runtime` makes `pnpm install`, project scripts, and `pnpm exec` use the locked local runtime;
- `nodeVersion` fixes the exact version used for package engine validation;
- the existing `engines.node` range continues to advertise Node 24 compatibility.

Adding or changing `devEngines.runtime` requires a normal `pnpm install` so pnpm can resolve the runtime and record its exact version and checksum in `pnpm-lock.yaml`.[^package-json] The resulting manifest and lockfile changes should be committed together. An exact 24.16.0 specification avoids runtime-version drift, although pnpm may still add or normalize the runtime-related lockfile entries.

No Corepack command is part of this workflow. Since pnpm 11, Node runtimes installed through `pnpm runtime set node` do not even extract the Node archive's bundled `corepack`, `npm`, or `npx` files.[^runtime]

### Safe rollback

Keep FNM and all of its installed Node versions intact until both the shell and repository verification pass. If rollback is needed:

1. restore or uncomment the saved FNM initialization block in the Bash startup file;
2. remove only the migration's pnpm-first PATH stanza, or put the FNM initialization after it so FNM's selected Node is first;
3. run `hash -r` or open a fresh login shell;
4. verify `command -v node` points into FNM and `node --version` reports the retained FNM runtime.

The pnpm-managed runtime does not need to be deleted to roll back. Leaving it installed makes the rollback non-destructive and allows the migration to be retried.

## What pnpm Manages

| Mechanism | Purpose | Selects a runtime? |
| --- | --- | --- |
| `engines.node` | Declares the Node versions on which the package works. Root-project mismatches are checked by pnpm. | No |
| `nodeVersion` in `pnpm-workspace.yaml` | Chooses the Node version against which dependency `engines` fields are checked, normally with `engineStrict`; useful for aligning validation with a separately selected runtime. | No |
| `devEngines.runtime` | Pins development runtime(s); install resolves and locks an exact runtime and checksum, and project scripts use it. | Yes, for the project |
| `engines.runtime` | Gives a dependency a downloaded runtime for its CLI or postinstall behavior; unlike `devEngines.runtime`, it remains relevant to production-only installation. | Yes |
| `pnpm runtime set node 24.16.0 -g` | Installs/selects global Node 24.16.0 and exposes its command through pnpm's global bin directory. | Yes, for the shell when that bin directory wins PATH resolution |

The `nodeVersion` workspace setting can correct this warning path, but it is only one part of the configuration: pnpm documents it as the version used when validating package engine ranges, not as the Node executable used by pnpm or scripts.[^cli-settings] Pair it with `devEngines.runtime` and the global `pnpm runtime` installation so validation, project execution, and interactive-shell execution all describe Node 24.16.0.

This was also verified locally against the exact warning. The standalone CLI warned that its current Node was `v26.0.0` for a normal project-aware command, while the same command with `--config.node-version=24.16.0` completed without the warning. This confirms `nodeVersion` is the narrow validation workaround; it does not change which Node executable runs scripts.

## Version-Specific Limits

- Under pnpm 11, `devEngines.runtime` controls scripts run through pnpm. The documentation only promises that a bare `node` command entered inside the project follows the project pin starting with pnpm 12.0.0-rc.2.[^package-json] For this migration, pnpm's globally installed Node shim—not the project pin—must therefore win normal shell PATH resolution.
- `devEngines.runtime` is treated as a development dependency internally and can be skipped by `pnpm install --prod`. pnpm added `engines.runtime` for runtime behavior that must also exist in production-only installs.[^issue-10144]
- pnpm 11 removed `useNodeVersion` and `executionEnv.nodeVersion`; advice that recommends either is stale for the installed pnpm major.[^pnpm-11]
- pnpm's own repository now describes pnpm as a Node version manager and points users to `pnpm runtime`.[^repository]

## Upstream Issue Status

The closest direct upstream report is [pnpm/pnpm#10608](https://github.com/pnpm/pnpm/issues/10608), which is open and labeled as a bug as of the research date. It demonstrates a managed Node reporting correctly through `node --version` while pnpm's engine check reports a different Node.[^issue-10608]

[pnpm/pnpm#11690](https://github.com/pnpm/pnpm/issues/11690) is not about the warning, but it is authoritative evidence for the cause: pnpm describes the standalone executable as having its own SEA-bundled Node, distinct from the shell Node that runs lifecycle scripts.[^issue-11690]

Two older open issues demonstrate the broader version-selection problem:

- [pnpm/pnpm#3016](https://github.com/pnpm/pnpm/issues/3016) reports pnpm ignoring the Node selected through NVM in WSL and later includes an FNM/PATH-ordering reproduction.[^issue-3016]
- [pnpm/pnpm#7349](https://github.com/pnpm/pnpm/issues/7349) reports `pnpm env use --global` activating the requested Node while pnpm continues checking against another version.[^issue-7349]

These issues support classifying the observed warning as an upstream runtime-detection problem. They do not establish that pnpm maintainers have formally marked this exact pnpm 11.22.0 plus `get-pnpm` scenario as a duplicate, so that narrower claim should not be made without a dedicated reproduction or maintainer response.

## Sources

All sources are first-party pnpm documentation, repository material, or upstream pnpm issues retrieved on 2026-08-17.

[^installation]: pnpm, “Installation”: https://pnpm.io/installation
[^package-json]: pnpm, “package.json”: https://pnpm.io/package_json
[^cli-settings]: pnpm, “CLI & Node.js Settings”: https://pnpm.io/settings/cli
[^runtime]: pnpm, “pnpm runtime”: https://pnpm.io/cli/runtime
[^env]: pnpm, “pnpm env” (deprecated): https://pnpm.io/cli/env
[^pnpm-11]: pnpm, “pnpm 11”: https://github.com/pnpm/pnpm.io/blob/main/blog/releases/11.0.md
[^pnpm-11.22]: pnpm, “pnpm 11.22”: https://github.com/pnpm/pnpm/releases/tag/v11.22.0
[^repository]: pnpm source repository: https://github.com/pnpm/pnpm
[^other-settings]: pnpm, “Other Settings” (`globalBinDir`, pnpm 11 bin layout, and pnpm 12-only project-aware shims): https://pnpm.io/settings/other
[^issue-10608]: pnpm issue #10608, “pnpm doesn't detect the version of node it manages”: https://github.com/pnpm/pnpm/issues/10608
[^issue-11690]: pnpm issue #11690, “GVS engine field should resolve per-snapshot for deps with engines.runtime pins”: https://github.com/pnpm/pnpm/issues/11690
[^issue-3016]: pnpm issue #3016, “.nvmrc with non-default Node.js version does not work”: https://github.com/pnpm/pnpm/issues/3016
[^issue-7349]: pnpm issue #7349, “Your Node version is incompatible -Pnpm”: https://github.com/pnpm/pnpm/issues/7349
[^issue-10144]: pnpm issue #10144, “pnpm i --prod does not install devEngines.runtime”: https://github.com/pnpm/pnpm/issues/10144
