# Selective Vercel deployments

On 2026-11-29, enabled **Skip deployments when there are no changes to the root directory or its dependencies** for all four Vercel projects:

| Project | Root directory |
| --- | --- |
| youthfinlab-homepage | apps/homepage |
| invest-game-admin | apps/admin |
| invest-game-stock-sim | apps/stock-sim |
| invest-game-finance-sim | apps/finance-sim |

The saved Enabled state was verified after reloading each settings page. Files outside the root directory remain included in builds; the existing build commands and environments are unchanged.

Vercel uses the workspace dependency graph, not a homepage-only path filter. Keep internal imports declared as workspace dependencies in package.json. Homepage depends on @repo/brand and @repo/utils; admin, stock-sim and finance-sim depend on @repo/ui, @repo/db, @repo/hooks and @repo/utils.

Turborepo dry runs verified:

- The homepage image-renderer-only commit selects youthfinlab-homepage#build.
- Dependents of @repo/ui select admin#build, stock-sim#build and finance-sim#build.
- Dependents of @repo/db select those same three app builds.

These dry runs verify dependency selection, not a new remote build of a shared-package change. Root-level files outside workspace packages may trigger all projects; shared configuration changes should not be blindly skipped. Lockfile changes are analyzed per project dependency. Manual redeployments are not a substitute for testing Git-triggered skipping.

Reference: https://vercel.com/docs/monorepos#skipping-unaffected-projects
