/**
 * @file Products in the admin dashboard: the list and its search, a new product with its price, editing, the status,
 * and deleting it.
 */
const { When, Then } = require('@cucumber/cucumber');
const { eventually } = require('webship-js/tests/step-definitions/webship');
const h = require('./shop-helpers');

/** The "Status" list of a product's page (a combobox that shows the status chosen). */
function statusBox(world) {
  return h.main(world).getByRole('group').filter({ hasText: /^\s*Status/ }).getByRole('combobox');
}

/** Whether the page is a product's page (new or saved). */
function onProductPage(world) {
  return /\/products\/(new|prod_[^/?#]+)/.test(world.page.url());
}

/** Fails unless the page is a product's page. */
async function needProductPage(world, what) {
  if (!onProductPage(world)) {
    throw h.failure(world.page, `There is no product open to ${what}.`, {
      found: await h.headings(world),
      hint: 'open one first: When I open the product "…" in the dashboard, or When I start a new product',
    });
  }
}

/**
 * Start a new product: from the products page of the dashboard, press "Add product" and wait for its form.
 *
 * Example #1: When I start a new product
 * Example #2: And we start a new product
 * Example #3: Given I start a new product
 * Example #4: When start a new product
 * Example #5: Then I start a new product
 */
When(/^(?:I |we )*start a new product$/, async function () {
  if (!/\/products(\?|$)/.test(this.page.url())) await h.openSection(this, 'Products');
  await h.press(this, h.main(this), 'Add product');
  await h.shown(this, h.pageHeading(this).filter({ hasText: h.wholeText('New product') }), {
    message: 'The form of a new product did not open.',
    found: async () => h.headings(this),
  }, 'page');
});

/**
 * Set the price of a variant in the "Prices" grid of a product's page, as a person does: select its cell and type
 * the amount, then leave the cell. "Default" is the variant of a product without options.
 *
 * Example #1: When I set the price of the "Default" variant to "12.50"
 * Example #2: And I set the price of the "Default" variant to "19.99"
 * Example #3: When we set the price of the "Default" variant to "5"
 * Example #4: And set the price of the "Default" variant to "100.00"
 * Example #5: When I set the price of the "Default" variant to "0.99"
 */
When(/^(?:I |we )*set the price of the "([^"]*)" variant to "([^"]*)"$/, async function (variant, amount) {
  await needProductPage(this, 'price');
  const name = `Price for ${variant}`;
  const cell = h.gridCell(this, name);
  await h.shown(this, cell, {
    message: `The "Prices" grid has no cell for the variant "${variant}".`,
    found: async () => `the price cells ${h.quoted(await h.visibleTexts(h.main(this).getByRole('textbox', { name: /^Price for / })))}`,
    hint: 'name the variant as the grid shows it: "Default" for a product without options.',
  }, 'page');
  // The cell is read-only until a person types into it: typing on the cell starts its edit, Tab ends it.
  await h.typeLocator(this.page, cell, amount, { world: this, name, leave: 'Tab', expect: false });
  await this.smartSettle();
});

/**
 * The price a variant shows in the "Prices" grid of the product's page, as an amount (12.5 equals "12.50").
 *
 * Example #1: Then the price of the "Default" variant should be "12.50"
 * Example #2: And the price of the "Default" variant should be "19.99"
 * Example #3: Then the price of the "Default" variant should not be "0.00"
 * Example #4: Then the price of the "Default" variant should be "5"
 * Example #5: And the price of the "Default" variant should not be "12.50"
 */
Then(/^the price of the "([^"]*)" variant should( not)* be "([^"]*)"$/, async function (variant, negated, amount) {
  await needProductPage(this, 'read a price of');
  const cell = h.gridCell(this, `Price for ${variant}`);
  await h.shown(this, cell, {
    message: `The "Prices" grid has no cell for the variant "${variant}".`,
    found: async () => `the price cells ${h.quoted(await h.visibleTexts(h.main(this).getByRole('textbox', { name: /^Price for / })))}`,
  }, 'page');
  const wanted = Number(String(amount).replace(/[^0-9.-]/g, ''));
  await eventually(this, async () => cell.first().inputValue(), (value) => {
    const same = value !== '' && Number(String(value).replace(/[^0-9.-]/g, '')) === wanted;
    return negated ? !same : same;
  }, {
    message: `The price of the "${variant}" variant is ${negated ? '' : 'not '}${amount}.`,
    found: (value) => `the cell holds "${value}"`,
    hint: 'save the product first: When I save the product',
  });
});

/**
 * Create the product of the form open now ("Create product"): the page becomes the product's page and the dashboard
 * says "Product created".
 *
 * Example #1: When I create the product
 * Example #2: And we create the product
 * Example #3: Then I create the product
 * Example #4: When create the product
 * Example #5: And I create the product
 */
When(/^(?:I |we )*create the product$/, async function () {
  await h.press(this, h.main(this), 'Create product', 'the button stays off until the product has a name: When I fill in "Name" with "…"');
  await h.reached(this, /\/products\/prod_[^/?#]+/, {
    message: 'The new product was not created: the page stayed on the form.',
    found: async () => `the page says ${h.quoted(await h.visibleTexts(h.main(this).locator('[role="alert"], p.text-destructive, [aria-invalid="true"]')))}`,
    hint: 'give the fields the form asks for: When I fill in "Name" with "…"',
  });
  await h.noticeShown(this, 'Product created');
});

/**
 * Save the changes of the product open now ("Save product"): the dashboard says "Product saved".
 *
 * Example #1: When I save the product
 * Example #2: And we save the product
 * Example #3: Then I save the product
 * Example #4: When save the product
 * Example #5: And I save the product
 */
When(/^(?:I |we )*save the product$/, async function () {
  await needProductPage(this, 'save');
  await h.press(this, h.main(this), 'Save product', 'the button stays off until something changed.');
  await h.noticeShown(this, 'Product saved');
});

/**
 * Choose the status of the product open now in its "Status" list ("Draft", "Active", "Archived"). Saving it is the
 * next step.
 *
 * Example #1: When I set the product status to "Active"
 * Example #2: And I set the product status to "Draft"
 * Example #3: When we set the product status to "Archived"
 * Example #4: And set the product status to "Active"
 * Example #5: When I set the product status to "Draft"
 */
When(/^(?:I |we )*set the product status to "([^"]*)"$/, async function (status) {
  await needProductPage(this, 'set the status of');
  const box = statusBox(this);
  await h.shown(this, box, { message: 'The product page has no "Status" list.', found: async () => h.headings(this) }, 'page');
  await h.chooseOption(this.page, box.first(), status, { world: this, name: 'Status', type: null });
  await this.smartSettle();
});

