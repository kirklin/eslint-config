import { parse } from "@typescript-eslint/parser";

interface Item {
  /** What two items are matched by */
  id: string;
  text: string;
  /** Whitespace before the item, along with a trailing comma if there is one */
  gap: string;
}

/**
 * Returns the code of `theirs` with the line breaks of `ours`.
 *
 * Upstream formats its source with `reasonable-newline`, which we leave out, and
 * `eslint --fix` does not join the lines it splits. So wherever two neighboring
 * tokens are also neighbors in our version, the whitespace between them is taken
 * from there. New code keeps upstream's layout, and indentation is left to ESLint.
 */
export function keepLayout(ours: string, theirs: string): string {
  const ourItems = toItems(ours);
  const theirItems = toItems(theirs);
  const matches = matchItems(ourItems, theirItems);

  const result = theirItems.map((item, index) => {
    const match = matches[index];
    if (match === -1) {
      return item.gap + item.text;
    }
    const isNeighbor = index === 0
      ? match === 0
      : matches[index - 1] !== -1 && matches[index - 1] === match - 1;
    return (isNeighbor ? ourItems[match].gap : item.gap) + ourItems[match].text;
  }).join("");

  const resultItems = toItems(result);
  if (resultItems.length !== theirItems.length || resultItems.some((item, index) => item.id !== theirItems[index].id)) {
    throw new Error("Keeping our layout would change the code");
  }
  return result;
}

/** Splits code into tokens and comments, without trailing commas */
function toItems(code: string): Item[] {
  const { comments = [], tokens = [] } = parse(code, {
    comment: true,
    range: true,
    sourceType: "module",
    tokens: true,
  });
  const isTrailingComma = (index: number) => tokens[index].value === "," && [")", "]", "}"].includes(tokens[index + 1]?.value);

  const nodes = [
    ...tokens.filter((_, index) => !isTrailingComma(index)).map(({ range }) => ({ isComment: false, range })),
    ...comments.map(({ range }) => ({ isComment: true, range })),
  ].sort((a, b) => a.range[0] - b.range[0]);

  let end = 0;
  const items = nodes.map(({ isComment, range }) => {
    const text = code.slice(...range);
    const gap = code.slice(end, range[0]);
    end = range[1];
    // The lines of a block comment move with the indentation around it
    return { gap, id: isComment ? text.replace(/\n\s*/g, "\n") : text, text };
  });
  return [...items, { gap: code.slice(end), id: "", text: "" }];
}

/** For each of their items, the index of the same item in ours or -1, by longest common subsequence */
function matchItems(ours: Item[], theirs: Item[]): number[] {
  const width = theirs.length + 1;
  const lengths = new Uint32Array((ours.length + 1) * width);
  for (let i = ours.length - 1; i >= 0; i--) {
    for (let j = theirs.length - 1; j >= 0; j--) {
      lengths[i * width + j] = ours[i].id === theirs[j].id
        ? lengths[(i + 1) * width + j + 1] + 1
        : Math.max(lengths[(i + 1) * width + j], lengths[i * width + j + 1]);
    }
  }

  const matches = theirs.map(() => -1);
  let i = 0;
  let j = 0;
  while (i < ours.length && j < theirs.length) {
    if (ours[i].id === theirs[j].id) {
      matches[j++] = i++;
    } else if (lengths[(i + 1) * width + j] >= lengths[i * width + j + 1]) {
      i++;
    } else {
      j++;
    }
  }
  return matches;
}
