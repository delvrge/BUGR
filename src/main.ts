import { AiConnect, answeringState, type ChatMessage, type ConnectionState } from '@tensorpass/aiconnect';

const SYSTEM = `You help a visitor write a bug report. Reply in the visitor's language.
Write the report with exactly these sections: Title, Steps to reproduce (numbered), Expected result, Actual result.
Use only facts the visitor gave. Mark anything missing as "[unknown]" and ask one short question to fill the most important gap.
If the visitor asks about something else, say you only help with bug reports.`;

const client = new AiConnect({ siteKey: import.meta.env.VITE_TENSORPASS_SITE_KEY });
const messages: ChatMessage[] = [{ role: 'system', content: SYSTEM }];

const element = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const statusLine = element('status');
const actions = element('actions');
const log = element('log');
const form = element<HTMLFormElement>('ask');
const input = element<HTMLTextAreaElement>('input');
const send = element<HTMLButtonElement>('send');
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

function showError(error: unknown) {
  statusLine.textContent = error instanceof Error ? error.message : String(error);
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
        answer.textContent = streamed;
      },
    });
    answer.textContent = message.content;
    messages.push(question, message);
    const copy = button('Copy', () => navigator.clipboard.writeText(message.content).catch(showError));
    answer.append(document.createElement('br'), copy);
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

render(client.state);
client.subscribe(render);
