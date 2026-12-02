// The page: reads the picks and shows the total. The numbers and the adding up
// live in menu.js. Nothing here talks to a server or stores what is picked.
import * as M from './menu.js';

const $ = (id) => document.getElementById(id);
const form = $('order');
const checked = (name) => form.querySelector(`input[name="${name}"]:checked`)?.value ?? '';
const ticked = (name) => [...form.querySelectorAll(`input[name="${name}"]:checked`)].map((input) => input.value);
const whole = (n) => Math.round(n).toLocaleString('en-US');

const ENTREE_HINT = {
  bowl: 'No tortilla, so nothing extra to count.',
  burrito: 'The tortilla is counted: 320 kcal.',
  tacos: 'Three tacos, the way Chipotle sells them. Pick the tortillas below.',
  salad: 'The romaine it comes on is counted once: 5 kcal.',
};
const PROTEIN_HINT = {
  meat: 'Double is twice the scoop and exactly twice the numbers.',
  veggie: 'Chipotle\'s veggie option comes with guacamole. Tick it under toppings if you got it.',
};

const orderFromForm = () => ({
  entree: checked('entree'),
  protein: checked('protein'),
  double: checked('portion') === 'double',
  tortilla: checked('tortilla'),
  rice: checked('rice'),
  beans: checked('beans'),
  salsas: ticked('salsa'),
  toppings: ticked('topping'),
  extras: ticked('extra'),
});

function title(order) {
  const entree = M.ENTREES[order.entree] ?? M.ENTREES.bowl;
  if (!M.PROTEINS.includes(order.protein)) return `${entree}, veggie`;
  const protein = M.ITEMS[order.protein].name.toLowerCase();
  return `${entree} with ${order.double ? 'double ' : ''}${protein}`;
}

function render() {
  const order = orderFromForm();
  const meat = M.PROTEINS.includes(order.protein);
  $('f-tortilla').hidden = order.entree !== 'tacos';
  for (const input of form.querySelectorAll('input[name="portion"]')) input.disabled = !meat;
  $('entree-hint').textContent = ENTREE_HINT[order.entree] ?? '';
  $('protein-hint').textContent = meat ? PROTEIN_HINT.meat : PROTEIN_HINT.veggie;

  const sum = M.total(order);
  $('r-name').textContent = title(order);
  $('r-kcal').textContent = whole(sum.kcal);
  $('r-protein').textContent = whole(sum.protein);
  $('r-carbs').textContent = whole(sum.carbs);
  $('r-fat').textContent = whole(sum.fat);
  const names = M.parts(order).map(([id, times]) => `${M.ITEMS[id].name.toLowerCase()}${times === 2 ? ' (double)' : ''}`);
  $('r-parts').textContent = names.length ? `Counted: ${names.join(', ')}.` : 'Nothing picked yet.';
}

form.addEventListener('change', render);
form.addEventListener('submit', (event) => event.preventDefault());
render();
