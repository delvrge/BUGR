import '@fontsource-variable/inter';
import { parseReport, renderReport, reportText } from './report';
import { sentenceStart, suggest } from './suggestions';
import { AiConnect, answeringState, type ChatMessage, type ConnectionState } from '@tensorpass/aiconnect';

const SYSTEM = `You help a visitor write a bug report. Reply in the visitor's language.
Write the report with these sections, each heading on its own line, in this form:
## Title:
## Steps to reproduce:
## Expected result:
## Actual result:
Number the steps. Fill in obvious details yourself from context, such as opening the page before clicking a button on it, or that a save button should save. Do not invent specifics the visitor cannot be assumed to have seen, such as error messages, versions or devices.
Never write "unknown", "not specified" or placeholders. After the report, add "## Question:" and ask exactly one short follow-up question about the most useful missing detail.
Use no other Markdown.
If the visitor asks about something else, say in one sentence that you only help with bug reports.`;

const client = new AiConnect({ siteKey: import.meta.env.VITE_TENSORPASS_SITE_KEY });
const messages: ChatMessage[] = [{ role: 'system', content: SYSTEM }];

const element = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const statusLine = element('status');
const actions = element('actions');
const log = element('log');
const errorLine = element('error');
const form = element<HTMLFormElement>('ask');
const input = element<HTMLTextAreaElement>('input');
const send = element<HTMLButtonElement>('send');
const suggestions = element<HTMLUListElement>('suggestions');
let highlighted = -1;
let busy = false;

function button(label: string, onClick: () => unknown): HTMLButtonElement {
  const node = document.createElement('button');
  node.type = 'button';
  node.textContent = label;
  node.addEventListener('click', onClick);
  return node;
}

function bubble(role: 'user' | 'assistant', text: string): HTMLDivElement {
  const node = document.createElement('div');
  node.className = `message ${role}`;
  node.textContent = text;
  log.append(node);
  return node;
}

// Sign in calls must run inside the click, or the browser blocks the popup.
function signInButtons(): HTMLButtonElement[] {
  return client.webAccounts.map((account) =>
    button(`Sign in with ${account === 'tensorpass' ? 'TensorPass' : 'OpenRouter'}`, () =>
      client.signIn(account).catch(showError)));
}

// Errors have their own line: a connection change redraws the status line and would hide them.
function showError(error: unknown) {
  errorLine.textContent = error instanceof Error ? error.message : String(error);
  errorLine.hidden = false;
}

function render(state: ConnectionState) {
  send.disabled = busy || !answeringState(state);
  actions.replaceChildren();
  switch (state.status) {
    case 'connected':
      statusLine.textContent = `Answering with ${state.providerName}.`;
      actions.append(button('Disconnect', () =>
        (state.account ? client.signOut() : client.disconnect()).catch(showError)));
      break;
    case 'noWallet':
      statusLine.textContent = state.signInFailure?.message
        ?? (answeringState(state) ? 'You can try a few free answers.' : 'Sign in to start.');
      actions.append(...signInButtons());
      break;
    case 'disconnected':
      statusLine.textContent = 'Connect your AI account to start.';
      actions.append(button('Connect', () => client.connect().catch(showError)), ...signInButtons());
      break;
    case 'error':
      statusLine.textContent = state.message;
      actions.append(button('Try again', () => client.connect().catch(showError)), ...signInButtons());
      break;
    case 'signingIn':
      statusLine.textContent = 'Waiting for sign in…';
      actions.append(button('Cancel', () => client.cancelSignIn()));
      break;
    default:
      statusLine.textContent = 'Connecting…';
  }
}

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  const text = input.value.trim();
  const state = answeringState(client.state);
  if (!text || !state || busy) return;

  busy = true;
  send.disabled = true;
  errorLine.hidden = true;
  const question: ChatMessage = { role: 'user', content: text };
  const asked = bubble('user', text);
  const answer = bubble('assistant', '…');
  let streamed = '';
  input.value = '';

  try {
    const { message } = await state.session.chat({
      messages: [...messages, question],
      onText: (delta) => {
        streamed += delta;
        answer.replaceChildren(...renderReport(parseReport(streamed)));
      },
    });
    const blocks = parseReport(message.content);
    if (!blocks.length) throw new Error(`${state.providerName} sent an empty answer. Please try again.`);
    answer.replaceChildren(...renderReport(blocks));
    messages.push(question, message);
    if (blocks.some((block) => block.kind === 'heading')) {
      const copy = button('Copy report', () =>
        navigator.clipboard.writeText(reportText(blocks))
          .then(() => { copy.textContent = 'Copied'; })
          .catch(showError));
      copy.className = 'copy';
      answer.append(copy);
    }
    busy = false;
    render(client.state);
  } catch (error) {
    asked.remove();
    answer.remove();
    input.value = text;
    busy = false;
    render(client.state);
    showError(error);
  }
});

function hideSuggestions() {
  suggestions.hidden = true;
  suggestions.replaceChildren();
  highlighted = -1;
}

// Replaces only the sentence being typed, so earlier sentences stay.
function pick(phrase: string) {
  input.value = input.value.slice(0, sentenceStart(input.value)) + phrase;
  hideSuggestions();
  input.focus();
}

function highlight(index: number) {
  const items = suggestions.querySelectorAll('button');
  highlighted = (index + items.length) % items.length;
  items.forEach((item, i) => item.classList.toggle('active', i === highlighted));
}

input.addEventListener('input', () => {
  hideSuggestions();
  for (const phrase of suggest(input.value)) {
    const item = button(phrase, () => pick(phrase));
    // Keeps the focus in the box, so the list does not close before the tap lands.
    item.addEventListener('pointerdown', (event) => event.preventDefault());
    suggestions.appendChild(document.createElement('li')).append(item);
  }
  suggestions.hidden = !suggestions.childElementCount;
});
input.addEventListener('blur', (event) => {
  if (!suggestions.contains(event.relatedTarget as Node | null)) hideSuggestions();
});

// Arrows choose a suggestion, Escape closes the list. Enter takes the chosen one, or else sends.
// Shift+Enter starts a new line. Enter that only confirms an IME word is left alone.
input.addEventListener('keydown', (event) => {
  if (event.isComposing) return;
  if (!suggestions.hidden) {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      highlight(event.key === 'ArrowDown' ? highlighted + 1 : Math.max(highlighted, 0) - 1);
      return;
    }
    if (event.key === 'Escape') return hideSuggestions();
    const chosen = suggestions.querySelector<HTMLButtonElement>('.active');
    if (event.key === 'Enter' && !event.shiftKey && chosen) {
      event.preventDefault();
      chosen.click();
      return;
    }
  }
  if (event.key !== 'Enter' || event.shiftKey) return;
  event.preventDefault();
  hideSuggestions();
  if (!send.disabled) form.requestSubmit();
});

render(client.state);
client.subscribe(render);
