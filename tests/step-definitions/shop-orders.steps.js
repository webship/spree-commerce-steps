/**
 * @file Orders in the admin dashboard: the list and its search, and an order's page with its items and customer.
 * "the order I placed" is the order a storefront step of the same scenario placed (its number, such as "R1003").
 */
const { When, Then } = require('@cucumber/cucumber');
const h = require('./shop-helpers');

/**
 * The number of an order the step names: "#R1003", "R1003", or the order this scenario placed.
 *
 * @param {object} world - The cucumber World.
 * @param {string} [named] - The number the step gives.
 * @returns {Promise<string>} The number as the list shows it ("#R1003").
 */
async function orderNumber(world, named) {
  if (named) return `#${named.replace(/^#/, '')}`;
  if (!world.__shopOrder) {
    throw h.failure(world.page, 'No order was placed in this scenario, so there is no "order I placed".', {
      hint: 'place one first in the storefront: When I place the order; or name it: "the order "#R1001""',
    });
  }
  return `#${world.__shopOrder}`;
}

/** Fails unless the page is an order's page of the dashboard. */
async function needOrderPage(world) {
  if (!/\/orders\/or_[^/?#]+/.test(world.page.url())) {
    throw h.failure(world.page, 'There is no order open in the dashboard.', {
      found: await h.headings(world),
      hint: 'open one first: When I open the order I placed in the dashboard',
    });
  }
}

/**
 * The orders page of the dashboard lists an order by its number (the order this scenario placed, or one the step
 * names), or lists none of that number: the step searches the list for it.
 *
 * Example #1: Then the order list should show the order I placed
 * Example #2: Then the order list should show the order "#R1001"
 * Example #3: And the order list should not show the order "#R9999"
 * Example #4: Then the order list should show the order "R1002"
 * Example #5: And the order list should show the order I placed
 */
Then(/^the order list should( not)* show the order (?:I placed|"([^"]*)")$/, async function (negated, named) {
  const number = await orderNumber(this, named);
  if (!/\/orders(\?|$)/.test(this.page.url())) await h.openSection(this, 'Orders');
  await h.searchList(this, number.replace(/^#/, ''));
  await h.assertRow(this, number, Boolean(negated), 'order');
});

/**
 * Open an order of the dashboard (the order this scenario placed, or one the step names by its number): from the
 * orders page, search for it and follow its link.
 *
 * Example #1: When I open the order I placed in the dashboard
 * Example #2: When I open the order "#R1001" in the dashboard
 * Example #3: And we open the order I placed in the dashboard
 * Example #4: When open the order "R1002" in the dashboard
 * Example #5: Given I open the order I placed in the dashboard
 */
When(/^(?:I |we )*open the order (?:I placed|"([^"]*)") in the dashboard$/, async function (named) {
  const number = await orderNumber(this, named);
  await h.openSection(this, 'Orders');
  await h.searchList(this, number.replace(/^#/, ''));
  await h.assertRow(this, number, false, 'order');
  await h.clickLocator(this.page, h.rowLink(this, number), number, { world: this });
  await h.reached(this, /\/orders\/or_[^/?#]+/, { message: `The order ${number} did not open.` });
  await h.shown(this, h.pageHeading(this).filter({ hasText: h.wholeText(number.replace(/^#/, '')) }), {
    message: `The page of the order ${number} did not open.`,
    found: async () => h.headings(this),
  }, 'page');
});

/**
 * The order open in the dashboard lists an item by its product's name (the item's link starts with it; its options
 * follow), or lists none of that name.
 *
 * Example #1: Then the order should show the item "Electric Kettle 1.7L"
 * Example #2: Then the order should not show the item "2-Slice Toaster"
 * Example #3: And the order should show the item "2-Slice Toaster"
 * Example #4: Then the order should show the item "Drip Coffee Maker 1.5L"
 * Example #5: And the order should not show the item "Electric Kettle 1.7L"
 */
Then(/^the order should( not)* show the item "([^"]*)"$/, async function (negated, name) {
  await needOrderPage(this);
  const item = h.main(this).getByRole('link', { name: new RegExp(`^${h.escape(name)}(\\s|$)`) });
  const found = async () => `the links ${h.quoted((await h.visibleTexts(h.main(this).getByRole('link'))).filter((t) => t.length < 80))}`;
  if (negated) {
    await h.gone(this, item, { message: `The order shows the item "${name}".`, found });
  } else {
    await h.shown(this, item, { message: `The order shows no item "${name}".`, found }, 'page');
  }
});

/**
 * The order open in the dashboard names its customer by email address, whole (or does not).
 *
 * Example #1: Then the order should show the customer "webship-test-guest@example.com"
 * Example #2: Then the order should not show the customer "spree@example.com"
 * Example #3: And the order should show the customer "spree@example.com"
 * Example #4: Then the order should show the customer "webship-test-guest@example.com"
 * Example #5: And the order should not show the customer "nobody@example.com"
 */
Then(/^the order should( not)* show the customer "([^"]*)"$/, async function (negated, email) {
  await needOrderPage(this);
  const customer = h.main(this).getByRole('link', { name: email, exact: true });
  const found = async () => `the addresses ${h.quoted((await h.visibleTexts(h.main(this).getByRole('link'))).filter((t) => t.includes('@')))}`;
  if (negated) {
    await h.gone(this, customer, { message: `The order names the customer "${email}".`, found });
  } else {
    await h.shown(this, customer, { message: `The order does not name the customer "${email}".`, found }, 'page');
  }
});
