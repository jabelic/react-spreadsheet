import { parsePastedText } from "./paste";

describe("parsePastedText()", () => {
  test("keeps literal double quotes when pasting a single value", () => {
    expect(parsePastedText('"Value"')).toEqual([[{ value: '"Value"' }]]);
  });

  test("keeps literal double quotes for quoted numeric single values", () => {
    expect(parsePastedText('"123"')).toEqual([[{ value: '"123"' }]]);
  });

  test("preserves literal quotes in simple quoted multi-cell fields", () => {
    expect(parsePastedText('"aa"\ta')).toEqual([
      [{ value: '"aa"' }, { value: "a" }],
    ]);
  });

  test("unquotes quoted fields that protect tab separators", () => {
    expect(parsePastedText('"Value\t1"\tValue2')).toEqual([
      [{ value: "Value\t1" }, { value: "Value2" }],
    ]);
  });
});
