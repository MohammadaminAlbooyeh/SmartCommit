/** True for text that is an API key or token rather than a model name, e.g. pasted into the wrong field. */
export function looksLikeApiKey(text: string): boolean {
  const t = text.trim();
  return (
    /^(AIza|AQ\.|sk-|ya29\.)/.test(t) ||
    (t.length >= 32 && !/[-:]/.test(t.slice(0, 12)) && /[A-Z]/.test(t) && /\d/.test(t))
  );
}
