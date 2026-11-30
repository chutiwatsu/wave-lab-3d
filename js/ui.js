/**
 * Reusable DOM control & telemetry helpers for WaveLab 3D
 */

export function createGroup(title) {
  const div = document.createElement('div');
  div.className = 'ctrl-group';
  const h4 = document.createElement('h4');
  h4.textContent = title;
  div.appendChild(h4);
  return div;
}

export function addSlider(parent, { label, min, max, step, value, unit = '', onChange }) {
  const row = document.createElement('div');
  row.className = 'ctrl-row';

  const top = document.createElement('div');
  top.className = 'ctrl-label-line';
  const lbl = document.createElement('span');
  lbl.textContent = label;
  const valSpan = document.createElement('span');
  valSpan.className = 'val';
  const formatVal = (v) => `${Number(v).toFixed(step < 0.1 ? 2 : step < 1 ? 1 : 0)}${unit ? ' ' + unit : ''}`;
  valSpan.textContent = formatVal(value);

  top.append(lbl, valSpan);

  const input = document.createElement('input');
  input.type = 'range';
  input.min = min;
  input.max = max;
  input.step = step;
  input.value = value;

  input.addEventListener('input', () => {
    const num = parseFloat(input.value);
    valSpan.textContent = formatVal(num);
    onChange(num);
  });

  row.append(top, input);
  parent.appendChild(row);

  return {
    setValue(v) {
      input.value = v;
      valSpan.textContent = formatVal(v);
    }
  };
}

export function addSegmented(parent, { options, value, columns = 2, onChange }) {
  const grid = document.createElement('div');
  grid.className = columns === 3 ? 'btn-grid three' : 'btn-grid';
  const buttons = [];

  options.forEach((opt) => {
    const btn = document.createElement('button');
    btn.className = `seg-btn${opt.value === value ? ' active' : ''}`;
    btn.textContent = opt.label;
    btn.addEventListener('click', () => {
      buttons.forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      onChange(opt.value);
    });
    buttons.push(btn);
    grid.appendChild(btn);
  });

  parent.appendChild(grid);
  return {
    setValue(val) {
      buttons.forEach((b, idx) => {
        b.classList.toggle('active', options[idx].value === val);
      });
    }
  };
}

export function addToggle(parent, { label, checked, onChange }) {
  const row = document.createElement('label');
  row.className = 'toggle-row';
  const span = document.createElement('span');
  span.textContent = label;
  const input = document.createElement('input');
  input.type = 'checkbox';
  input.checked = checked;
  input.addEventListener('change', () => onChange(input.checked));
  row.append(span, input);
  parent.appendChild(row);
  return input;
}

export function renderTelemetry(container, items) {
  container.innerHTML = '';
  for (const item of items) {
    const div = document.createElement('div');
    div.className = 't-item';
    div.innerHTML = `<div class="t-label">${item.label}</div><div class="t-val">${item.value}</div>`;
    container.appendChild(div);
  }
}
