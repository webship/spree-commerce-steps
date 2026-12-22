@must-fail
Feature: Assertions that must fail
  Each scenario asserts what the test shop is not, at its last step. tests/check-must-fail.js runs them and checks
  that each one fails with the message of its description, a hint and the page, so that a step that would pass
  anywhere is caught. They only read the shop; nothing they try is saved.

  Scenario: An account that is not in the users registry
    Fails with: There is no account "manager" in worldParameters.users.
    Given I log in to the dashboard as "manager"

  Scenario: A wrong password does not open a session
    Fails with: The dashboard shows no open session.
    When I log in to the dashboard as "administrator" with the password "not-the-password"
    Then I should be logged in to the dashboard

  Scenario: A signed-in admin is not a visitor
    Fails with: The dashboard shows an open session.
    Given I am logged in to the dashboard as "administrator"
    Then I should not be logged in to the dashboard

  Scenario: A wrong password is not refused with another message
    Fails with: The sign-in form did not say "Account disabled".
    When I log in to the dashboard as "administrator" with the password "not-the-password"
    Then the dashboard login should be refused with "Account disabled"

  Scenario: A right password is not refused
    Fails with: The sign-in form did not say "Invalid email or password".
    When I log in to the dashboard as "administrator" with the password "dD.123123ddd"
    Then the dashboard login should be refused with "Invalid email or password"

  Scenario: A visitor has no account menu
    Fails with: The page shows no account menu to log out from.
    When I log in to the dashboard as "administrator" with the password "not-the-password"
    And I log out of the dashboard

  Scenario: The sidebar has no such section
    Fails with: The sidebar of the dashboard has no link "Warehouse robots".
    Given I am logged in to the dashboard as "administrator"
    When I open the "Warehouse robots" section of the dashboard

  Scenario: The page heading is another
    Fails with: The dashboard page heading is not "Customers".
    Given I am logged in to the dashboard as "administrator"
    When I open the "Orders" section of the dashboard
    Then the dashboard page heading should be "Customers"

  Scenario: The page heading is the one named
    Fails with: The dashboard page heading is "Orders".
    Given I am logged in to the dashboard as "administrator"
    When I open the "Orders" section of the dashboard
    Then the dashboard page heading should not be "Orders"

  Scenario: No notice shows on a page just opened
    Fails with: The dashboard showed no notice "Product created".
    Given I am logged in to the dashboard as "administrator"
    When I open the "Products" section of the dashboard
    Then I should see the dashboard notice "Product created"

  Scenario: The product list has no such product
    Fails with: The list shows no product "webship-test-never-made".
    Given I am logged in to the dashboard as "administrator"
    Then the product list should show "webship-test-never-made"

  Scenario: The product list has the product
    Fails with: The list still shows the product "Electric Kettle 1.7L".
    Given I am logged in to the dashboard as "administrator"
    Then the product list should not show "Electric Kettle 1.7L"

  Scenario: There is no product to open
    Fails with: The list shows no product "webship-test-never-made".
    Given I am logged in to the dashboard as "administrator"
    When I open the product "webship-test-never-made" in the dashboard

  Scenario: A price is another
    Fails with: The price of the "Default" variant is not 1.00.
    Given I am logged in to the dashboard as "administrator"
    When I start a new product
    Then the price of the "Default" variant should be "1.00"

  Scenario: No such variant
    Fails with: The "Prices" grid has no cell for the variant "Purple".
    Given I am logged in to the dashboard as "administrator"
    When I start a new product
    And I set the price of the "Purple" variant to "1.00"

  Scenario: A new product is a draft
    Fails with: The product status is not "Active".
    Given I am logged in to the dashboard as "administrator"
    When I start a new product
    Then the product status should be "Active"

  Scenario: A product without a name is not created
    Fails with: Could not click "Create product": it is disabled.
    Given I am logged in to the dashboard as "administrator"
    When I start a new product
    And I create the product

  Scenario: There is no product open to save
    Fails with: There is no product open to save.
    Given I am logged in to the dashboard as "administrator"
    When I open the "Products" section of the dashboard
    And I save the product

  Scenario: There is no product open to delete
    Fails with: There is no product open to delete.
    Given I am logged in to the dashboard as "administrator"
    When I open the "Orders" section of the dashboard
    And I delete the product

  Scenario: The catalogue has no such product
    Fails with: The catalogue shows no product "webship-test-never-made".
    When I open the storefront page "products"
    Then the catalogue should show the product "webship-test-never-made"

  Scenario: The catalogue has the product
    Fails with: The catalogue shows the product "Electric Kettle 1.7L".
    When I open the storefront page "products"
    Then the catalogue should not show the product "Electric Kettle 1.7L"

  Scenario: There is no product to open in the storefront
    Fails with: The catalogue page lists no product "webship-test-never-made".
    When I open the storefront page "products"
    And I open the product "webship-test-never-made" in the storefront

  Scenario: A catalogue page has no add to cart button
    Fails with: The page has no "Add to Cart" button.
    When I open the storefront page "products"
    And I add the product to the cart

  Scenario: The cart holds another product
    Fails with: The cart shows no "2-Slice Toaster".
    When I open the storefront page "products"
    And I open the product "Electric Kettle 1.7L" in the storefront
    And I add the product to the cart
    Then the cart should show "2-Slice Toaster"

  Scenario: The cart holds the product
    Fails with: The cart shows "Electric Kettle 1.7L".
    When I open the storefront page "products"
    And I open the product "Electric Kettle 1.7L" in the storefront
    And I add the product to the cart
    Then the cart should not show "Electric Kettle 1.7L"

  Scenario: There is no cart to check out from
    Fails with: The cart is not open: there is no "Checkout" link to follow.
    When I open the storefront page "products"
    And I go to the checkout

  Scenario: The checkout has no such field
    Fails with: The checkout has no field "Favourite colour".
    When I open the storefront page "products"
    And I open the product "Electric Kettle 1.7L" in the storefront
    And I add the product to the cart
    And I go to the checkout
    And I fill in the checkout with:
      | Favourite colour | Blue |

  Scenario: The country list has no such country
    Fails with: The list "Country" of the checkout has no option "Atlantis".
    When I open the storefront page "products"
    And I open the product "Electric Kettle 1.7L" in the storefront
    And I add the product to the cart
    And I go to the checkout
    And I fill in the checkout with:
      | Country | Atlantis |

  Scenario: No payment method of that name
    Fails with: The checkout offers no payment method "Gold bars".
    When I open the storefront page "products"
    And I open the product "Electric Kettle 1.7L" in the storefront
    And I add the product to the cart
    And I go to the checkout
    And I choose the payment method "Gold bars"

  Scenario: Not on the checkout, nothing to place
    Fails with: The page is not the checkout, so there is nothing to place.
    When I open the storefront page "products"
    And I place the order

  Scenario: No order was placed
    Fails with: No order was placed in this scenario.
    When I open the storefront page "products"
    Then the order should be placed

  Scenario: No order placed to look for
    Fails with: No order was placed in this scenario, so there is no "order I placed".
    Given I am logged in to the dashboard as "administrator"
    Then the order list should show the order I placed

  Scenario: The order list has no such order
    Fails with: The list shows no order "#R9999".
    Given I am logged in to the dashboard as "administrator"
    Then the order list should show the order "#R9999"

  Scenario: The order list has the order
    Fails with: The list still shows the order "#R1001".
    Given I am logged in to the dashboard as "administrator"
    Then the order list should not show the order "#R1001"

  Scenario: There is no order to open
    Fails with: The list shows no order "#R9999".
    Given I am logged in to the dashboard as "administrator"
    When I open the order "#R9999" in the dashboard

  Scenario: The order holds another item
    Fails with: The order shows no item "2-Slice Toaster".
    Given I am logged in to the dashboard as "administrator"
    When I open the order "#R1002" in the dashboard
    Then the order should show the item "2-Slice Toaster"

  Scenario: The order names another customer
    Fails with: The order does not name the customer "nobody@example.com".
    Given I am logged in to the dashboard as "administrator"
    When I open the order "#R1001" in the dashboard
    Then the order should show the customer "nobody@example.com"

  Scenario: No order open
    Fails with: There is no order open in the dashboard.
    Given I am logged in to the dashboard as "administrator"
    When I open the "Orders" section of the dashboard
    Then the order should show the item "Electric Kettle 1.7L"
