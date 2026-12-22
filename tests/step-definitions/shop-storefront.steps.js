/**
 * @file The storefront as a guest: the catalogue, a product's page, the cart, the checkout and the order placed.
 */
const { When, Then } = require('@cucumber/cucumber');
const h = require('./shop-helpers');

/** The main region of the storefront page open now (a page drawn anew can hold a second, hidden one for a moment). */
function main(world) {
  return world.page.getByRole('main').filter({ visible: true });
}

/** The heading of the storefront page open now (its level-one heading). */
function heading(world) {
  return main(world).getByRole('heading', { level: 1 });
}

/** The product links of the catalogue page open now (each card's name), for a message. */
async function productNames(world) {
  return h.visibleTexts(main(world).getByRole('article').getByRole('heading').getByRole('link'));
}

/** Fails unless the page is the checkout. */
async function needCheckout(world, what) {
  if (!/\/checkout\//.test(world.page.url())) {
    throw h.failure(world.page, `The page is not the checkout, so there is nothing to ${what}.`, {
      found: await h.headings(world),
      hint: 'go to it first: When I go to the checkout',
    });
  }
}

/**
 * Open a page of the storefront as a visitor, by its path under the country and language of worldParameters.shop
 * ("products" opens /us/en/products; "" the home page).
 *
 * Example #1: When I open the storefront
 * Example #2: Given I open the storefront page "products"
 * Example #3: When we open the storefront page "c/kitchen"
 * Example #4: And open the storefront
 * Example #5: When I open the storefront page "collections"
 */
When(/^(?:I |we )*open the storefront(?: page "([^"]*)")?$/, async function (route) {
  await h.openUrl(this, h.storeUrl(this, route || ''));
  await h.shown(this, main(this), {
    message: 'The storefront page shows no content.',
    found: async () => h.headings(this),
    hint: 'check launchUrl in cucumber.js: it is the address of the storefront.',
  }, 'page');
});

/**
 * The catalogue page open now lists a product by its name, whole (or lists none of that name).
 *
 * Example #1: Then the catalogue should show the product "Electric Kettle 1.7L"
 * Example #2: Then the catalogue should not show the product "webship-test-kettle"
 * Example #3: And the catalogue should show the product "2-Slice Toaster"
 * Example #4: Then the catalogue should show the product "Drip Coffee Maker 1.5L"
 * Example #5: And the catalogue should not show the product "No such thing"
 */
Then(/^the catalogue should( not)* show the product "([^"]*)"$/, async function (negated, name) {
  const link = main(this).getByRole('article').getByRole('link', { name, exact: true });
  const found = async () => `the products ${h.quoted(await productNames(this))}`;
  if (negated) {
    await h.gone(this, link, { message: `The catalogue shows the product "${name}".`, found });
  } else {
    await h.shown(this, link, {
      message: `The catalogue shows no product "${name}".`,
      found,
      hint: 'open the catalogue page that lists it first: When I open the storefront page "products"',
    }, 'page');
  }
});

/**
 * Open a product's page from the catalogue page open now, by its name, whole, and wait for its heading.
 *
 * Example #1: When I open the product "Electric Kettle 1.7L" in the storefront
 * Example #2: And I open the product "2-Slice Toaster" in the storefront
 * Example #3: When we open the product "Drip Coffee Maker 1.5L" in the storefront
 * Example #4: And open the product "Electric Kettle 1.7L" in the storefront
 * Example #5: Given I open the product "4-Slice Toaster" in the storefront
 */
When(/^(?:I |we )*open the product "([^"]*)" in the storefront$/, async function (name) {
  const link = main(this).getByRole('article').getByRole('link', { name, exact: true });
  await h.shown(this, link, {
    message: `The catalogue page lists no product "${name}".`,
    found: async () => `the products ${h.quoted(await productNames(this))}`,
    hint: 'open the catalogue page that lists it first: When I open the storefront page "products"',
  }, 'page');
  await h.clickLocator(this.page, link, name, { world: this });
  await h.reached(this, /\/products\/[^/?#]+/, { message: `The page of the product "${name}" did not open.` });
  await h.shown(this, heading(this).filter({ hasText: h.wholeText(name) }), {
    message: `The page of the product "${name}" did not open.`,
    found: async () => h.headings(this),
  }, 'page');
});

/**
 * Add the product open now to the cart ("Add to Cart"), and wait for the cart to open with it: the cart dialog and
 * its "Checkout" link.
 *
 * Example #1: When I add the product to the cart
 * Example #2: And we add the product to the cart
 * Example #3: Then I add the product to the cart
 * Example #4: When add the product to the cart
 * Example #5: And I add the product to the cart
 */
