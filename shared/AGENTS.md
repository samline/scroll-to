Cross-site UI owns presentation and behavior exactly once. Read ../AGENTS.md and README.md. Forward native/scope attributes; use typed catalogs. Tokens and branded font/assets are shared; page content stays in its owner. Every shared change requires Home, Examples and Docs validation.

Use [package-landing-docs](https://github.com/samline/package-landing-docs) as the design and behavior reference. Check shared changes against its current components and the local design-reference.json. Keep package-specific data and integrations local.

Follow the template synchronization contract: arrow setup/mountElements cleanup, live code copying, WOFF2 Fonts, shared CSS-loading policy and delayed-control/reveal regressions. Do not restore custom-element classes, copied runtime CSS or duplicate source strings.

Follow the root [PageSpeed performance contract](https://github.com/samline/package-landing-docs/blob/main/AGENTS.md#pagespeed-performance-contract) for targets, asset/loading conventions, layout stability, measurement evidence and publication verification. Keep this policy linked when replicating the theme.
