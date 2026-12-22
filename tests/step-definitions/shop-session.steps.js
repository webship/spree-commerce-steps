/**
 * @file Signing in and out of the admin dashboard, who is signed in, and its sections, pages and notices.
 */
const { Before, Given, When, Then } = require('@cucumber/cucumber');
const h = require('./shop-helpers');

// webship-js fills the selector registry in its own Before hook, which is registered first: the preset's names are
// added after it, so the project's own names win.
Before(function () {
  h.mergeSelectorPreset(this);
  this.__shopHandle = null;
});

/**
 * Opens the dashboard's sign-in page from no session, fills its form and presses "Sign in".
 *
 * @param {object} world - The cucumber World.
 * @param {string} email - The email address.
 * @param {string} password - The password.
 */
async function submitSignIn(world, email, password) {
  // A new sign-in starts from no session: the dashboard keeps its session in the browser's storage and cookies.
  await world.replaceContext();
  await h.openUrl(world, `${h.adminUrl(world)}/login`);
  const button = h.signInButton(world);
  await h.shown(world, button, {
    message: 'There is no sign-in form on the sign-in page of the dashboard.',
    found: async () => h.headings(world),
    hint: 'check worldParameters.shop.adminUrl in cucumber.js: it is the address of the dashboard.',
  }, 'page');
  await h.fillLocator(world.page, world.page.getByLabel('Email', { exact: true }), email, 'Email');
  await h.fillLocator(world.page, world.page.getByLabel('Password', { exact: true }), password, 'Password');
  await h.clickLocator(world.page, button, 'Sign in', { world });
}

/** What the sign-in form says under its fields, or "". */
async function formMessage(world) {
  return (await h.visibleTexts(world.page.getByRole('main').or(world.page.locator('body')).first().locator('form p'))).join(' ');
}

/**
 * Signs in to the dashboard as an account of worldParameters.users and proves the session from the account menu of
 * the page.
 *
 * @param {object} world - The cucumber World.
 * @param {string} handle - The handle of the account.
 */
async function signIn(world, handle) {
  const user = h.resolveUser(world, handle);
  await submitSignIn(world, user.username, user.password);
  await h.reached(world, (url) => !/\/login$/.test(url.pathname), {
    message: `The sign-in as "${handle}" did not leave the sign-in page.`,
    found: async () => {
      const said = await formMessage(world);
      return said ? `the sign-in page says "${said}"` : 'no message at all';
    },
    hint: 'check the email address and the password of the account in worldParameters.users, and that the build made it (ACCOUNTS_ONLY=1 .github/scripts/build-ddev-site.sh makes the accounts again).',
  });
  if (!(await h.dashboardSession(world))) {
    throw h.failure(world.page, `The sign-in as "${handle}" opened no session of the dashboard.`, {
      found: await h.headings(world),
      hint: 'sign in by hand once: an account that is not an admin of the store has no dashboard.',
    });
  }
  world.__shopHandle = handle;
}

/**
 * Sign in to the admin dashboard through its sign-in form as an account of worldParameters.users, by its handle, and
 * prove the session from the account menu of the page.
 *
 * Example #1: Given I log in to the dashboard as "administrator"
 * Example #2: When I log in to the dashboard as "administrator"
 * Example #3: And we log in to the dashboard as "administrator"
 * Example #4: Given log in to the dashboard as "administrator"
 * Example #5: When we log in to the dashboard as "administrator"
 */
When(/^(?:I |we )*log in to the dashboard as "([^"]*)"$/, async function (handle) {
  await signIn(this, handle);
});

/**
 * A session of the admin dashboard of an account of worldParameters.users, opened through the sign-in form, as the
 * first step of a scenario (each scenario starts with a browser of its own). The account menu proves it.
 *
 * Example #1: Given I am logged in to the dashboard as "administrator"
 * Example #2: Given we are logged in to the dashboard as "administrator"
 * Example #3: And I am logged in to the dashboard as "administrator"
 * Example #4: Given am logged in to the dashboard as "administrator"
 * Example #5: Given I am logged in to the dashboard as "administrator"
 */
Given(/^(?:I |we )*(?:am|are) logged in to the dashboard as "([^"]*)"$/, async function (handle) {
  await signIn(this, handle);
});

/**
 * Send the dashboard's sign-in form with an account's email address (its handle in worldParameters.users, or an
 * address) and a password the step gives, to see the form refuse it. The next step checks what the form says.
 *
 * Example #1: When I log in to the dashboard as "administrator" with the password "not-the-password"
 * Example #2: When I log in to the dashboard as "nobody@example.com" with the password "x"
 * Example #3: And we log in to the dashboard as "administrator" with the password "wrong"
 * Example #4: When log in to the dashboard as "administrator" with the password "123"
 * Example #5: When I log in to the dashboard as "administrator" with the password ""
 */
