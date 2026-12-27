/**
 * Sync configuration: defines all transformation rules for converting
 * antfu/eslint-config source code into kirklin/eslint-config.
 *
 * This file is the single source of truth for all brand replacements
 * and intentional customizations.
 */

export interface Replacement {
  /** String literal or RegExp to find */
  find: string | RegExp;
  /** Replacement string (supports $1, $2 etc. for regex captures) */
  replace: string;
}

export interface FileCustomization {
  /** Relative path from project root */
  file: string;
  /** Replacements to apply after brand replacement */
  replacements: Replacement[];
}

export interface SyncConfig {
  upstream: {
    repo: string;
    branch: string;
    tempDir: string;
  };
  syncPaths: string[];
  /** Files upstream does not have, kept when their directory is mirrored */
  ownFiles: string[];
  brandReplacements: Replacement[];
  customizations: FileCustomization[];
  packageJsonOverrides: Record<string, any>;
  packageJsonDepReplacements: Record<string, string>;
  /** Upstream peer ranges to widen, keyed by package name */
  peerDependencyRanges: Record<string, { upstream: string; ours: string }>;
  /** Optional peers of upstream that our defaults need installed */
  peersToDependencies: string[];
  extraScripts: Record<string, string>;
  removeFromPackageJson: {
    scripts: string[];
    devDependencies: string[];
  };
  dependencyVersionStrategy: "merge-higher";
  workspaceDepReplacements: Record<string, string>;
  /** Local trustPolicyExclude entries to keep when upstream's yaml overwrites ours */
  workspaceTrustPolicyExclude: string[];
}

