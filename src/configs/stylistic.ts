import type { OptionsComponentExts, OptionsOverrides, StylisticConfig, TypedFlatConfigItem } from "../types";
import { GLOB_SRC } from "../globs";
import { pluginKirkLin, pluginUnicorn } from "../plugins";
import { interopDefault } from "../utils";

export const StylisticConfigDefaults: StylisticConfig = {
  braceStyle: "1tbs",
  experimental: false,
  indent: 2,
  jsx: true,
  quotes: "double",
  semi: true,
};

export interface StylisticOptions extends StylisticConfig, OptionsComponentExts, OptionsOverrides {
  lessOpinionated?: boolean;
}

export async function stylistic(
  options: StylisticOptions = {},
): Promise<TypedFlatConfigItem[]> {
  const {
    braceStyle,
    componentExts = [],
    experimental,
    indent,
    jsx,
    lessOpinionated = false,
    overrides = {},
    quotes,
    semi,
  } = {
    ...StylisticConfigDefaults,
    ...options,
  };

  const pluginStylistic = await interopDefault(import("@stylistic/eslint-plugin"));

  const config = pluginStylistic.configs.customize({
    braceStyle,
    experimental,
    indent,
    jsx,
    pluginName: "style",
    quotes,
    semi,
  }) as TypedFlatConfigItem;

  return [
    // Goes first, so `overrides` can turn it off. The rule only supports JavaScript, hence `files`
    {
      files: [GLOB_SRC, ...componentExts.map(ext => `**/*.${ext}`)],
      name: "kirklin/stylistic/switch-case-braces",
      plugins: {
        unicorn: pluginUnicorn,
      },
      rules: {
        "unicorn/switch-case-braces": ["error", "always"],
      },
    },
    {
      name: "kirklin/stylistic/rules",
      plugins: {
        kirklin: pluginKirkLin,
        style: pluginStylistic,
      },
      rules: {
        ...config.rules,

        "kirklin/consistent-chaining": "error",
        "kirklin/consistent-list-newline": "error",
        "style/brace-style": ["error", "1tbs", { allowSingleLine: false }],
        "style/member-delimiter-style": ["error", { multiline: { delimiter: "semi" } }],

        ...(lessOpinionated
          ? {
              curly: ["error", "all"],
            }
          : {
              "curly": ["error", "all"],
              "kirklin/if-newline": "error",
              "kirklin/top-level-function": "error",
            }
        ),

        "style/generator-star-spacing": ["error", { after: true, before: false }],
        "style/yield-star-spacing": ["error", { after: true, before: false }],

        ...overrides,
      },
    },
  ];
}