When(/^(?:I |we )*add the product to the cart$/, async function () {
  const button = main(this).getByRole('button', { name: /^add to cart$/i });
  await h.shown(this, button, {
    message: 'The page has no "Add to Cart" button.',
    found: async () => h.headings(this),
    hint: 'open a product first: When I open the product "…" in the storefront',
  }, 'page');
  await h.clickLocator(this.page, button, 'Add to Cart', { world: this });
  await h.shown(this, h.cartDialog(this), {
    message: 'The cart did not open after "Add to Cart".',
    found: async () => `${await h.headings(this)}; the page says ${h.quoted(await h.visibleTexts(this.page.getByRole('alert')))}`,
    hint: 'a product out of stock cannot be added: choose another one.',
  }, 'step');
});

/**
 * The cart dialog lists a product by its name, whole (or lists none of that name). The cart opens first when it is
 * closed.
 *
 * Example #1: Then the cart should show "Electric Kettle 1.7L"
 * Example #2: Then the cart should not show "2-Slice Toaster"
 * Example #3: And the cart should show "2-Slice Toaster"
 * Example #4: Then the cart should show "Drip Coffee Maker 1.5L"
 * Example #5: And the cart should not show "Electric Kettle 1.7L"
 */
Then(/^the cart should( not)* show "([^"]*)"$/, async function (negated, name) {
  if (!(await h.cartDialog(this).filter({ visible: true }).count())) {
    await h.shown(this, h.cartButton(this), { message: 'The page has no cart button.', found: async () => h.headings(this) }, 'page');
    await h.clickLocator(this.page, h.cartButton(this).first(), 'Open cart', { world: this });
  }
  const dialog = this.page.getByRole('dialog', { name: /^Cart/ });
  await h.shown(this, dialog, { message: 'The cart did not open.', found: async () => h.headings(this) }, 'step');
  const item = dialog.getByRole('listitem').getByRole('link', { name, exact: true });
  const found = async () => `the cart holds ${h.quoted(await h.visibleTexts(dialog.getByRole('listitem').getByRole('link')))}`;
  if (negated) {
    await h.gone(this, item, { message: `The cart shows "${name}".`, found });
  } else {
    await h.shown(this, item, { message: `The cart shows no "${name}".`, found, hint: 'add it first: When I add the product to the cart' }, 'step');
  }
});

/**
 * Go to the checkout from the open cart ("Checkout"), and wait for its contact and delivery form.
 *
 * Example #1: When I go to the checkout
 * Example #2: And we go to the checkout
 * Example #3: Then I go to the checkout
 * Example #4: When go to the checkout
 * Example #5: And I go to the checkout
 */
When(/^(?:I |we )*go to the checkout$/, async function () {
  const link = h.cartDialog(this).getByRole('link', { name: 'Checkout', exact: true });
  await h.shown(this, link, {
    message: 'The cart is not open: there is no "Checkout" link to follow.',
    found: async () => h.headings(this),
    hint: 'add a product first: When I add the product to the cart',
  });
  await h.clickLocator(this.page, link, 'Checkout', { world: this });
  await h.reached(this, /\/checkout\//, { message: 'The checkout did not open.' });
  await h.shown(this, main(this).getByRole('heading', { name: 'Delivery', exact: true }), {
    message: 'The checkout shows no delivery form.',
    found: async () => h.headings(this),
  }, 'page');
});


/**
 * Fill the contact and delivery form of the checkout from a table of field labels and values, the way a person does:
 * the lists ("Country", "State / Province") by the option shown, the boxes by typing. The country is chosen first,
 * since the list of states follows it. The checkout saves the address when the form is left, and then shows its
 * shipping methods.
 *
 * Example #1: When I fill in the checkout with:
 * Example #2: And I fill in the checkout with:
 * Example #3: When we fill in the checkout with:
 * Example #4: And fill in the checkout with:
 * Example #5: When I fill in the checkout with:
 */
When(/^(?:I |we )*fill in the checkout with:$/, async function (table) {
  await needCheckout(this, 'fill in');
  const rows = table.raw();
  const lists = new Set(['Country', 'State / Province']);
  const ordered = [...rows].sort((a, b) => (a[0] === 'Country' ? -1 : 0) - (b[0] === 'Country' ? -1 : 0));
  const form = main(this);
  for (const [label, value] of ordered) {
    const field = form.getByLabel(label, { exact: true });
    await h.shown(this, field, {
      message: `The checkout has no field "${label}".`,
      found: async () => `the fields ${h.quoted(await h.visibleTexts(form.getByRole('textbox').or(form.getByRole('combobox'))))}`,
      hint: 'name a field by its label as the checkout shows it: "Email address", "First name", "ZIP / Postal code".',
    }, 'page');
    if (lists.has(label)) {
      const list = await h.oneVisible(field);
      try {
        // A list waits for its options (the states follow the country) and is off while it loads.
        await list.selectOption({ label: value }, { timeout: h.waitBudget(this, 'step') });
      } catch (e) {
        const offered = await list.locator('option').allTextContents().catch(() => []);
        throw h.failure(this.page, `The list "${label}" of the checkout has no option "${value}".`, {
          found: `the options ${h.quoted(offered.map(h.clean).filter(Boolean))}`,
          hint: 'give the option as the list shows it: "United States", "New York".',
        });
      }
    } else {
      await h.fillLocator(this.page, await h.oneVisible(field), value, label);
    }
  }
  // Leaving the form saves the address; the shipping methods follow it.
  await h.clickLocator(this.page, form.getByRole('heading', { name: 'Shipping method', exact: true }), 'Shipping method', { world: this });
  await h.shown(this, form.getByRole('radiogroup', { name: 'Shipping method' }).getByRole('radio'), {
    message: 'The checkout shows no shipping method for this address.',
    found: async () => `the checkout says ${h.quoted(await h.visibleTexts(form.locator('p')))}`,
    hint: 'give a whole address the shop ships to, with its "Country", "State / Province" and "ZIP / Postal code".',
  }, 'page');
});

/**
 * Choose a shipping or a payment method of the checkout by its name ("Standard", "Express", "Check"): the radio
 * button of the "Shipping method" or "Payment" group whose name starts with it.
 *
 * Example #1: When I choose the shipping method "Standard"
 * Example #2: And I choose the shipping method "Express"
 * Example #3: When I choose the payment method "Check"
 * Example #4: And we choose the shipping method "Store Pickup"
 * Example #5: When choose the payment method "Check"
 */
When(/^(?:I |we )*choose the (shipping|payment) method "([^"]*)"$/, async function (kind, name) {
  await needCheckout(this, 'choose from');
  const group = main(this).getByRole('radiogroup', { name: kind === 'shipping' ? 'Shipping method' : 'Payment' });
  const radio = group.getByRole('radio', { name: new RegExp(`^${h.escape(name)}(\\s|$)`) });
  await h.shown(this, radio, {
    message: `The checkout offers no ${kind} method "${name}".`,
    found: async () => `the ${kind} methods ${h.quoted(await h.visibleTexts(group.getByRole('radio')))}`,
    hint: kind === 'shipping' ? 'fill in the address first: When I fill in the checkout with:' : 'the shop offers the payment methods its admin turned on for the storefront.',
  }, 'page');
  const target = await h.oneVisible(radio);
  if (!(await target.isChecked())) {
    await h.clickLocator(this.page, target, name, { world: this });
  }
  await this.smartSettle();
});

