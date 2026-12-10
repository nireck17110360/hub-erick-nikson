'use strict';

const form = document.querySelector('#grati-form');
const field = name => document.getElementById(`grati-${name}`);
const months = ['Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];
const monthStarts = months.map((_, index) => `2026-${String(index + 7).padStart(2, '0')}-01`);
const money = new Intl.NumberFormat('es-PE', { style: 'currency', currency: 'PEN' });
const format = cents => money.format(cents / 100);
const cents = input => Math.round((input.valueAsNumber || 0) * 100);
const formatMonths = new Intl.ListFormat('es-PE');
const rates = { essalud: 900, eps: 675 };

const variableFields = ['Horas extras', 'Comisiones complementarias', 'Bonos remunerativos variables'].map(label => {
  const group = document.createElement('fieldset');
  const legend = document.createElement('legend');
  legend.textContent = label;
  group.append(legend);
  const inputs = months.map(month => {
    const caption = document.createElement('label');
    caption.textContent = month;
    const input = document.createElement('input');
    input.type = 'number';
    input.inputMode = 'decimal';
    input.min = '0';
    input.max = '999999999.99';
    input.step = '0.01';
    input.placeholder = '0.00';
    input.setAttribute('aria-label', `${label}, ${month.toLowerCase()} (S/)`);
    caption.append(input);
    group.append(caption);
    return input;
  });
  field('variables').append(group);
  return inputs;
});

function updateFields() {
  const date = field('start').value;
  const regime = field('regime').value;
  const completeMonths = date ? months.filter((_, index) => date <= monthStarts[index]) : [];
  const applies = regime !== 'micro' && regime !== 'other';
  const canCalculate = applies && (!date || date < monthStarts[5]);
  field('months').hidden = !date || !canCalculate;
  field('months').textContent = completeMonths.length
    ? `${completeMonths.length} de 6 meses · ${formatMonths.format(completeMonths.map(month => month.toLowerCase()))}`
    : '0 de 6 meses completos';
  field('salary').required = canCalculate;
  field('health-field').hidden = !canCalculate;
  field('health').disabled = !canCalculate;
  field('advanced').hidden = !canCalculate;
  for (const key of ['family', 'fixed', 'absences', 'deductions']) field(key).disabled = !canCalculate;
  field('absences').max = date ? String(completeMonths.length * 30) : '180';
  for (const inputs of variableFields) {
    inputs.forEach((input, index) => {
      input.disabled = !canCalculate || Boolean(date && date.slice(0, 7) > monthStarts[index].slice(0, 7));
    });
  }
  return completeMonths.length;
}

function clearResult(message) {
  field('total').textContent = '—';
  field('breakdown').hidden = true;
  field('message').textContent = message;
}

function calculate() {
  const numberOfMonths = updateFields();
  const regime = field('regime').value;
  const rate = rates[field('health').value];
  if (regime === 'other') {
    clearResult('Confirma tu régimen con planillas o consulta las guías oficiales de abajo.');
    return;
  }
  if (regime === 'micro') {
    clearResult('El régimen especial de microempresa REMYPE no contempla gratificación legal. Si tu contrato mantiene otro régimen, selecciónalo para estimar el monto.');
    return;
  }
  if (field('start').value >= monthStarts[5]) {
    clearResult('El ingreso en diciembre requiere una revisión aparte porque la referencia salarial es el 30 de noviembre. Consulta con planillas o el MTPE.');
    return;
  }

  let variableTotal = 0;
  let excludedVariable = false;
  for (const inputs of variableFields) {
    const amounts = inputs.filter(input => !input.disabled).map(cents).filter(Boolean);
    if (amounts.length >= 3) {
      variableTotal += amounts.reduce((sum, amount) => sum + amount, 0);
    } else if (amounts.length) {
      excludedVariable = true;
    }
  }

  const fixedPay = cents(field('salary')) + cents(field('family')) + cents(field('fixed'));
  const eligibleDays = numberOfMonths * 30 - (field('absences').valueAsNumber || 0);
  const divisor = regime === 'small' ? 360 : 180;
  const base = Math.round((fixedPay + variableTotal / 6) * eligibleDays / divisor);
  const bonus = Math.round(base * rate / 10000);
  const gross = base + bonus;
  const deductions = cents(field('deductions'));
  if (deductions > gross) {
    clearResult('Los descuentos ingresados superan el total calculado. Revisa el monto.');
    field('advanced').open = true;
    return;
  }

  field('message').textContent = numberOfMonths === 1 ? '1 mes calendario completo' : `${numberOfMonths} meses calendario completos`;
  field('total').textContent = format(gross - deductions);
  field('base').textContent = format(base);
  field('bonus').textContent = format(bonus);
  field('bonus-label').textContent = `Bonificación extraordinaria (${rate === 900 ? '9' : '6,75'} %)`;
  field('deduction-row').hidden = deductions === 0;
  field('deduction').textContent = `−${format(deductions)}`;
  field('bar-base').style.width = `${gross ? base / gross * 100 : 0}%`;
  field('bar-bonus').style.width = `${gross ? bonus / gross * 100 : 0}%`;
  const notes = [deductions ? 'Total después de los descuentos ingresados.' : 'Total antes de retenciones aplicables.'];
  if (excludedVariable) notes.push('Se excluyeron conceptos variables que registraste en menos de tres meses.');
  field('note').textContent = notes.join(' ');
  field('breakdown').hidden = false;
}

form.addEventListener('input', () => {
  updateFields();
  clearResult('Selecciona «Calcular mi gratificación» para actualizar el resultado.');
});
form.addEventListener('invalid', event => {
  if (field('advanced').contains(event.target)) field('advanced').open = true;
  if (field('variable-panel').contains(event.target)) field('variable-panel').open = true;
}, true);
form.addEventListener('submit', event => {
  event.preventDefault();
  calculate();
  field('result').focus();
});

updateFields();
form.hidden = false;
field('result').hidden = false;
