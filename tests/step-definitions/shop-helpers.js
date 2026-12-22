/**
 * @file The helpers of the shop steps: no step is defined here.
 *
 * Every wait takes its length from webship-js's waitBudget (worldParameters.timeouts, or the WEBSHIP_WAIT_* variables);
 * every fill and press goes through webship-js's own helpers (fillLocator, typeLocator, clickLocator, chooseOption);
 * every failure goes through failure(), so it says what was looked for, what is there, the page and the next step to
 * try.
 *
 * The two apps name what a person reads. The admin dashboard: its sidebar links, its page headings, its tables (a
 * product's or an order's link in its row), its grid cells ("Price for Default"), its menus ("More actions") and its
 * confirmation dialogs; its notices are status messages in the "Notifications" region. The storefront: its product
 * links, its "Add to cart" button, the cart dialog with its "Checkout" link, the checkout's labelled fields, its
 * radio buttons for the shipping and payment methods, its "Place order" button and the "Order #…" of the order
 * placed. The few hooks of tests/selectors/shop.json (named selectors a project may set to its own) mark what has no
 * name.
 */
const path = require('path');
const fs = require('fs');
const {
  waitBudget, clickLocator, fillLocator, typeLocator, chooseOption, oneVisible, failure, isTimeout, excerpt, gotoUrl,
  resolveUrl, ifShown, resolveUser, setChecked,
} = require('webship-js/tests/step-definitions/webship');

/** The selector preset of this pack: names a project may set to its own selectors in worldParameters.selectors.css. */
const PRESET_FILE = path.join(__dirname, '..', 'selectors', 'shop.json');
const PRESET = JSON.parse(fs.readFileSync(PRESET_FILE, 'utf8'));

/**
 * Adds the preset's names the project has not set itself (the project's own selectors win).
 *
 * @param {object} world - The cucumber World.
 */
function mergeSelectorPreset(world) {
  world.__selectorsCss = world.__selectorsCss || {};
  world.__selectorsXpath = world.__selectorsXpath || {};
  for (const [name, selector] of Object.entries(PRESET.css)) {
    if (!(name in world.__selectorsCss) && !(name in world.__selectorsXpath)) world.__selectorsCss[name] = selector;
  }
}

/**
 * A named selector of the registry, or the preset's.
 *
 * @param {object} world - The cucumber World.
 * @param {string} name - A name of tests/selectors/shop.json.
 * @returns {string}
 */
function sel(world, name) {
  const css = world && world.__selectorsCss && world.__selectorsCss[name];
  return (typeof css === 'string' && css.trim()) ? css : PRESET.css[name];
}

/** The hint of a failure that names none: what to check first. */
const DEFAULT_HINT = 'open the page in a browser the same way: it may need a step before this one.';

/** The settings of this pack (worldParameters.shop). */
function settings(world) {
  return (world.parameters && world.parameters.shop) || {};
}

/** The address of the admin dashboard, without a trailing slash. */
function adminUrl(world) {
  const url = process.env.SHOP_ADMIN_URL || settings(world).adminUrl;
  if (!url) {
    throw failure(world.page, 'The address of the admin dashboard is not set.', {
      hint: 'set worldParameters.shop.adminUrl in cucumber.js, or SHOP_ADMIN_URL.',
    });
  }
  return String(url).replace(/\/+$/, '');
}

/** The country and language of the storefront's addresses ("us/en"). */
function country(world) {
  return String(process.env.SHOP_COUNTRY || settings(world).country || 'us/en').replace(/^\/+|\/+$/g, '');
}

