export const chosenValues = (menu: Element) => [...menu.querySelectorAll<HTMLInputElement>('input:checked')].map(field => field.value);

export function syncChoices(menu: Element) {
  const names = [...menu.querySelectorAll('input:checked')].map(input => input.closest('label')!.textContent!.trim());
  const output = menu.querySelector<HTMLElement>('[data-value]')!;
  output.textContent = names.length > 1 ? names.length + ' выбрано' : names[0] ?? menu.getAttribute('data-empty');
  output.title = names.join(', ');
  menu.querySelector('[data-done]')!.textContent = names.length ? 'Готово · ' + names.length : 'Готово';
}

export function setChoices(menu: Element, values: string[]) {
  const selected = new Set(values);
  menu.querySelectorAll<HTMLInputElement>('input[type=checkbox]').forEach(field => field.checked = selected.has(field.value));
  syncChoices(menu);
}
