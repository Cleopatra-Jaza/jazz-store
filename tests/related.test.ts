import { describe, it, expect } from "vitest";
import { pickRelated } from "@/lib/related";

const mk = (slug: string, category: string, gender: string, active = true, name = slug) => ({
  slug,
  name,
  category,
  gender,
  active,
});

describe("pickRelated", () => {
  it("excludes current", () => {
    const current = mk("a", "tops", "men");
    const all = [current, mk("b", "tops", "men")];
    const res = pickRelated(current, all, 4);
    expect(res.map((p) => p.slug)).not.toContain("a");
  });

  it("prefers same category first", () => {
    const current = mk("a", "tops", "men");
    const all = [mk("b", "tops", "women"), mk("c", "bottoms", "men")];
    const res = pickRelated(current, all, 4);
    expect(res[0].slug).toBe("b");
  });

  it("excludes inactive", () => {
    const current = mk("a", "tops", "men");
    const all = [mk("b", "tops", "men", false)];
    const res = pickRelated(current, all, 4);
    expect(res).toHaveLength(0);
  });

  it("fewer than limit available", () => {
    const current = mk("a", "tops", "men");
    const all = [mk("b", "tops", "men")];
    const res = pickRelated(current, all, 4);
    expect(res).toHaveLength(1);
  });

  it("empty list", () => {
    const current = mk("a", "tops", "men");
    expect(pickRelated(current, [], 4)).toEqual([]);
  });

  it("tie ordering by name then slug", () => {
    const current = mk("a", "tops", "men");
    const all = [mk("z", "tops", "men", true, "z"), mk("b", "tops", "men", true, "b")];
    const res = pickRelated(current, all, 4);
    expect(res.map((p) => p.slug)).toEqual(["b", "z"]);
  });

  it("limit 0 returns empty", () => {
    const current = mk("a", "tops", "men");
    const all = [mk("b", "tops", "men")];
    expect(pickRelated(current, all, 0)).toEqual([]);
  });

  it("no duplicates", () => {
    const current = mk("a", "tops", "men");
    const all = [mk("b", "tops", "men")];
    const res = pickRelated(current, all, 4);
    const slugs = res.map((p) => p.slug);
    expect(new Set(slugs).size).toBe(slugs.length);
  });
});

describe("fallback group", () => {
  it("returns exactly limit when enough mixed candidates", () => {
    const current = mk("a", "tops", "men");
    const all = [
      mk("b", "bottoms", "women", true, "b"),
      mk("c", "bottoms", "women", true, "c"),
      mk("d", "bottoms", "women", true, "d"),
      mk("e", "bottoms", "women", true, "e"),
      mk("f", "bottoms", "women", true, "f"),
      mk("g", "bottoms", "women", true, "g"),
    ];
    const res = pickRelated(current, all, 4);
    expect(res).toHaveLength(4);
    expect(res.map((p) => p.slug)).toEqual(["b", "c", "d", "e"]);
  });

  it("candidates sharing gender only are returned", () => {
    const current = mk("a", "tops", "men");
    const all = [mk("b", "bottoms", "men", true, "b")];
    const res = pickRelated(current, all, 4);
    expect(res.map((p) => p.slug)).toEqual(["b"]);
  });

  it("candidates sharing neither are returned", () => {
    const current = mk("a", "tops", "men");
    const all = [mk("b", "bottoms", "women", true, "b")];
    const res = pickRelated(current, all, 4);
    expect(res.map((p) => p.slug)).toEqual(["b"]);
  });
});