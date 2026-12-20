import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
test("paper and midnight themes meet AA for body, metadata, and annotations", () => {
  const css = readFileSync("app/globals.css", "utf8").replace(/\s|"/g, "");
  function light(hex: string) {
    return hex
      .match(/../g)!
      .map((x) => parseInt(x, 16) / 255)
      .map((x) => (x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4))
      .reduce((s, x, i) => s + x * [0.2126, 0.7152, 0.0722][i], 0);
  }
  for (const selector of [":root{", ":root[data-theme=dark]{"]) {
    const block = css.split(selector)[1].split("}")[0];
    const color = (key: string) =>
      light(block.match(new RegExp("--" + key + ":#([0-9a-f]{6})"))![1]);
    for (const bg of ["paper", "sheet"])
      for (const fg of ["ink", "muted", "red", "teal"]) {
        const [a, b] = [color(bg), color(fg)].sort((x, y) => y - x);
        assert.ok((a + 0.05) / (b + 0.05) >= 4.5);
      }
  }
});
