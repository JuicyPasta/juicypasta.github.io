// Chipotle's published numbers and the adding up. No page code in here, so the
// tests import it as is. The rows are Chipotle's nutrition calculator as read on
// 2026-12-02 (a copy with the source addresses is test/chipotle-source.json).
// kcal, then grams of protein, carbs and fat, for one standard portion.

export const READ = '2026-12-02';

const row = (name, portion, kcal, protein, carbs, fat) => ({ name, portion, kcal, protein, carbs, fat });

export const ITEMS = {
  chicken: row('Chicken', '4 oz', 180, 32, 0, 7),
  steak: row('Steak', '4 oz', 150, 21, 1, 6),
  barbacoa: row('Beef barbacoa', '4 oz', 170, 24, 2, 7),
  carnitas: row('Carnitas', '4 oz', 210, 23, 0, 12),
  sofritas: row('Sofritas', '4 oz', 150, 8, 9, 10),
  whiteRice: row('White rice', '4 oz', 210, 4, 40, 4),
  brownRice: row('Brown rice', '4 oz', 210, 4, 36, 6),
  blackBeans: row('Black beans', '4 oz', 130, 8, 22, 2),
  pintoBeans: row('Pinto beans', '4 oz', 130, 8, 21, 2),
  freshTomatoSalsa: row('Fresh tomato salsa', '4 oz', 25, 0, 4, 0),
  cornSalsa: row('Roasted chili-corn salsa', '4 oz', 80, 3, 16, 2),
  greenSalsa: row('Tomatillo-green chili salsa', '2 fl oz', 15, 0, 4, 0),
  redSalsa: row('Tomatillo-red chili salsa', '2 fl oz', 30, 0, 4, 0),
  fajitaVeggies: row('Fajita veggies', '2 oz', 20, 1, 5, 0),
  sourCream: row('Sour cream', '2 oz', 110, 2, 2, 9),
  cheese: row('Cheese', '1 oz', 110, 6, 1, 8),
  lettuce: row('Romaine lettuce', '1 oz', 5, 0, 1, 0),
  guacamole: row('Guacamole', '4 oz', 230, 2, 8, 22),
  queso: row('Queso blanco', '2 oz', 120, 5, 4, 9),
  burritoTortilla: row('Burrito tortilla', '1', 320, 8, 50, 9),
  cornTortillas: row('Crispy corn tortillas', '3', 200, 3, 29, 9),
  flourTortillas: row('Soft flour tortillas', '3', 250, 7, 40, 8),
  vinaigrette: row('Chipotle-honey vinaigrette', '2 fl oz', 220, 1, 18, 16),
  chips: row('Chips', 'regular, 4 oz', 540, 7, 73, 25),
  chipsGuac: row('Chips and guacamole', 'regular', 770, 9, 81, 47),
};

export const ENTREES = { bowl: 'Burrito bowl', burrito: 'Burrito', tacos: 'Tacos', salad: 'Salad' };
export const PROTEINS = ['chicken', 'steak', 'barbacoa', 'carnitas', 'sofritas'];
export const RICE = ['whiteRice', 'brownRice'];
export const BEANS = ['blackBeans', 'pintoBeans'];
export const TACO_TORTILLAS = ['cornTortillas', 'flourTortillas'];
export const SALSAS = ['freshTomatoSalsa', 'cornSalsa', 'greenSalsa', 'redSalsa'];
export const TOPPINGS = ['fajitaVeggies', 'cheese', 'sourCream', 'lettuce', 'guacamole', 'queso'];
export const EXTRAS = ['vinaigrette', 'chips', 'chipsGuac'];

// The usual bowl: chicken, white rice, black beans, fresh tomato salsa, cheese, lettuce.
export const STANDARD = {
  entree: 'bowl', protein: 'chicken', double: false, tortilla: 'cornTortillas',
  rice: 'whiteRice', beans: 'blackBeans', salsas: ['freshTomatoSalsa'], toppings: ['cheese', 'lettuce'], extras: [],
};

// The rows an order adds up to: [[id, times], ...], each id once.
// A burrito adds its tortilla, tacos the three tortillas picked, and a salad
// comes on lettuce (Chipotle's salad lists it as included, so it is never counted twice).
export function parts(order) {
  const o = { ...STANDARD, ...order };
  const out = new Map();
  const add = (id, times = 1) => { if (ITEMS[id] && !out.has(id)) out.set(id, times); };
  if (o.entree === 'salad') add('lettuce');
  if (o.entree === 'burrito') add('burritoTortilla');
  if (o.entree === 'tacos') add(TACO_TORTILLAS.includes(o.tortilla) ? o.tortilla : 'cornTortillas');
  if (PROTEINS.includes(o.protein)) add(o.protein, o.double ? 2 : 1);
  if (RICE.includes(o.rice)) add(o.rice);
  if (BEANS.includes(o.beans)) add(o.beans);
  for (const id of o.salsas || []) if (SALSAS.includes(id)) add(id);
  for (const id of o.toppings || []) if (TOPPINGS.includes(id)) add(id);
  for (const id of o.extras || []) if (EXTRAS.includes(id)) add(id);
  return [...out];
}

// Calories, protein, carbs and fat for the order: Chipotle's rows added up, nothing rounded or estimated.
export function total(order) {
  const sum = { kcal: 0, protein: 0, carbs: 0, fat: 0 };
  for (const [id, times] of parts(order)) {
    for (const k of Object.keys(sum)) sum[k] += ITEMS[id][k] * times;
  }
  return sum;
}

// The worked examples on the page, by the id used in its data-ex attributes.
export const EXAMPLES = {
  chickenBowl: { label: 'Chicken bowl: chicken, white rice, black beans, fresh tomato salsa, cheese, lettuce', order: STANDARD },
  chickenBowlGuac: { label: 'The same bowl with guacamole', order: { ...STANDARD, toppings: ['cheese', 'lettuce', 'guacamole'] } },
  chickenBurrito: { label: 'Chicken burrito with the same fillings', order: { ...STANDARD, entree: 'burrito' } },
  doubleChickenBowl: { label: 'Double chicken bowl, otherwise the same as the first', order: { ...STANDARD, double: true } },
  chickenTacos: { label: 'Three crispy chicken tacos with fresh tomato salsa, cheese and lettuce', order: { ...STANDARD, entree: 'tacos', tortilla: 'cornTortillas', rice: 'none', beans: 'none' } },
  steakSalad: { label: 'Steak salad with black beans, fajita veggies, fresh tomato salsa and the vinaigrette', order: { ...STANDARD, entree: 'salad', protein: 'steak', rice: 'none', toppings: ['fajitaVeggies'], extras: ['vinaigrette'] } },
};
