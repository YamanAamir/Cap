// Replacement for wp-content/themes/elementra-child/assets/js/package-popup.js.
// Build with `npm run build:wp` in caplivefrontend; upload the built package-popup.js, not this file.
//
// Popup flow: pick the school (required) -> pick any education type ->
// /pakker/?program=<type>&school=<school>. package-link.js then forwards ?school= to the
// configurator, which fills in the checkout form.
import { PROGRAMS } from '../caplivefrontend/src/lib/schools.js';
import { createSchoolPicker } from '../caplivefrontend/src/lib/schoolPicker.js';

const popup = document.getElementById('program-popup');
const select = document.getElementById('program-select');
const goButton = document.getElementById('go-to-packages');

if (popup && select && goButton) {
  // The site declares lang="en-US"; without this, browser translation changes the Danish popup
  // text (e.g. "Min skole er ikke på listen" became "Min skole kan ikke lytte").
  popup.setAttribute('translate', 'no');
  popup.classList.add('notranslate');
  popup.lang = 'da';
  const close = () => { popup.style.display = 'none'; };
  document.querySelectorAll('.open-program-popup').forEach(btn => btn.addEventListener('click', e => {
    e.preventDefault();
    popup.style.display = 'flex';
  }));
  document.addEventListener('click', e => { if (e.target.classList.contains('popup-close')) close(); });
  popup.addEventListener('click', e => { if (e.target === popup) close(); });

  const heading = popup.querySelector('h4');
  if (heading) heading.textContent = 'Vælg din skole og uddannelse';

  const placeholder = new Option('', '');
  const updateSelect = school => {
    select.disabled = !school;
    placeholder.text = school ? 'Vælg uddannelse' : 'Vælg først din skole';
  };
  select.replaceChildren(placeholder, ...PROGRAMS.map(p => new Option(p.label, p.value)));
  select.value = '';

  const field = document.createElement('div');
  const label = document.createElement('label');
  label.htmlFor = select.id;
  label.textContent = 'Vælg din uddannelse *';
  label.style.cssText = 'display:block;font-weight:600;margin:0 0 6px;text-align:left';
  const error = document.createElement('p');
  error.className = 'sl-error';
  error.setAttribute('role', 'alert');
  select.before(field, label);
  select.after(error);
  const picker = createSchoolPicker(field, { onChange: updateSelect });
  updateSelect('');
  select.addEventListener('change', () => { error.textContent = ''; });

  goButton.addEventListener('click', e => {
    e.preventDefault();
    if (!picker.validate()) return;
    if (!select.value) { error.textContent = 'Vælg venligst din uddannelse'; select.focus(); return; }
    window.location.href = `https://studentlife.dk/pakker/?${new URLSearchParams({ program: select.value, school: picker.getSchool() })}`;
  });
}
