import { h, trapFocus } from './dom';

export interface ModalAction {
  label: string;
  primary?: boolean;
  testId?: string;
  onClick: () => void;
}

/** Ventana modal accesible (foco atrapado, Escape para cerrar). */
export function showModal(
  container: HTMLElement,
  opts: {
    title: string;
    body: Array<Node | string>;
    actions: ModalAction[];
    icon?: string;
    className?: string;
    onEscape?: () => void;
  },
): () => void {
  const previous = document.activeElement;
  const dialog = h('div', {
    class: `modal ${opts.className ?? ''}`,
    role: 'dialog',
    'aria-modal': 'true',
    'aria-labelledby': 'modal-title',
  });
  if (opts.icon) dialog.append(h('div', { class: 'modal__icon', 'aria-hidden': 'true' }, opts.icon));
  dialog.append(h('h2', { id: 'modal-title', class: 'modal__title', text: opts.title }));
  const body = h('div', { class: 'modal__body' });
  for (const b of opts.body) body.append(typeof b === 'string' ? h('p', { text: b }) : b);
  dialog.append(body);
  const actions = h('div', { class: 'modal__actions' });
  const overlay = h('div', { class: 'overlay' }, dialog);
  const release = trapFocus(dialog);
  const close = (): void => {
    release();
    overlay.remove();
    if (previous instanceof HTMLElement) previous.focus({ preventScroll: true });
  };
  for (const a of opts.actions) {
    actions.append(
      h(
        'button',
        {
          class: `btn ${a.primary ? 'btn--primary' : 'btn--secondary'}`,
          type: 'button',
          'data-testid': a.testId,
          onclick: () => {
            close();
            a.onClick();
          },
        },
        a.label,
      ),
    );
  }
  dialog.append(actions);
  overlay.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      e.stopPropagation();
      e.preventDefault();
      close();
      opts.onEscape?.();
    }
  });
  container.appendChild(overlay);
  setTimeout(
    () => ((actions.querySelector('.btn--primary') as HTMLElement | null) ?? actions.querySelector('button'))?.focus(),
    30,
  );
  return close;
}
