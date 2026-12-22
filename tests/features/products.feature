Feature: Products in the admin dashboard
  As the shop's admin
  I want to add, price, edit and delete products
  So that the catalogue holds what the shop sells

  Scenario: A product is created with its price, edited and deleted
    Given I am logged in to the dashboard as "administrator"
    When I open the "Products" section of the dashboard
    Then the product list should show "Electric Kettle 1.7L"
    When I start a new product
    And I fill in "Name" with "webship-test-kettle"
    And I set the price of the "Default" variant to "12.50"
    And I create the product
    Then the dashboard page heading should be "webship-test-kettle"
    And the price of the "Default" variant should be "12.50"
    And the product status should be "Draft"
    When I fill in "Name" with "webship-test-kettle-2"
    And I set the price of the "Default" variant to "19.99"
    And I save the product
    Then the dashboard page heading should be "webship-test-kettle-2"
    And the price of the "Default" variant should be "19.99"
    And the product list should show "webship-test-kettle-2"
    When I open the product "webship-test-kettle-2" in the dashboard
    And I delete the product
    Then I should see the dashboard notice "Product deleted"
    And the product list should not show "webship-test-kettle-2"
