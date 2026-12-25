// Common bug phrases offered while the visitor types. Matched in the browser, no AI involved.
const PHRASES = [
  { text: 'I never got the confirmation email', keywords: 'email confirmation inbox verify signup' },
  { text: "The password reset link doesn't work", keywords: 'password reset link forgot' },
  { text: "I can't log in to my account", keywords: 'login log sign signin account password' },
  { text: 'The save button does nothing', keywords: 'save button click changes settings' },
  { text: "The page won't load and stays blank", keywords: 'page load loading blank white screen' },
  { text: 'My payment failed but I was still charged', keywords: 'payment pay charged card checkout billing' },
  { text: "My file upload gets stuck and doesn't finish", keywords: 'upload file photo image attachment' },
  { text: 'Search returns no results', keywords: 'search results find filter' },
  { text: 'The app crashes when I open it', keywords: 'app crash crashes freeze open close' },
  { text: 'The layout looks broken on my phone', keywords: 'layout mobile phone screen display overlap' },
];

const LIMIT = 4;

// The sentence being typed starts after the last full stop, question mark, exclamation mark or line break.
export const sentenceStart = (value: string) => value.length - (value.match(/[^.!?\n]*$/)?.[0].trimStart().length ?? 0);

// Phrases with a keyword that begins with the word being typed. Words under three letters match nothing.
export function suggest(value: string): string[] {
  const word = value.match(/[\p{L}]{3,}$/u)?.[0].toLowerCase();
  if (!word) return [];
  return PHRASES.filter(({ text, keywords }) =>
    !value.endsWith(text) && keywords.split(' ').some((keyword) => keyword.startsWith(word)))
    .slice(0, LIMIT)
    .map(({ text }) => text);
}