/**
 * Agree to the shop's policies ("I agree to the Privacy Policy and Terms of Service") and press "Place Order", then
 * wait for the page of the order placed and remember its number ("R1003") for the steps that look for it in the
 * dashboard.
 *
 * Example #1: When I place the order
 * Example #2: And we place the order
 * Example #3: Then I place the order
 * Example #4: When place the order
 * Example #5: And I place the order
 */
When(/^(?:I |we )*place the order$/, async function () {
  await needCheckout(this, 'place');
  const form = main(this);
  const agree = form.getByRole('checkbox', { name: /^I agree to/ });
  if (await h.ifShown(agree, this, async () => {})) {
    await h.setChecked(await h.oneVisible(agree), true, { timeout: h.waitBudget(this, 'lookup') });
  }
  await h.press(this, form, 'Place Order', 'fill in the checkout and choose its methods first.');
  await h.reached(this, /\/order-placed\//, {
    message: 'The order was not placed: the page stayed on the checkout.',
    found: async () => `the checkout says ${h.quoted(await h.visibleTexts(this.page.getByRole('alert').or(form.locator('[role="alert"], p.text-destructive, p.text-red-600'))))}`,
    hint: 'give the fields the checkout asks for, and a shipping and a payment method.',
  });
  const number = main(this).getByText(/^Order #\s*\S+$/);
  await h.shown(this, number, { message: 'The page of the order placed shows no order number.', found: async () => h.headings(this) }, 'page');
  this.__shopOrder = h.clean(await number.first().textContent()).replace(/^Order #\s*/, '');
});

/**
 * The page of the order just placed: it names the order and thanks the shopper, and lists a product by its name.
 *
 * Example #1: Then the order should be placed
 * Example #2: Then the order should be placed with "Electric Kettle 1.7L"
 * Example #3: And the order should be placed with "2-Slice Toaster"
 * Example #4: Then the order should be placed
 * Example #5: And the order should be placed with "Drip Coffee Maker 1.5L"
 */
Then(/^the order should be placed(?: with "([^"]*)")?$/, async function (product) {
  if (!/\/order-placed\//.test(this.page.url()) || !this.__shopOrder) {
    throw h.failure(this.page, 'No order was placed in this scenario.', {
      found: await h.headings(this),
      hint: 'place one first: When I place the order',
    });
  }
  await h.shown(this, heading(this).filter({ hasText: /^Thanks for your order/ }), {
    message: `The page of the order ${this.__shopOrder} does not thank the shopper.`,
    found: async () => h.headings(this),
  }, 'page');
  if (product) {
    await h.shown(this, main(this).getByRole('listitem').getByRole('link', { name: product, exact: true }), {
      message: `The order ${this.__shopOrder} lists no "${product}".`,
      found: async () => `the items ${h.quoted(await h.visibleTexts(main(this).getByRole('listitem').getByRole('heading')))}`,
    });
  }
});