/**
 * The status the "Status" list of the product open now shows.
 *
 * Example #1: Then the product status should be "Draft"
 * Example #2: Then the product status should be "Active"
 * Example #3: And the product status should not be "Archived"
 * Example #4: Then the product status should not be "Draft"
 * Example #5: And the product status should be "Active"
 */
Then(/^the product status should( not)* be "([^"]*)"$/, async function (negated, status) {
  await needProductPage(this, 'read the status of');
  const box = statusBox(this);
  const wanted = box.filter({ hasText: h.wholeText(status) });
  const found = async () => `the list shows ${h.quoted(await h.visibleTexts(box))}`;
  if (negated) {
    await h.gone(this, wanted, { message: `The product status is "${status}".`, found });
  } else {
    await h.shown(this, wanted, { message: `The product status is not "${status}".`, found }, 'step');
  }
});

/**
 * Delete the product open now, as a person does: "More actions", "Delete product", then confirm in the dialog. The
 * dashboard says "Product deleted" and goes back to the products.
 *
 * Example #1: When I delete the product
 * Example #2: And we delete the product
 * Example #3: Then I delete the product
 * Example #4: When delete the product
 * Example #5: And I delete the product
 */
When(/^(?:I |we )*delete the product$/, async function () {
  await needProductPage(this, 'delete');
  await h.press(this, h.main(this), 'More actions');
  const item = this.page.getByRole('menuitem', { name: 'Delete product', exact: true });
  await h.shown(this, item, {
    message: 'The "More actions" menu has no "Delete product".',
    found: async () => `the menu items ${h.quoted(await h.visibleTexts(this.page.getByRole('menuitem')))}`,
  });
  await h.clickLocator(this.page, item, 'Delete product', { world: this });
  const dialog = this.page.getByRole('dialog').filter({ hasText: 'Delete the product' });
  await h.shown(this, dialog, { message: 'No dialog asked to confirm the deletion.', found: async () => h.headings(this) }, 'step');
  await h.clickLocator(this.page, dialog.getByRole('button', { name: 'Delete product', exact: true }), 'Delete product', { world: this });
  await h.noticeShown(this, 'Product deleted');
  await h.reached(this, /\/products(\?|$)/, { message: 'The dashboard did not go back to the products after the deletion.' });
});

/**
 * Open a product of the dashboard by its name, whole: from the products page, search for it and follow its link.
 *
 * Example #1: When I open the product "webship-test-kettle" in the dashboard
 * Example #2: And I open the product "Electric Kettle 1.7L" in the dashboard
 * Example #3: When we open the product "webship-test-lamp" in the dashboard
 * Example #4: And open the product "webship-test-kettle" in the dashboard
 * Example #5: Given I open the product "Electric Kettle 1.7L" in the dashboard
 */
When(/^(?:I |we )*open the product "([^"]*)" in the dashboard$/, async function (name) {
  await h.openSection(this, 'Products');
  await h.searchList(this, name);
  await h.assertRow(this, name, false, 'product');
  await h.clickLocator(this.page, h.rowLink(this, name), name, { world: this });
  await h.reached(this, /\/products\/prod_[^/?#]+/, { message: `The product "${name}" did not open.` });
  await h.shown(this, h.pageHeading(this).filter({ hasText: h.wholeText(name) }), {
    message: `The page of the product "${name}" did not open.`,
    found: async () => h.headings(this),
  }, 'page');
});

/**
 * The products page of the dashboard lists a product by its name, whole (or lists none of that name): the step
 * searches the list for it.
 *
 * Example #1: Then the product list should show "webship-test-kettle"
 * Example #2: Then the product list should not show "webship-test-kettle"
 * Example #3: And the product list should show "Electric Kettle 1.7L"
 * Example #4: Then the product list should not show "webship-test-lamp"
 * Example #5: And the product list should show "webship-test-lamp"
 */
Then(/^the product list should( not)* show "([^"]*)"$/, async function (negated, name) {
  if (!/\/products(\?|$)/.test(this.page.url())) await h.openSection(this, 'Products');
  await h.searchList(this, name);
  await h.assertRow(this, name, Boolean(negated), 'product');
});
