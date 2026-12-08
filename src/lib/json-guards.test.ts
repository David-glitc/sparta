import { describe, expect, it } from "vitest";
import {
  arrayOf,
  asRecord,
  field,
  isRecord,
  numberOrNumericString,
  optionalNumber,
  optionalString,
  ownApiBody,
  ownArrayField,
  parseStringArray,
  pickFields,
  stringArray,
} from "@/lib/json-guards";

describe("isRecord", () => {
  it("accepts plain objects", () => {
    expect(isRecord({ a: 1 })).toBe(true);
  });

  it("rejects null, arrays and primitives", () => {
    for (const value of [null, undefined, [], [1], "x", 1, true]) {
      expect(isRecord(value)).toBe(false);
    }
  });
});

describe("asRecord", () => {
  it("gives an empty record for anything that isn't an object", () => {
    expect(asRecord("hello")).toEqual({});
    expect(asRecord(null)).toEqual({});
    expect(asRecord([1, 2])).toEqual({});
  });
});

describe("stringArray and parseStringArray", () => {
  it("keeps only the string items", () => {
    expect(stringArray(["a", 1, null, "b", {}])).toEqual(["a", "b"]);
  });

  it("gives [] for a value that isn't an array", () => {
    expect(stringArray({ 0: "a" })).toEqual([]);
  });

  it("parses a JSON array stored in a text column", () => {
    expect(parseStringArray('["Arsenal","Chelsea"]')).toEqual(["Arsenal", "Chelsea"]);
  });

  it("gives [] for bad JSON, empty text or a JSON object", () => {
    expect(parseStringArray("{not json")).toEqual([]);
    expect(parseStringArray("")).toEqual([]);
    expect(parseStringArray(null)).toEqual([]);
    expect(parseStringArray('{"a":"b"}')).toEqual([]);
  });
});

describe("optionalString and optionalNumber", () => {
  it("pass through values of the right type", () => {
    expect(optionalString("x")).toBe("x");
    expect(optionalNumber(0)).toBe(0);
  });

  it("drop values of the wrong type and non-finite numbers", () => {
    expect(optionalString(5)).toBeUndefined();
    expect(optionalNumber("5")).toBeUndefined();
    expect(optionalNumber(Number.NaN)).toBeUndefined();
    expect(optionalNumber(Number.POSITIVE_INFINITY)).toBeUndefined();
  });
});

describe("pickFields", () => {
  const spec = {
    handle: "string",
    amount: "number",
    public: "boolean",
    clubs: "string[]",
    outcome: ["yes", "no"],
  } as const;

  it("keeps every field whose value has the declared kind", () => {
    const body = { handle: "ana", amount: 5, public: false, clubs: ["Arsenal"], outcome: "no" };
    expect(pickFields(body, spec)).toEqual(body);
  });

  it("leaves out fields of the wrong kind as if they were never sent", () => {
    const picked = pickFields(
      { handle: { x: 1 }, amount: "5", public: "true", clubs: "Arsenal", outcome: "maybe" },
      spec,
    );
    expect(picked).toEqual({});
  });

  it("leaves out numbers that aren't finite", () => {
    expect(pickFields({ amount: Number.NaN }, spec)).toEqual({});
  });

  it("keeps only the string items of a string array", () => {
    expect(pickFields({ clubs: ["Arsenal", 7, "Chelsea"] }, spec).clubs).toEqual(["Arsenal", "Chelsea"]);
  });

  it("ignores keys the spec doesn't name", () => {
    expect(pickFields({ handle: "ana", isAdmin: true }, spec)).toEqual({ handle: "ana" });
  });

  it("gives {} when the body isn't an object", () => {
    expect(pickFields("not an object", spec)).toEqual({});
    expect(pickFields(null, spec)).toEqual({});
  });
});

describe("ownArrayField and ownApiBody", () => {
  it("return the array field when it is an array", () => {
    expect(ownArrayField<number>({ items: [1, 2] }, "items")).toEqual([1, 2]);
  });

  it("return undefined for a missing or non-array field", () => {
    expect(ownArrayField({ error: "boom" }, "items")).toBeUndefined();
    expect(ownArrayField({ items: "x" }, "items")).toBeUndefined();
  });

  it("give {} for a body that isn't an object", () => {
    expect(ownApiBody<{ ok: boolean }>(null)).toEqual({});
    expect(ownApiBody<{ ok: boolean }>("<html>")).toEqual({});
  });
});

describe("field", () => {
  const body = { a: { b: [{ c: "x" }, { c: "y" }] } };

  it("follows object keys and array indexes", () => {
    expect(field(body, "a", "b", "1", "c")).toBe("y");
  });

  it("gives undefined for a missing step, a bad index or a primitive in the way", () => {
    expect(field(body, "a", "missing", "c")).toBeUndefined();
    expect(field(body, "a", "b", "5", "c")).toBeUndefined();
    expect(field(body, "a", "b", "-1")).toBeUndefined();
    expect(field(body, "a", "b", "first")).toBeUndefined();
    expect(field("text", "length")).toBeUndefined();
  });
});

describe("arrayOf", () => {
  it("keeps the items the reader accepts", () => {
    expect(arrayOf([1, "2", 3, null], optionalNumber)).toEqual([1, 3]);
  });

  it("gives [] for a value that isn't an array", () => {
    expect(arrayOf({ 0: 1 }, optionalNumber)).toEqual([]);
  });
});

describe("numberOrNumericString", () => {
  it("keeps finite numbers and numeric strings as they are", () => {
    expect(numberOrNumericString(12.5)).toBe(12.5);
    expect(numberOrNumericString("12.5")).toBe("12.5");
  });

  it("rejects text, blanks and non-finite numbers", () => {
    expect(numberOrNumericString("lots")).toBeUndefined();
    expect(numberOrNumericString(" ")).toBeUndefined();
    expect(numberOrNumericString(Number.NaN)).toBeUndefined();
  });
});
