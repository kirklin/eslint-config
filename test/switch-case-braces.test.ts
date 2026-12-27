import type { OptionsConfig } from "../src";
import { ESLint } from "eslint";
import { describe, expect, it } from "vitest";
import { kirklin } from "../src";

async function fix(code: string, filePath: string, options: OptionsConfig = {}) {
  const eslint = new ESLint({
    fix: true,
    overrideConfigFile: true,
    baseConfig: await kirklin({ typescript: true, vue: true, ...options }) as any,
  });
  const [result] = await eslint.lintText(code, { filePath });
  return result.output ?? code;
}

const bare = `switch (kind) {
  case "a":
    first();
    break;
  case "b":
  case "c":
    second();
    break;
  default:
    third();
}
`;

const braced = `switch (kind) {
  case "a": {
    first();
    break;
  }
  case "b":
  case "c": {
    second();
    break;
  }
  default: {
    third();
  }
}
`;

describe("switch-case-braces", () => {
  it("adds braces to every case with a body", async () => {
    expect(await fix(bare, "switch.js")).toBe(braced);
  });

  it("leaves braced cases alone", async () => {
    expect(await fix(braced, "switch.js")).toBe(braced);
  });

  it("covers scripts in vue files", async () => {
    const vue = (code: string) => `<script setup lang="ts">\n${code}</script>\n\n<template>\n  <div />\n</template>\n`;
    expect(await fix(vue(bare), "Switch.vue")).toBe(vue(braced));
  });

  it("still works when the unicorn rules are off", async () => {
    expect(await fix(bare, "switch.js", { unicorn: false })).toBe(braced);
  });

  it("covers svelte and astro files", async () => {
    const svelte = (code: string) => `<script lang="ts">\n${code.replace(/^(?=.)/gm, "  ")}</script>\n`;
    expect(await fix(svelte(bare), "Switch.svelte", { svelte: true })).toBe(svelte(braced));
    const astro = (code: string) => `---\n${code}---\n\n<div />\n`;
    expect(await fix(astro(bare), "Switch.astro", { astro: true })).toBe(astro(braced));
  });

  it("can be turned off with overrides", async () => {
    const off = { overrides: { "unicorn/switch-case-braces": "off" } } as const;
    expect(await fix(bare, "switch.js", { stylistic: off })).toBe(bare);
  });

  it("does not break files in other languages", async () => {
    for (const [code, file] of [["{ \"a\": 1 }\n", "a.json"], ["a: 1\n", "a.yaml"], ["# Title\n", "a.md"], ["a = 1\n", "a.toml"]]) {
      expect(await fix(code, file)).toBe(code);
    }
  });

  it("goes away with the stylistic rules", async () => {
    expect(await fix(bare, "switch.js", { stylistic: false })).toBe(bare);
  });
});
