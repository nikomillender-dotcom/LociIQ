import type { Card, Note, NoteType } from "./models";
import { initFSRSFields } from "./fsrs";

/**
 * Escape a raw field value for safe HTML interpolation. Note fields are
 * user-authored free text — without this, a field like `<script>` would
 * execute when a rendered card is injected via dangerouslySetInnerHTML.
 */
export function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

const defaultIdFn = (): string => crypto.randomUUID();

/**
 * Generate the Cards for a Note — one per template in its NoteType
 * (Basic → 1 card, Basic-and-reversed → 2). Each card starts in 'new'
 * state via initFSRSFields(). Pure: returns cards, does NOT persist them.
 */
export function generateCardsForNote(
  note: Note,
  noteType: NoteType,
  idFn: () => string = defaultIdFn
): Card[] {
  return noteType.templates.map((_template, templateIndex) => ({
    id: idFn(),
    noteId: note.id,
    deckId: note.deckId,
    templateIndex,
    ...initFSRSFields(),
  }));
}

// Substitute {{Field}} tokens with escaped field values. {{FrontSide}} is left
// intact here and resolved by the caller (it expands to the rendered front).
function renderTemplate(template: string, fields: Record<string, string>): string {
  return template.replace(/\{\{(\w+)\}\}/g, (match, name: string) => {
    if (name === "FrontSide") return match;
    const value = fields[name];
    return value === undefined ? "" : escapeHtml(value);
  });
}

/**
 * Render a card's front and back HTML from its Note + NoteType template.
 * Field values are HTML-escaped; only the template's literal markup (e.g. <hr>)
 * and the resolved {{FrontSide}} are structural. The result is safe to inject
 * via dangerouslySetInnerHTML. Images are rendered separately by the UI from
 * note.imageUrl — there is no {{Image}} token in the built-in note types.
 */
export function renderCard(
  note: Note,
  noteType: NoteType,
  templateIndex: number
): { front: string; back: string } {
  const template = noteType.templates[templateIndex];
  if (!template) {
    throw new Error(`renderCard: no template at index ${templateIndex} for note type "${noteType.name}"`);
  }
  const front = renderTemplate(template.frontTemplate, note.fields);
  const back = renderTemplate(template.backTemplate, note.fields).replace(
    /\{\{FrontSide\}\}/g,
    front
  );
  return { front, back };
}