export const syncConfig: SyncConfig = {
  upstream: {
    repo: "https://github.com/antfu/eslint-config.git",
    branch: "main",
    tempDir: ".sync-upstream",
  },

  // ── Paths to sync from upstream ──────────────────────────────────────
  syncPaths: [
    "src/",
    "test/",
    "fixtures/",
    "bin/",
    ".github/",
    "scripts/typegen.ts",
    "scripts/versiongen.ts",
    ".gitignore",
    "eslint.config.ts",
    "tsconfig.json",
    "tsdown.config.ts",
    "vitest.config.ts",
  ],

  // ── Our own files inside the synced directories ──────────────────────
  ownFiles: [
    "test/switch-case-braces.test.ts",
  ],

  // ── Brand replacements ───────────────────────────────────────────────
  // Applied in order, so longer and more specific patterns come first.
  //
  // IMPORTANT: These only replace references to "eslint-config" itself.
  // References to other antfu projects (e.g. @antfu/install-pkg,
  // eslint-processor-vue-blocks, eslint-config-flat-gitignore) are
  // intentionally NOT replaced.
  brandReplacements: [
    // ── Package & plugin names ──
    { find: "@antfu/eslint-config", replace: "@kirklin/eslint-config" },
    { find: "eslint-plugin-antfu", replace: "eslint-plugin-kirklin" },

    // ── Variable / identifier names ──
    { find: "pluginAntfu", replace: "pluginKirkLin" },

    // ── Factory function ──
    { find: /\bfunction antfu\s*\(/g, replace: "function kirklin(" },
    { find: /\bexport default antfu\b/g, replace: "export default kirklin" },

    // ── Import/export references ──
    // Handles: { antfu }, { antfu, ... }, import antfu from, etc.
    { find: /\bimport antfu\b/g, replace: "import kirklin" },
    { find: /\{ antfu \}/g, replace: "{ kirklin }" },
    { find: /\{ antfu,/g, replace: "{ kirklin," },
    { find: /\bantfu \}/g, replace: "kirklin }" },

    // ── Function calls: antfu( ──
    { find: /\bantfu\(\s*\{/g, replace: "kirklin({" },
    { find: /\bantfu\(\s*\)/g, replace: "kirklin()" },
    { find: /\bantfu\(/g, replace: "kirklin(" },

    // ── Plugin object key: `antfu: pluginXxx` ──
    { find: /^(\s+)antfu: plugin/gm, replace: "$1kirklin: plugin" },
    { find: /(['"])antfu(['"])\s*:\s*plugin/g, replace: "$1kirklin$2: plugin" },

    // ── Config/rule name prefix: 'antfu/' or "antfu/" ──
    // These appear in config names like 'antfu/javascript/rules'
    // and rule names like 'antfu/consistent-chaining'
    { find: /(['"`])antfu\//g, replace: "$1kirklin/" },

    // ── GitHub URL for THIS project only ──
    // Use regex to match exactly "eslint-config" at end of path or before non-word char,
    // so it won't match eslint-config-flat-gitignore, eslint-config-inspector, etc.
    // Also excludes /issues/, /pull/, /blob/, /tree/ paths (upstream issue references).
    { find: /github\.com\/antfu\/eslint-config(?!\/(?:issues|pull|blob|tree))(?=[/"'\s#)]|\.git|$)/g, replace: "github.com/kirklin/eslint-config" },

    // ── Author and branding in comments/strings ──
    { find: /Anthony's ESLint config/g, replace: "Kirk Lin's ESLint config" },
    { find: /Anthony Fu <[^>]*>/g, replace: "Kirk Lin" },
    { find: /Anthony Fu \(https:\/\/github\.com\/antfu\/\)/g, replace: "Kirk Lin (https://github.com/kirklin/)" },
    { find: "https://github.com/sponsors/antfu", replace: "https://www.buymeacoffee.com/linkirk" },
  ],

  // ── File-level customizations (applied AFTER brand replacements) ──────
  //
  // These represent intentional differences from upstream.
  // Each customization is a find/replace within a specific file.
  customizations: [
    // ── stylistic.ts: our style defaults ──
    {
      file: "src/configs/stylistic.ts",
      replacements: [
        // Quotes default: double
        { find: "quotes: 'single'", replace: "quotes: 'double'" },
        // Semi default: true
        { find: "semi: false", replace: "semi: true" },
        // Brace style default: 1tbs (only if upstream has braceStyle field)
        { find: "braceStyle: 'stroustrup'", replace: "braceStyle: '1tbs'" },

        // Add extra rules after 'kirklin/consistent-chaining': 'error',
        // We add: brace-style, member-delimiter-style
        {
          find: "'kirklin/consistent-chaining': 'error',",
          replace: [
            "'kirklin/consistent-chaining': 'error',",
            "        'style/brace-style': ['error', '1tbs', { allowSingleLine: false }],",
            "        'style/member-delimiter-style': ['error', { multiline: { delimiter: 'semi' } }],",
          ].join("\n"),
        },

        // Require braces in every `case`. The rule comes from unicorn and only supports JavaScript,
        // so it gets an item of its own with `files`, ahead of the main one so `overrides` can turn it off
        {
          find: "import type { OptionsOverrides, StylisticConfig, TypedFlatConfigItem } from '../types'",
          replace: "import type { OptionsComponentExts, OptionsOverrides, StylisticConfig, TypedFlatConfigItem } from '../types'\nimport { GLOB_SRC } from '../globs'",
        },
        { find: "import { pluginKirkLin } from '../plugins'", replace: "import { pluginKirkLin, pluginUnicorn } from '../plugins'" },
        { find: "extends StylisticConfig, OptionsOverrides {", replace: "extends StylisticConfig, OptionsComponentExts, OptionsOverrides {" },
        { find: "    braceStyle,\n", replace: "    braceStyle,\n    componentExts = [],\n" },
        {
          find: "  return [\n",
          replace: [
            "  return [",
            "    // Goes first, so `overrides` can turn it off. The rule only supports JavaScript, hence `files`",
            "    {",
            // eslint-disable-next-line no-template-curly-in-string
            "      files: [GLOB_SRC, ...componentExts.map(ext => `**/*.${ext}`)],",
            "      name: 'kirklin/stylistic/switch-case-braces',",
            "      plugins: {",
            "        unicorn: pluginUnicorn,",
            "      },",
            "      rules: {",
            "        'unicorn/switch-case-braces': ['error', 'always'],",
            "      },",
            "    },",
            "",
          ].join("\n"),
        },

        // Replace kirklin/curly (plugin doesn't have it) with builtin curly
        { find: "'kirklin/curly': 'error',", replace: "'curly': ['error', 'all']," },

        // We leave out upstream's reasonable-newline: its line breaks make code too tall,
        // and no option keeps `["error", { ... }]` on one line
        { find: /^\s*'kirklin\/reasonable-newline': 'error',\n/m, replace: "" },
      ],
    },

    // ── typescript.ts: erasableOnly default ──
    {
      file: "src/configs/typescript.ts",
      replacements: [
        { find: "erasableOnly = false", replace: "erasableOnly = true" },
      ],
    },

    // ── tsconfig.json: our custom settings ──
    {
      file: "tsconfig.json",
      replacements: [
        // Add erasableSyntaxOnly for our erasableOnly preference
        {
          find: "\"skipLibCheck\": true",
          replace: "\"erasableSyntaxOnly\": true,\n    \"skipLibCheck\": true",
        },
      ],
    },

    // ── fixtures/eslint.config.ts: disable erasableOnly for test fixtures ──
    {
      file: "fixtures/eslint.config.ts",
      replacements: [
        {
          find: "typescript: true,",
          replace: "typescript: {\n      erasableOnly: false,\n    },",
        },
      ],
    },

    // ── svelte.ts: default quotes ──
    {
      file: "src/configs/svelte.ts",
      replacements: [
        // We default to double quotes in svelte too
        { find: "quotes = 'single'", replace: "quotes = 'double'" },
      ],
    },

    // ── yaml.ts: default quotes ──
    {
      file: "src/configs/yaml.ts",
      replacements: [
        // We default to double quotes in yaml too
        { find: "quotes = 'single'", replace: "quotes = 'double'" },
      ],
    },

    // ── vue.ts: brace style and extra rules ──
    {
      file: "src/configs/vue.ts",
      replacements: [
        // braceStyle default: 1tbs instead of upstream's stroustrup
        { find: "braceStyle = 'stroustrup'", replace: "braceStyle = '1tbs'" },
        // brace-style: upstream now uses variable braceStyle, just override allowSingleLine
        { find: /('vue\/brace-style': \[\s*'error',\s*braceStyle,\s*\{ allowSingleLine: )true/, replace: "$1false" },
        // Add component-api-style and expand component-name-in-template-casing
        {
          find: "'vue/component-name-in-template-casing': ['error', 'PascalCase'],",
          replace: [
            "// only allows <script setup>.",
            "        'vue/component-api-style': ['error', ['script-setup']],",
            "        'vue/component-name-in-template-casing': ['error', 'PascalCase', {",
            "          globals: ['RouterView', 'RouterLink'],",
            "          registeredComponentsOnly: false,",
            "        }],",
          ].join("\n"),
        },
      ],
    },

    // ── vitest.config.ts: exclude .sync-upstream ──
    {
      file: "vitest.config.ts",
      replacements: [
        {
          find: "test: {",
          replace: "test: {\n    exclude: ['.sync-upstream/**', 'node_modules/**'],",
        },
      ],
    },

    // ── fixtures.test.ts: run eslint without npx, which looks for it in the wrong folder on Windows ──
    {
      file: "test/fixtures.test.ts",
      replacements: [
        {
          find: "x('npx', ['eslint', '.', '--fix'], {",
          replace: "x(process.execPath, [resolve('node_modules/eslint/bin/eslint.js'), '.', '--fix'], {",
        },
      ],
    },

    // ── .gitignore: ignore .sync-upstream ──
    {
      file: ".gitignore",
      replacements: [
        { find: ".eslint-config-inspector", replace: ".eslint-config-inspector\n.sync-upstream" },
      ],
    },

    // ── fixtures/input/typescript.ts: erasableOnly compatibility ──
    {
      file: "fixtures/input/typescript.ts",
      replacements: [
        // Parameter properties are not erasable, replace with explicit assignment
        {
          find: [
            "class Dog extends Animal {",
            "  constructor(private alias: string) {",
            "    super(alias);",
            "  }",
          ].join("\n"),
          replace: [
            "class Dog extends Animal {",
            "  private alias: string;",
            "  constructor(alias: string) {",
            "    super(alias);",
            "    this.alias = alias;",
            "  }",
          ].join("\n"),
        },
      ],
    },

    // ── factory.ts: console.log → console.warn (no-console rule) ──
    {
      file: "src/factory.ts",
      replacements: [
        {
          find: /console\.log\((['"])(\[@kirklin\/eslint-config\])/g,
          replace: "console.warn($1$2",
        },
        // The component files switch-case-braces also covers
        {
          find: "        lessOpinionated: options.lessOpinionated,\n",
          replace: [
            "        componentExts: [",
            "          ...componentExts,",
            "          ...enableSvelte ? ['svelte'] : [],",
            "          ...enableAstro ? ['astro'] : [],",
            "        ],",
            "        lessOpinionated: options.lessOpinionated,",
            "",
          ].join("\n"),
        },
      ],
    },
  ],

  // ── package.json overrides ─────────────────────────────────────────────
  packageJsonOverrides: {
    name: "@kirklin/eslint-config",
    description: "Kirk Lin's ESLint config",
    author: "Kirk Lin (https://github.com/kirklin/)",
    homepage: "https://github.com/kirklin/eslint-config",
    funding: "https://www.buymeacoffee.com/linkirk",
    repository: {
      type: "git",
      url: "git+https://github.com/kirklin/eslint-config.git",
    },
    bugs: {
      url: "https://github.com/kirklin/eslint-config/issues",
    },
  },

  // Dependency name replacements in package.json
  packageJsonDepReplacements: {
    "eslint-plugin-antfu": "eslint-plugin-kirklin",
    "@antfu/eslint-config": "@kirklin/eslint-config",
  },

  // Upstream's CLI installs these newer majors, which its own peer ranges reject
  peerDependencyRanges: {
    "eslint-plugin-solid": { upstream: "^0.17.0", ours: "^0.17.0 || ^0.18.0" },
    "prettier-plugin-astro": { upstream: "^0.14.0", ours: "^0.14.0 || ^1.0.0" },
  },

  // We turn erasableOnly on by default, which loads this plugin
  peersToDependencies: ["eslint-plugin-erasable-syntax-only"],

  // Extra scripts we have that upstream doesn't
  extraScripts: {
    "lint:fix": "eslint --fix",
    "test:update": "vitest -u",
    "sync:upstream": "pnpm tsx scripts/sync-upstream.ts",
  },

  // Fields to remove from package.json (upstream-only things)
  removeFromPackageJson: {
    scripts: [],
    devDependencies: ["skills-npm"],
  },

  // ── pnpm-workspace.yaml ────────────────────────────────────────────────
  dependencyVersionStrategy: "merge-higher",

  workspaceDepReplacements: {
    "eslint-plugin-antfu": "eslint-plugin-kirklin",
    "@antfu/eslint-config": "@kirklin/eslint-config",
  },

  workspaceTrustPolicyExclude: [],
};
