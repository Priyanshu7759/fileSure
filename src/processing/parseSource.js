/** Parses filings JSON text. Malformed input is reported as a message instead of throwing. */
export function parseSourceText(text) {
  if (typeof text !== 'string' || text.trim() === '') {
    return { ok: false, data: null, error: 'The file is empty.' };
  }
  try {
    return { ok: true, data: JSON.parse(text), error: null };
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error);
    return { ok: false, data: null, error: `The file is not valid JSON: ${detail}` };
  }
}
