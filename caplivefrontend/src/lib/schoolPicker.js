// School field used both by the studentlife.dk popup and by the configurator's first step,
// so it is plain DOM code. "Min skole er ikke på listen" is always the first option and
// opens a text field; otherwise the school must be chosen from the list.
import { SCHOOL_NOT_LISTED, cleanSchoolName, findSchool, searchSchools } from './schools.js';

const CSS = `
.sl-school{position:relative;margin:0 0 14px;text-align:left}
.sl-school label{display:block;font-weight:600;margin:0 0 6px;text-align:left}
.sl-school input{width:100%;box-sizing:border-box;padding:12px;border:1px solid #bbb;border-radius:6px;font-size:16px;background:#fff;color:#222}
.sl-school-box{position:relative}
.sl-school ul{position:absolute;z-index:20;left:0;right:0;top:100%;margin:2px 0 0;padding:0;list-style:none;background:#fff;color:#222;border:1px solid #bbb;border-radius:6px;max-height:240px;overflow-y:auto;box-shadow:0 6px 16px rgba(0,0,0,.15)}
.sl-school ul[hidden],.sl-school-manual[hidden]{display:none}
.sl-school li{margin:0;padding:10px 12px;cursor:pointer;font-size:15px;line-height:1.3}
.sl-school li:hover,.sl-school li[aria-selected="true"]{background:#e6f0ee}
.sl-school li:first-child{position:sticky;top:0;background:#fff;font-weight:600;border-bottom:1px solid #ddd}
.sl-school li:first-child:hover,.sl-school li:first-child[aria-selected="true"]{background:#e6f0ee}
.sl-school-manual{margin-top:12px}
.sl-error{margin:6px 0 0;color:#b42318;font-size:14px;text-align:left}
.sl-error:empty{display:none}`;

let counter = 0;

export function createSchoolPicker(container, { value = '', onChange = () => {} } = {}) {
  if (!document.getElementById('sl-school-css')) {
    const style = document.createElement('style');
    style.id = 'sl-school-css';
    style.textContent = CSS;
    document.head.appendChild(style);
  }
  const id = `sl-school-${++counter}`;
  const root = document.createElement('div');
  root.className = 'sl-school notranslate';
  // School names and "Min skole er ikke på listen" are Danish names, not text to translate.
  // studentlife.dk declares lang="en-US", so browsers offer to translate it to Danish and turned
  // "listen" (the list) into "lytte" (to listen). translate="no" keeps the picker as written.
  root.setAttribute('translate', 'no');
  root.lang = 'da';
  root.innerHTML = `
    <label for="${id}">Vælg din skole *</label>
    <div class="sl-school-box">
      <input id="${id}" type="text" autocomplete="off" placeholder="Søg efter din skole" role="combobox"
        aria-autocomplete="list" aria-expanded="false" aria-required="true" aria-controls="${id}-list" aria-describedby="${id}-error">
      <ul id="${id}-list" role="listbox" hidden></ul>
    </div>
    <div class="sl-school-manual" hidden>
      <label for="${id}-manual">Skriv navnet på din skole *</label>
      <input id="${id}-manual" type="text" maxlength="120" autocomplete="organization" aria-describedby="${id}-error">
    </div>
    <p id="${id}-error" class="sl-error" role="alert"></p>`;
  container.appendChild(root);

  const [input, manual] = root.querySelectorAll('input');
  const list = root.querySelector('ul');
  const manualBox = root.querySelector('.sl-school-manual');
  const error = root.querySelector('.sl-error');
  let chosen = '';
  let active = -1;

  const isManual = () => chosen === SCHOOL_NOT_LISTED;
  const getSchool = () => (isManual() ? cleanSchoolName(manual.value) : chosen);
  const changed = () => { error.textContent = ''; onChange(getSchool()); };
  const close = () => {
    list.hidden = true;
    active = -1;
    input.setAttribute('aria-expanded', 'false');
    input.removeAttribute('aria-activedescendant');
  };
  const choose = name => {
    chosen = name;
    input.value = name;
    manualBox.hidden = !isManual();
    close();
    changed();
    if (isManual()) manual.focus();
  };
  const open = query => {
    list.replaceChildren(...[SCHOOL_NOT_LISTED, ...searchSchools(query)].map((name, i) => {
      const li = document.createElement('li');
      li.id = `${id}-${i}`;
      li.setAttribute('role', 'option');
      li.textContent = name;
      return li;
    }));
    active = -1;
    list.scrollTop = 0;
    list.hidden = false;
    input.setAttribute('aria-expanded', 'true');
  };
  const highlight = index => {
    const items = list.children;
    items[active]?.removeAttribute('aria-selected');
    active = (index + items.length) % items.length;
    items[active].setAttribute('aria-selected', 'true');
    items[active].scrollIntoView({ block: 'nearest' });
    input.setAttribute('aria-activedescendant', items[active].id);
  };

  // Keep focus in the field while the list is clicked or scrolled.
  list.addEventListener('mousedown', e => e.preventDefault());
  list.addEventListener('click', e => { const li = e.target.closest('li'); if (li) choose(li.textContent); });
  input.addEventListener('focus', () => { input.select(); open(''); });
  input.addEventListener('click', () => { if (list.hidden) open(''); });
  input.addEventListener('input', () => {
    chosen = '';
    manualBox.hidden = true;
    open(input.value);
    changed();
  });
  input.addEventListener('blur', () => {
    close();
    // A full name typed by hand counts as choosing it.
    const match = !chosen && findSchool(input.value);
    if (match) choose(match);
  });
  input.addEventListener('keydown', e => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      if (list.hidden) open('');
      highlight(e.key === 'ArrowDown' ? active + 1 : active < 0 ? -1 : active - 1);
    } else if (e.key === 'Enter' && !list.hidden) {
      e.preventDefault();
      if (active >= 0) choose(list.children[active].textContent);
    } else if (e.key === 'Escape') close();
  });
  manual.addEventListener('input', changed);

  if (value) {
    const listed = findSchool(value);
    chosen = listed || SCHOOL_NOT_LISTED;
    input.value = chosen;
    manualBox.hidden = Boolean(listed);
    if (!listed) manual.value = value;
  }

  return {
    getSchool,
    // Shows what is missing and returns whether a school is chosen.
    validate() {
      if (getSchool()) return true;
      const target = isManual() ? manual : input;
      target.focus();
      close();
      error.textContent = isManual() ? 'Skriv venligst navnet på din skole' : 'Vælg venligst din skole på listen';
      return false;
    },
    destroy() { root.remove(); },
  };
}