/** Escapes a text for a regular expression. */
function escape(text) {
  return String(text).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** A regular expression that matches a whole text, white space collapsed. */
function wholeText(text) {
  return new RegExp(`^\\s*${escape(String(text).trim()).replace(/\s+/g, '\\s+')}\\s*$`);
}

/** Collapses white space. */
function clean(text) {
  return String(text || '').replace(/\s+/g, ' ').trim();
}

/**
 * Quotes a list of texts for a message: "a", "b", "c", at most eight of them, then how many more. A failure whose
 * Found line holds many quoted names stops a run (webship/webship-js#800), and eight names are what a person reads.
 *
 * @param {string[]} list - The texts.
 * @returns {string}
 */
function quoted(list) {
  if (!list.length) return 'none';
  const shown = list.slice(0, 8).map((t) => `"${excerpt(t, 60)}"`).join(', ');
  return list.length > 8 ? `${shown} and ${list.length - 8} more` : shown;
}

/** The texts of the visible matches of a locator, white space collapsed, each once. */
async function visibleTexts(locator) {
  const texts = await locator.evaluateAll((els) => els
    .filter((e) => e.getClientRects().length > 0 && getComputedStyle(e).visibility !== 'hidden')
    .map((e) => (e.getAttribute('aria-label') || e.innerText || e.textContent || '').replace(/\s+/g, ' ').trim())
    .filter(Boolean));
  return [...new Set(texts)];
}

/** The headings of the page, for a message. */
async function headings(world) {
  return `the headings ${quoted(await visibleTexts(world.page.getByRole('heading')))}`;
}

/**
 * Opens an address and lets the page settle.
 *
 * @param {object} world - The cucumber World.
 * @param {string} url - The address.
 */
async function openUrl(world, url) {
  await gotoUrl(world.page, url);
  await world.smartSettle();
}

/**
 * Waits for a locator to show, or fails with a message of the step's own.
 *
 * @param {object} world - The cucumber World.
 * @param {import('playwright').Locator} locator - What must show.
 * @param {object} miss - { message, found (a function returning the text), hint }.
 * @param {string|number} [kind] - The wait length: 'lookup' (default), 'step', 'page', or a length in ms.
 */
async function shown(world, locator, miss, kind = 'lookup') {
  const timeout = typeof kind === 'number' ? kind : waitBudget(world, kind);
  try {
    await locator.filter({ visible: true }).first().waitFor({ state: 'visible', timeout });
  } catch (e) {
    if (!isTimeout(e)) throw e;
    throw failure(world.page, miss.message, {
      found: miss.found ? await miss.found() : undefined,
      hint: miss.hint || DEFAULT_HINT,
    });
  }
}

/**
 * Waits for a locator to be gone (detached or hidden), or fails with a message of the step's own.
 *
 * @param {object} world - The cucumber World.
 * @param {import('playwright').Locator} locator - What must go.
 * @param {object} miss - { message, found, hint }.
 * @param {string} [kind] - The wait length: 'step' (default).
 */
async function gone(world, locator, miss, kind = 'step') {
  try {
    await locator.first().waitFor({ state: 'hidden', timeout: waitBudget(world, kind) });
  } catch (e) {
    if (!isTimeout(e)) throw e;
    throw failure(world.page, miss.message, {
      found: miss.found ? await miss.found() : undefined,
      hint: miss.hint || DEFAULT_HINT,
    });
  }
}

/**
 * Waits until the page's address passes a test, or fails with a message of the step's own.
 *
 * @param {object} world - The cucumber World.
 * @param {RegExp|function} test - The address wanted.
 * @param {object} miss - { message, found, hint }.
 * @param {string} [kind] - The wait length: 'page' (default).
 */
async function reached(world, test, miss, kind = 'page') {
  try {
    await world.page.waitForURL(test, { timeout: waitBudget(world, kind), waitUntil: 'commit' });
  } catch (e) {
    if (!isTimeout(e)) throw e;
    throw failure(world.page, miss.message, {
      found: miss.found ? await miss.found() : `the page ${world.page.url()}; ${await headings(world)}`,
      hint: miss.hint || DEFAULT_HINT,
    });
  }
  await world.smartSettle();
}

/** A button or link the page shows by its name, whole. */
function control(scope, name) {
  return scope.getByRole('button', { name, exact: true }).or(scope.getByRole('link', { name, exact: true }));
}

/**
 * Presses a button or link of a scope by its name, whole, or fails listing the buttons the scope offers.
 *
 * @param {object} world - The cucumber World.
 * @param {import('playwright').Locator|import('playwright').Page} scope - Where the control is.
 * @param {string} name - Its name.
 * @param {string} [hint] - The hint of a failure.
 */
async function press(world, scope, name, hint) {
  const target = control(scope, name);
  await shown(world, target, {
    message: `There is no button or link "${name}" here.`,
    found: async () => `the buttons ${quoted((await visibleTexts(scope.getByRole('button'))).filter((t) => t.length < 50))}`,
    hint: hint || 'name a button as the page shows it, letter case included.',
  });
  await clickLocator(world.page, target, name, { world, hint });
}

// ---------------------------------------------------------------------------
// The admin dashboard
// ---------------------------------------------------------------------------

/** The account menu at the foot of the dashboard's sidebar, on every page of an open session. */
function userMenu(world) {
  return world.page.getByRole('button', { name: 'User menu', exact: true });
}

/** The sign-in button of the dashboard's sign-in page. */
function signInButton(world) {
  return world.page.getByRole('button', { name: 'Sign in', exact: true });
}

/**
 * Whether the dashboard shows an open session (its account menu) or its sign-in page, once it has drawn either.
 *
 * @param {object} world - The cucumber World.
 * @returns {Promise<boolean|null>} true for a session, false for the sign-in page, null for neither.
 */
async function dashboardSession(world) {
  const menu = userMenu(world).filter({ visible: true });
  const form = signInButton(world).filter({ visible: true });
  try {
    await menu.or(form).first().waitFor({ state: 'visible', timeout: waitBudget(world, 'page') });
  } catch (e) {
    if (!isTimeout(e)) throw e;
    return null;
  }
  return (await menu.count()) > 0;
}

/** The main region of a dashboard page. */
function main(world) {
  return world.page.getByRole('main');
}

/** The heading of the dashboard page open now (its level-one heading in the main region). */
function pageHeading(world) {
  return main(world).getByRole('heading', { level: 1 });
}

/** The notices the dashboard shows now (status messages of its "Notifications" region), their texts. */
async function notices(world) {
  return visibleTexts(world.page.getByRole('region', { name: 'Notifications' }).getByRole('status'));
}

/**
 * Waits for a notice of the dashboard ("Product created"), or fails listing the notices shown.
 *
 * @param {object} world - The cucumber World.
 * @param {string} text - The notice's title, whole.
 * @param {string} [hint] - The hint of a failure.
 */
async function noticeShown(world, text, hint) {
  const region = world.page.getByRole('region', { name: 'Notifications' });
  const notice = region.getByRole('status').filter({ hasText: wholeText(text) })
    .or(region.getByRole('status', { name: text, exact: true }));
  await shown(world, notice, {
    message: `The dashboard showed no notice "${text}".`,
    found: async () => {
      const list = await notices(world);
      return list.length ? `the notices ${quoted(list)}` : `no notice; ${await headings(world)}`;
    },
    hint: hint || 'a notice shows for a few seconds after the action: check it right after the step that saves.',
  }, 'step');
}

/**
 * Opens a section of the dashboard from its sidebar ("Products", "Orders").
 *
 * @param {object} world - The cucumber World.
 * @param {string} name - The sidebar link's name.
 */
async function openSection(world, name) {
  if (!/\/dashboard\/store_/.test(world.page.url())) {
    await openUrl(world, adminUrl(world));
  }
  const session = await dashboardSession(world);
  if (!session) {
    throw failure(world.page, `The dashboard shows no open session to open "${name}" in.`, {
      found: session === false ? 'the sign-in page' : await headings(world),
      hint: 'log in first: Given I am logged in to the dashboard as "administrator"',
    });
  }
  const nav = world.page.getByRole('navigation').or(world.page.locator(sel(world, 'sidebar')));
  const link = world.page.getByRole('link', { name: wholeText(name) }).filter({ visible: true })
    .or(world.page.getByRole('link', { name: new RegExp(`^${escape(name)} \\d+$`) }).filter({ visible: true }));
  await shown(world, link, {
    message: `The sidebar of the dashboard has no link "${name}".`,
    found: async () => `the links ${quoted((await visibleTexts(nav.first().getByRole('link'))).filter((t) => t.length < 40))}`,
    hint: 'name a link as the sidebar shows it, letter case included: "Products", "Orders", "Customers".',
  });
  await clickLocator(world.page, link.first(), name, { world });
  await world.smartSettle();
  await shown(world, pageHeading(world).filter({ hasText: wholeText(name) }), {
    message: `The "${name}" page of the dashboard did not open.`,
    found: async () => headings(world),
  }, 'page');
}

/** The table of the dashboard page open now. */
function table(world) {
  return main(world).getByRole('table').first();
}

/** The names the first column of links of the table shows (products by name, orders by number). */
async function tableLinks(world) {
  return visibleTexts(table(world).getByRole('row').getByRole('link'));
}

/**
 * Searches the list of the dashboard page open now with its search box, and waits for the list to answer: a row
 * that holds the text, or the empty list.
 *
 * @param {object} world - The cucumber World.
 * @param {string} text - What to search for.
 */
async function searchList(world, text) {
  const box = main(world).getByRole('searchbox');
  await shown(world, box, {
    message: 'The dashboard page shows no search box.',
    found: async () => headings(world),
    hint: 'open a list first: When I open the "Products" section of the dashboard',
  }, 'page');
  await fillLocator(world.page, box.first(), text, 'Search');
  await world.smartSettle();
}

/**
 * The link of a row of the table by its text, whole ("webship-test-kettle", "#R1003").
 *
 * @param {object} world - The cucumber World.
 * @param {string} text - The link's text.
 */
function rowLink(world, text) {
  return table(world).getByRole('row').getByRole('link', { name: text, exact: true });
}

/**
 * Waits for the list of the page to show a row's link, or (negated) to show none, after a search.
 *
 * @param {object} world - The cucumber World.
 * @param {string} text - The link's text.
 * @param {boolean} negated - True when the row must not be there.
 * @param {string} what - What the row is, for a message ("product", "order").
 */
async function assertRow(world, text, negated, what) {
  const link = rowLink(world, text);
  const found = async () => `the ${what}s ${quoted(await tableLinks(world))}`;
  if (negated) {
    await gone(world, link, { message: `The list still shows the ${what} "${text}".`, found });
  } else {
    await shown(world, link, { message: `The list shows no ${what} "${text}".`, found }, 'step');
  }
}

/** The text field of a grid cell of the dashboard ("Price for Default"): read-only until a person types into it. */
function gridCell(world, name) {
  return main(world).getByRole('textbox', { name, exact: true });
}

// ---------------------------------------------------------------------------
// The storefront
// ---------------------------------------------------------------------------

/** The address of a page of the storefront, under its country and language ("products" → /us/en/products). */
function storeUrl(world, route = '') {
  const tail = String(route).replace(/^\/+/, '');
  return resolveUrl(world.parameters.launchUrl, `/${country(world)}${tail ? `/${tail}` : ''}`);
}

/** The cart dialog of the storefront, once open. */
function cartDialog(world) {
  return world.page.getByRole('dialog').filter({ has: world.page.getByRole('link', { name: 'Checkout', exact: true }) });
}

/** The button of the storefront's header that opens the cart. */
function cartButton(world) {
  return world.page.getByRole('button', { name: /^open cart/i });
}

module.exports = {
  // webship-js
  waitBudget, clickLocator, fillLocator, typeLocator, chooseOption, oneVisible, failure, isTimeout, excerpt, gotoUrl,
  resolveUrl, ifShown, resolveUser, setChecked,
  // this pack
  PRESET, mergeSelectorPreset, sel, settings, adminUrl, country, escape, wholeText, clean, quoted, visibleTexts,
  headings, openUrl, shown, gone, reached, control, press, userMenu, signInButton, dashboardSession, main, pageHeading,
  notices, noticeShown, openSection, table, tableLinks, searchList, rowLink, assertRow, gridCell, storeUrl, cartDialog,
  cartButton,
};
