// pricing.js - working with a product's options (Case, Strap) and its price.
// This price is only for DISPLAY. The server calculates the real price again when the order is placed.

// The first option of every group is the default choice
// Example result: { Case: 'Steel', Strap: 'Leather' }
function getDefaultOptions(product) {
  const chosen = {};
  for (const group in product.options) {
    chosen[group] = product.options[group][0].name;
  }
  return chosen;
}

// Find the option object the person picked in a group
function findOption(product, choices, group) {
  const list = product.options[group];
  for (const option of list) {
    if (option.name === choices[group]) {
      return option;
    }
  }
  return list[0];
}

// Price = base price + the extra of each chosen option
function getPrice(product, choices) {
  let total = product.price;
  for (const group in product.options) {
    total = total + findOption(product, choices, group).extra;
  }
  return total;
}
