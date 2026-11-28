import './style.css';

type Spell = {
  id: string;
  name: string;
  damage: number;
  mana: number;
};

const form = document.querySelector<HTMLFormElement>('form')!;
const saveButton = form.querySelector<HTMLButtonElement>('button')!;
const formStatus = document.querySelector<HTMLParagraphElement>('#form-status')!;
const list = document.querySelector<HTMLUListElement>('#spells')!;
const listStatus = document.querySelector<HTMLParagraphElement>('#list-status')!;
let spells: Spell[] = [];

function renderSpells() {
  list.replaceChildren();
  listStatus.textContent = spells.length ? '' : 'No spells saved yet.';
  for (const spell of [...spells].sort((a, b) => a.name.localeCompare(b.name))) {
    const row = document.createElement('li');
    const name = document.createElement('strong');
    name.textContent = spell.name;
    const stats = document.createElement('span');
    stats.textContent = `${spell.damage} damage · ${spell.mana} mana`;
    row.append(name, stats);
    list.append(row);
  }
}

async function loadSpells() {
  try {
    const response = await fetch('/api/spells');
    if (!response.ok) throw new Error();
    spells = await response.json();
    renderSpells();
    saveButton.disabled = false;
  } catch {
    listStatus.textContent = 'Could not load spells. Reload the page to try again.';
  }
}

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (saveButton.disabled) return;
  saveButton.disabled = true;
  formStatus.textContent = 'Saving…';
  const fields = new FormData(form);
  try {
    const response = await fetch('/api/spells', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: String(fields.get('name')).trim(),
        damage: Number(fields.get('damage')),
        mana: Number(fields.get('mana')),
      }),
    });
    if (!response.ok) {
      const { error } = await response.json();
      formStatus.textContent = error || 'Could not save the spell.';
      return;
    }
    spells.push(await response.json());
    renderSpells();
    form.reset();
    formStatus.textContent = 'Spell saved.';
    form.querySelector('input')?.focus();
  } catch {
    formStatus.textContent = 'Could not save the spell. Try again.';
  } finally {
    saveButton.disabled = false;
  }
});

saveButton.disabled = true;
void loadSpells();
