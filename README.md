<p align="center"><img src="https://raw.githubusercontent.com/webship/spree-commerce-steps/2.0.x/assets/logo.svg" alt="Spree Commerce logo" width="120"></p>

# spree-commerce-steps

[![Test](https://github.com/webship/spree-commerce-steps/actions/workflows/test.yml/badge.svg)](https://github.com/webship/spree-commerce-steps/actions/workflows/test.yml)

<!-- links:start -->
**Links:** [npm](https://www.npmjs.com/package/@webship-js/spree-commerce-steps) · [GitHub](https://github.com/webship/spree-commerce-steps) · [Issues](https://github.com/webship/spree-commerce-steps/issues) · [Changelog](https://github.com/webship/spree-commerce-steps/blob/2.0.x/CHANGELOG.md) · [Webship-js](https://webship.co/docs/webship-js/2.0.x)
<!-- links:end -->

Cucumber step definitions for testing Spree Commerce (6.1), the open-source shop, with
[webship-js](https://webship.co/docs/webship-js/2.0.x), a BDD browser automation harness built on Playwright and
Cucumber-js. The pack covers what a person does in the shop's two apps:

- **the admin dashboard**: signing in and its refusal, signing out, the sections of its sidebar, its page headings and
  notices;
- **products**: the list and its search, a new product with its price, editing it, its status, deleting it;
- **the storefront, as a guest**: the catalogue, a product's page, the cart, the checkout (contact, address, shipping
  and payment methods) and the page of the order placed;
- **orders**: the order a guest placed, found in the dashboard's list, opened, with its item and its customer.

Each step waits for what a person waits for (a page, the cart opening, the shipping methods once the address is in,
the notice after a save). No step waits on the clock. No step phrase names the system: a scenario reads
`When I add the product to the cart` and `Then the order list should show the order I placed`.

Spree Commerce is under the BSD-3-Clause licence, and its storefront under MIT. Only the open-source shop is used:
no payment provider, no vendor account, update checks and usage data off. The guest pays with the shop's offline
payment method "Check".

CI builds the shop with [DDEV](https://ddev.com) on the runner, runs the whole suite against it twice on every push
and pull request (Node.js 24 and 26), checks after each run that the shop holds what it held before, then runs the
assertions that must fail. See [The test shop](#the-test-shop) and [`.github/workflows/test.yml`](.github/workflows/test.yml).

## Logging in first

| Step | What it does |
| --- | --- |
| `Given I am logged in to the dashboard as "administrator"` | Signs in to the admin dashboard as an account of the users registry, by its handle, through the sign-in form; the account menu proves it |
| `When I log in to the dashboard as "administrator"` | The same, later in a scenario |
| `When I log in to the dashboard as "administrator" with the password "…"` | Sends the sign-in form and asserts nothing: for scenarios about the sign-in itself |
| `Then the dashboard login should be refused with "Invalid email or password"` | What the form says under its fields |
| `Then I should be logged in to the dashboard` / `should not be logged in to the dashboard` | The account menu, or the sign-in form |
| `When I log out of the dashboard` | The account menu, then "Log out" |

The storefront needs no sign-in: its steps are a guest's.

```gherkin
Scenario: An admin signs in and out
  Given I am logged in to the dashboard as "administrator"
  When I open the "Orders" section of the dashboard
  Then the dashboard page heading should be "Orders"
  When I log out of the dashboard
  Then I should not be logged in to the dashboard
```

## From nothing to a green run

What the machine needs: Docker, [DDEV](https://ddev.com), git, and Node.js 24 or later with npm. The shop runs in one
DDEV project of four containers (nginx, the back end, PostgreSQL, the storefront), each capped at 1 GB (about 700 MB
in use). The storefront is built once from its source; that build runs in a container of its own that needs about
5 GB for a few minutes (`BUILD_MEMORY_LIMIT`).

**1. The shop.** The pack's own build script (the one CI runs) makes it; the admin's password is `dD.123123ddd`:

```bash
git clone https://github.com/webship/spree-commerce-steps.git
SITE_DIR="$PWD/shop-site" spree-commerce-steps/.github/scripts/build-ddev-site.sh
```

The storefront answers at `https://spreecommercesteps.ddev.site` and the dashboard at
`https://spreecommercesteps-admin.ddev.site/dashboard`.

In the [Webship Workspace](https://github.com/webship/workspace) (container-based, DDEV by default), its plugin for
this shop builds the same shop in a sites folder and wires this pack into its tests:

```bash
bash core/scripts/plugins.sh --require @webship.co/workspace-spree-commerce --with-needs
bash core/scripts/plugins.sh --activate spree-commerce --with-needs
bash core/scripts/plugins.sh --install spree-commerce
bash dev/cmd-spree-commerce-project.sh shopsite --install --add-users
bash dev/cmd-tools-testing.sh shopsite --run
```

**2. A test project.**

```bash
mkdir shop-tests && cd shop-tests
npm init -y
npm install --save-dev webship-js @webship-js/spree-commerce-steps
npx init-webship-js
```

**3. `cucumber.js`.** Add the pack's step definitions after webship-js's own, and give the world its parameters:

```javascript
requireModule: ['tsx/cjs'],
require: [
  'node_modules/webship-js/tests/step-definitions/**/*.js',
  'node_modules/@webship-js/spree-commerce-steps/tests/step-definitions/**/*.js',
],
tags: process.env.CUCUMBER_TAGS || 'not @wip and not @must-fail',
worldParameters: {
  // The storefront.
  launchUrl: process.env.LAUNCH_URL || 'https://spreecommercesteps.ddev.site',
  // The browser logs "Failed to load resource ... status of N" for a wrong password (401, 422) and the dashboard
  // asking again for a product it has just deleted (404).
  javascript: { mode: 'warn', levels: ['error'], ignore: 'status of (401|403|404|422)' },
  // By handle; the username is the email address the sign-in form asks for (WEBSHIP_USER_<HANDLE>_USERNAME and
  // _PASSWORD replace them).
  users: {
    administrator: { username: 'administrator@example.com', password: 'dD.123123ddd' },
  },
  // The waits of the pack's steps, in milliseconds. WEBSHIP_WAIT_LOOKUP, WEBSHIP_WAIT_STEP and WEBSHIP_WAIT_PAGE win.
  timeouts: { lookup: 5000, step: 15000, page: 30000 },
  // The admin dashboard's address (SHOP_ADMIN_URL wins), and the storefront's country and language (SHOP_COUNTRY).
  shop: { adminUrl: 'https://spreecommercesteps-admin.ddev.site/dashboard', country: 'us/en' },
  // … webship-js's own parameters (minWaitTime, screenshot …)
},
```

This repository's own [`cucumber.js`](cucumber.js) is a whole example.

**4. A feature.** Copy one of the pack's features (they ship in
`node_modules/@webship-js/spree-commerce-steps/tests/features/`), or write one:

```gherkin
Feature: The catalogue
  Scenario: A guest finds a kettle
    When I open the storefront page "products"
    Then the catalogue should show the product "Electric Kettle 1.7L"
```

**5. Run.**

```bash
npx cucumber-js
npx cucumber-js tests/features/checkout.feature     # one feature
CUCUMBER_TAGS=@checkout npx cucumber-js             # one tag
```

## Install

```bash
npm install --save-dev webship-js @webship-js/spree-commerce-steps
```

Then add its steps to `cucumber.js`, after those of webship-js, as above. The pack shares no phrase with webship-js
and loads beside the visual comparison pack (`@webship-js/diffy-steps`). A project that tests two systems loads each
pack in a profile of its own.

## Steps

Each step's JSDoc in [`tests/step-definitions/`](tests/step-definitions) gives five ways to write it and what it says
when it fails.

### The dashboard

| Step | What it does |
| --- | --- |
| `When I open the "Products" section of the dashboard` | A link of the sidebar, then the page's heading |
| `Then the dashboard page heading should (not) be "Orders"` | The page's level-one heading |
| `Then I should see the dashboard notice "Product saved"` | A notice of the "Notifications" region |

### Products

| Step | What it does |
| --- | --- |
| `When I start a new product` | "Add product" on the products page, then the "New product" form |
| `When I fill in "Name" with "webship-test-kettle"` | webship-js's own fill step |
| `When I set the price of the "Default" variant to "12.50"` | Types into the cell of the "Prices" grid, as a person does |
| `Then the price of the "Default" variant should (not) be "12.50"` | The cell's amount |
| `When I create the product` / `When I save the product` | "Create product" (the product's page and "Product created") / "Save product" ("Product saved") |
| `When I set the product status to "Active"` / `Then the product status should (not) be "Draft"` | The "Status" list |
| `When I delete the product` | "More actions", "Delete product", the confirmation, "Product deleted" |
| `When I open the product "…" in the dashboard` | Searches the products and follows the product's link |
| `Then the product list should (not) show "…"` | Searches the products for the name |

### The storefront

| Step | What it does |
| --- | --- |
| `When I open the storefront` / `… the storefront page "products"` | A page under the country and language (`/us/en/products`) |
| `Then the catalogue should (not) show the product "…"` | A product card's link |
| `When I open the product "…" in the storefront` | The card's link, then the product's heading |
| `When I add the product to the cart` | "Add to Cart", then the cart opens with its "Checkout" link |
| `Then the cart should (not) show "…"` | An item of the cart |
| `When I go to the checkout` | The cart's "Checkout", then the delivery form |
| `When I fill in the checkout with:` | A table of labels and values; the country first, the lists by their options; then the shipping methods for the address |
| `When I choose the shipping method "Standard"` / `… the payment method "Check"` | A radio button of the group |
| `When I place the order` | Agrees to the policies, "Place Order", and remembers the order's number |
| `Then the order should be placed (with "…")` | The page of the order placed, and an item of it |

### Orders

| Step | What it does |
| --- | --- |
| `Then the order list should (not) show the order I placed` / `… the order "#R1001"` | Searches the orders for the number |
| `When I open the order I placed in the dashboard` / `… the order "#R1001" …` | The order's page |
| `Then the order should (not) show the item "…"` / `… the customer "…"` | An item's link, the customer's address |

## Rules of a suite

- **Accounts are configuration.** The build makes them; a scenario never creates or deletes one.
- **What a scenario makes, it removes.** Name products `webship-test-…` and delete them in the scenario.
- **A shop keeps every order.** Orders a guest places in a scenario stay; give them an address
  `webship-test-…@example.com`, which the build's counts (`COUNTS_ONLY=1`) leave out.
- **The sample catalogue is read, never changed.**

## What the shop does that a suite meets

- The cells of the dashboard's "Prices" grid are read-only until typed into: typing on a cell starts its edit, Tab
  ends it.
- A new product is a "Draft": the storefront shows it only once it is "Active" and published to the store's channel.
- The storefront's catalogue is cached: a product changed in the dashboard shows on the storefront after its cache
  ends (ten minutes) unless the shop's webhooks expire it (not set up in the test shop).
- The checkout saves the address when the form is left; its shipping methods show only then.
- The dashboard asks again for a product it has just deleted (the browser logs a 404); it is not a failure.

## Users and roles

| User | Email | Role |
| --- | --- | --- |
| `administrator` | `administrator@example.com` | Admin of the store: the whole dashboard |

## The test shop

The build script [`.github/scripts/build-ddev-site.sh`](.github/scripts/build-ddev-site.sh) makes the shop in a DDEV
project of type `php` (nginx, no database container of DDEV's), with three services
([`site/ddev/docker-compose.shop.yaml`](site/ddev/docker-compose.shop.yaml)), each container capped at 1 GB:

1. `postgres` (`postgres:18-alpine`), the database;
2. `spree`: the back end from its official image (`ghcr.io/spree/spree:6.1.1`): the APIs and the admin dashboard
   (`/dashboard`); its secret keys are made once into `.ddev/.env.shop`, a file only its owner reads; update checks,
   usage data and the agents' feedback off; background jobs not run (nothing the suite reads waits on one);
3. `storefront`: the open-source storefront (Next.js), from its source at a pinned commit, built once in a container
   of its own (`BUILD_MEMORY_LIMIT`, 5 GB) and served by Node.js.

nginx ([`site/ddev/nginx-site.conf`](site/ddev/nginx-site.conf)) sends `<project>.ddev.site` to the storefront and
`<project>-admin.ddev.site` to the back end. The build seeds the store and loads the back end's sample data (products,
categories, customers, two orders), makes the admin account, offers the payment method "Check" on the storefront too,
and makes the storefront's publishable API key.

Settings: `PROJECT_NAME`, `SITE_DIR`, `APP_VERSION`, `STOREFRONT_COMMIT`, `DB_IMAGE`, `NODE_IMAGE`, `ACCOUNT_PASSWORD`,
`MEMORY_LIMIT`, `BUILD_MEMORY_LIMIT`, `START_LOCK`; `ACCOUNTS_ONLY=1` makes the accounts again, `COUNTS_ONLY=1` prints
what the shop holds.

The steps come from the shop as it is, explored in a browser, and from the flows of its own end-to-end tests (read,
not copied).

## Not covered

- Customer accounts on the storefront (sign-up, sign-in, order history, wishlist), search, filters and collections;
  card payments and every payment provider; promotions, gift cards and store credit; variants and options, media,
  inventory, categories and custom fields in the dashboard; fulfilment, refunds, returns; customers, companies,
  sellers and the marketplace; markets, channels, taxes and settings; the seller panel, the APIs and the MCP server;
  other languages than English.

## Licence

MIT, see [LICENSE](LICENSE).

---

Logo: Spree Commerce, the favicon of its admin dashboard (BSD-3-Clause), unmodified.
