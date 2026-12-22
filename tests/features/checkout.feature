@checkout
Feature: A guest buys from the storefront
  As a visitor without an account
  I want to find a product, put it in the cart and check out
  So that the shop's admin sees my order

  Scenario: A guest browses, adds to the cart, checks out and the order shows in the dashboard
    When I open the storefront page "products"
    Then the catalogue should show the product "Electric Kettle 1.7L"
    When I open the product "Electric Kettle 1.7L" in the storefront
    And I add the product to the cart
    Then the cart should show "Electric Kettle 1.7L"
    When I go to the checkout
    And I fill in the checkout with:
      | Email address     | webship-test-guest@example.com |
      | Country           | United States                  |
      | First name        | Webship                        |
      | Last name         | Guest                          |
      | Address           | 123 Test St                    |
      | City              | New York                       |
      | State / Province  | New York                       |
      | ZIP / Postal code | 10001                          |
    And I choose the shipping method "Standard"
    And I choose the payment method "Check"
    And I place the order
    Then the order should be placed with "Electric Kettle 1.7L"
    Given I am logged in to the dashboard as "administrator"
    Then the order list should show the order I placed
    When I open the order I placed in the dashboard
    Then the order should show the item "Electric Kettle 1.7L"
    And the order should show the customer "webship-test-guest@example.com"