When(/^(?:I |we )*log in to the dashboard as "([^"]*)" with the password "([^"]*)"$/, async function (who, password) {
  const email = who.includes('@') ? who : h.resolveUser(this, who).username;
  await submitSignIn(this, email, password);
  await this.smartSettle();
});

/**
 * The dashboard's sign-in form refused the sign-in: the page stays on the form and says the text, whole or in part.
 *
 * Example #1: Then the dashboard login should be refused with "Invalid email or password"
 * Example #2: Then the dashboard login should be refused with "Invalid email"
 * Example #3: And the dashboard login should be refused with "Invalid email or password"
 * Example #4: Then the dashboard login should be refused with "password"
 * Example #5: Then the dashboard login should be refused with "Invalid"
 */
Then(/^the dashboard login should be refused with "([^"]*)"$/, async function (text) {
  const said = this.page.locator('form').getByText(text);
  await h.shown(this, said, {
    message: `The sign-in form did not say "${text}".`,
    found: async () => {
      const message = await formMessage(this);
      if (message) return `the form says "${message}"`;
      return /\/login$/.test(new URL(this.page.url()).pathname) ? 'the form says nothing' : 'the sign-in went through: the page left the form';
    },
    hint: 'give the words the form shows under its fields, letter case included.',
  }, 'step');
  if (!/\/login$/.test(new URL(this.page.url()).pathname)) {
    throw h.failure(this.page, 'The sign-in went through: the page left the sign-in form.', { hint: 'give a wrong password.' });
  }
});

/**
 * Log out of the dashboard through its account menu ("Log out"), and prove the session ended: the page shows the
 * sign-in form.
 *
 * Example #1: When I log out of the dashboard
 * Example #2: And we log out of the dashboard
 * Example #3: Then I log out of the dashboard
 * Example #4: When log out of the dashboard
 * Example #5: Given I log out of the dashboard
 */
When(/^(?:I |we )*log out of the dashboard$/, async function () {
  const menu = h.userMenu(this);
  await h.shown(this, menu, {
    message: 'The page shows no account menu to log out from.',
    found: async () => h.headings(this),
    hint: 'log in first: Given I am logged in to the dashboard as "administrator"',
  }, 'page');
  await h.clickLocator(this.page, menu, 'User menu', { world: this });
  const item = this.page.getByRole('menu', { name: 'User menu' }).getByRole('menuitem', { name: 'Log out', exact: true });
  await h.shown(this, item, {
    message: 'The account menu has no "Log out".',
    found: async () => `the menu items ${h.quoted(await h.visibleTexts(this.page.getByRole('menuitem')))}`,
  });
  await h.clickLocator(this.page, item, 'Log out', { world: this });
  await h.shown(this, h.signInButton(this), {
    message: 'The log out did not end the session: the page shows no sign-in form.',
    found: async () => h.headings(this),
  }, 'page');
  this.__shopHandle = null;
});

/**
 * Who is signed in to the dashboard: an open session (its account menu shows) or none (the page shows the sign-in
 * form). Opens the dashboard first when the page is elsewhere.
 *
 * Example #1: Then I should be logged in to the dashboard
 * Example #2: Then I should not be logged in to the dashboard
 * Example #3: And we should be logged in to the dashboard
 * Example #4: Then should not be logged in to the dashboard
 * Example #5: And I should not be logged in to the dashboard
 */
Then(/^(?:I |we )*should( not)* be logged in to the dashboard$/, async function (negated) {
  if (!this.page.url().startsWith(h.adminUrl(this))) await h.openUrl(this, h.adminUrl(this));
  const session = await h.dashboardSession(this);
  if (negated && session) {
    throw h.failure(this.page, 'The dashboard shows an open session.', { found: 'the account menu', hint: 'log out first: When I log out of the dashboard' });
  }
  if (!negated && !session) {
    throw h.failure(this.page, 'The dashboard shows no open session.', {
      found: session === false ? 'the sign-in form' : await h.headings(this),
      hint: 'log in first: Given I am logged in to the dashboard as "administrator"',
    });
  }
});

/**
 * Open a section of the dashboard from its sidebar, by the link's name ("Products", "Orders", "Customers"), and wait
 * for its page heading.
 *
 * Example #1: When I open the "Products" section of the dashboard
 * Example #2: When I open the "Orders" section of the dashboard
 * Example #3: And we open the "Customers" section of the dashboard
 * Example #4: When open the "Promotions" section of the dashboard
 * Example #5: Given I open the "Products" section of the dashboard
 */
When(/^(?:I |we )*open the "([^"]*)" section of the dashboard$/, async function (name) {
  await h.openSection(this, name);
});

/**
 * The heading of the dashboard page open now, whole (or not).
 *
 * Example #1: Then the dashboard page heading should be "Products"
 * Example #2: Then the dashboard page heading should be "Orders"
 * Example #3: And the dashboard page heading should be "New product"
 * Example #4: Then the dashboard page heading should not be "Orders"
 * Example #5: And the dashboard page heading should be "webship-test-kettle"
 */
Then(/^the dashboard page heading should( not)* be "([^"]*)"$/, async function (negated, text) {
  const heading = h.pageHeading(this).filter({ hasText: h.wholeText(text) });
  const found = async () => `the page heading ${h.quoted(await h.visibleTexts(h.pageHeading(this)))}`;
  if (negated) {
    await h.gone(this, heading, { message: `The dashboard page heading is "${text}".`, found });
  } else {
    await h.shown(this, heading, { message: `The dashboard page heading is not "${text}".`, found }, 'page');
  }
});

/**
 * A notice of the dashboard (a status message of its "Notifications" region, such as "Product created"), whole.
 *
 * Example #1: Then I should see the dashboard notice "Product created"
 * Example #2: Then I should see the dashboard notice "Product saved"
 * Example #3: And I should see the dashboard notice "Product deleted"
 * Example #4: Then we should see the dashboard notice "Product created"
 * Example #5: Then should see the dashboard notice "Product saved"
 */
Then(/^(?:I |we )*should see the dashboard notice "([^"]*)"$/, async function (text) {
  await h.noticeShown(this, text);
});
