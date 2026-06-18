import { describe, it, expect } from "vitest";
import { generateCardsForNote, renderCard, escapeHtml } from "../cards";
import { BUILTIN_NOTE_TYPES, BUILTIN_NOTE_TYPE_IDS, type NoteType } from "../models";
import { makeNote } from "../testing";

const basic = BUILTIN_NOTE_TYPES.find((t) => t.id === BUILTIN_NOTE_TYPE_IDS.BASIC) as NoteType;
const reversed = BUILTIN_NOTE_TYPES.find(
  (t) => t.id === BUILTIN_NOTE_TYPE_IDS.BASIC_REVERSED
) as NoteType;

describe("escapeHtml", () => {
  it("escapes the dangerous HTML characters", () => {
    expect(escapeHtml(`<script>alert("x")&'`)).toBe(
      "&lt;script&gt;alert(&quot;x&quot;)&amp;&#39;"
    );
  });
});

describe("generateCardsForNote", () => {
  it("Basic note type generates exactly one card", () => {
    const note = makeNote("deck1");
    const cards = generateCardsForNote(note, basic);
    expect(cards).toHaveLength(1);
    expect(cards[0].templateIndex).toBe(0);
  });

  it("Basic-and-reversed generates two cards with templateIndex 0 and 1", () => {
    const note = makeNote("deck1", { noteTypeId: reversed.id });
    const cards = generateCardsForNote(note, reversed);
    expect(cards).toHaveLength(2);
    expect(cards.map((c) => c.templateIndex)).toEqual([0, 1]);
  });

  it("every generated card starts in 'new' state with fresh FSRS fields", () => {
    const note = makeNote("deck1", { noteTypeId: reversed.id });
    for (const card of generateCardsForNote(note, reversed)) {
      expect(card.state).toBe("new");
      expect(card.reps).toBe(0);
      expect(card.lapses).toBe(0);
      expect(typeof card.due).toBe("number");
    }
  });

  it("copies noteId and deckId and assigns distinct ids", () => {
    const note = makeNote("deck1");
    const cards = generateCardsForNote(note, reversed);
    expect(cards.every((c) => c.noteId === note.id)).toBe(true);
    expect(cards.every((c) => c.deckId === note.deckId)).toBe(true);
    expect(new Set(cards.map((c) => c.id)).size).toBe(cards.length);
  });

  it("supports an injected id function for deterministic tests", () => {
    let n = 0;
    const note = makeNote("deck1", { noteTypeId: reversed.id });
    const cards = generateCardsForNote(note, reversed, () => `card-${n++}`);
    expect(cards.map((c) => c.id)).toEqual(["card-0", "card-1"]);
  });
});

describe("renderCard", () => {
  it("renders Basic front and back with FrontSide + hr expansion", () => {
    const note = makeNote("deck1", { fields: { Front: "apple", Back: "manzana" } });
    const { front, back } = renderCard(note, basic, 0);
    expect(front).toBe("apple");
    expect(back).toBe("apple<hr>manzana");
  });

  it("renders the reversed card (template index 1) with swapped fields", () => {
    const note = makeNote("deck1", {
      noteTypeId: reversed.id,
      fields: { Front: "apple", Back: "manzana" },
    });
    const { front, back } = renderCard(note, reversed, 1);
    expect(front).toBe("manzana");
    expect(back).toBe("manzana<hr>apple");
  });

  it("HTML-escapes field values to prevent injection", () => {
    const note = makeNote("deck1", {
      fields: { Front: "<script>alert(1)</script>", Back: "a & b" },
    });
    const { front, back } = renderCard(note, basic, 0);
    expect(front).toBe("&lt;script&gt;alert(1)&lt;/script&gt;");
    expect(back).toContain("a &amp; b");
    expect(back).not.toContain("<script>");
  });

  it("leaves a field that literally contains {{tokens}} as escaped text", () => {
    const note = makeNote("deck1", { fields: { Front: "{{Back}}", Back: "real" } });
    const { front } = renderCard(note, basic, 0);
    // The {{Back}} typed by the user is data, not a template token to expand
    expect(front).toBe("{{Back}}");
  });

  it("throws for an out-of-range template index", () => {
    const note = makeNote("deck1");
    expect(() => renderCard(note, basic, 5)).toThrow();
  });
});
