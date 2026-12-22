Feature: Signing in to the admin dashboard
  As the shop's admin
  I want to sign in and out of the dashboard
  So that only staff manage the shop

  Scenario: An admin signs in, opens a section and signs out
    Given I am logged in to the dashboard as "administrator"
    Then I should be logged in to the dashboard
    When I open the "Orders" section of the dashboard
    Then the dashboard page heading should be "Orders"
    When I log out of the dashboard
    Then I should not be logged in to the dashboard

  Scenario: A wrong password is refused
    When I log in to the dashboard as "administrator" with the password "not-the-password"
    Then the dashboard login should be refused with "Invalid email or password"
    And I should not be logged in to the dashboard
