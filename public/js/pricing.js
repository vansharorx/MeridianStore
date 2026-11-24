




function getDefaultOptions(product) {
  const chosen = {};
  for (const group in product.options) {
    chosen[group] = product.options[group][0].name;
  }
  return chosen;
}


function findOption(product, choices, group) {
  const list = product.options[group];
  for (const option of list) {
    if (option.name === choices[group]) {
      return option;
    }
  }
  return list[0];
}


function getPrice(product, choices) {
  let total = product.price;
  for (const group in product.options) {
    total = total + findOption(product, choices, group).extra;
  }
  return total;
}
