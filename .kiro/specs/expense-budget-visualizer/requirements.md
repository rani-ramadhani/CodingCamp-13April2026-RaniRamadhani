# Requirements Document

## Introduction

The Expense & Budget Visualizer is a client-side web application that allows users to track personal expenses by adding transactions with a name, amount, and category. It displays a running total balance, a scrollable transaction list with delete capability, and a pie chart showing spending distribution by category. All data is persisted in the browser's Local Storage. The app requires no backend, no framework, and no build tooling — just HTML, CSS, and Vanilla JavaScript.

## Glossary

- **App**: The Expense & Budget Visualizer web application.
- **Transaction**: A single expense entry consisting of an item name, a monetary amount, and a category.
- **Category**: One of three predefined spending labels: Food, Transport, or Fun.
- **Transaction_List**: The scrollable UI component that displays all stored transactions.
- **Input_Form**: The HTML form used to enter a new transaction.
- **Balance_Display**: The UI element at the top of the page showing the current total of all transaction amounts.
- **Chart**: The pie chart visualizing spending distribution by category.
- **Storage**: The browser's Local Storage API used to persist transaction data client-side.
- **Validator**: The client-side logic that checks form field completeness before submission.

---

## Requirements

### Requirement 1: Add a Transaction

**User Story:** As a user, I want to fill in a form with an item name, amount, and category and submit it, so that the transaction is recorded in my expense list.

#### Acceptance Criteria

1. THE Input_Form SHALL contain a text field for item name, a numeric field for amount, and a dropdown selector with options Food, Transport, and Fun.
2. WHEN the user submits the Input_Form with all fields filled, THE App SHALL add the transaction to the Transaction_List and persist it to Storage.
3. WHEN the user submits the Input_Form with all fields filled, THE Input_Form SHALL reset all fields to their default empty/placeholder state.
4. IF the user submits the Input_Form with one or more empty fields, THEN THE Validator SHALL display an inline error message indicating which fields are missing.
5. IF the user enters a non-positive or non-numeric value in the amount field, THEN THE Validator SHALL display an error message and prevent the transaction from being added.

---

### Requirement 2: View Transaction List

**User Story:** As a user, I want to see all my recorded transactions in a scrollable list, so that I can review my spending history.

#### Acceptance Criteria

1. THE Transaction_List SHALL display all stored transactions, each showing the item name, amount, and category.
2. WHEN the number of transactions exceeds the visible area, THE Transaction_List SHALL become vertically scrollable.
3. WHEN the App loads, THE Transaction_List SHALL render all transactions previously persisted in Storage.

---

### Requirement 3: Delete a Transaction

**User Story:** As a user, I want to delete a transaction from the list, so that I can correct mistakes or remove unwanted entries.

#### Acceptance Criteria

1. THE Transaction_List SHALL display a delete control for each transaction entry.
2. WHEN the user activates the delete control for a transaction, THE App SHALL remove that transaction from the Transaction_List and from Storage.
3. WHEN a transaction is deleted, THE Balance_Display SHALL update to reflect the new total.
4. WHEN a transaction is deleted, THE Chart SHALL update to reflect the new category distribution.

---

### Requirement 4: Display Total Balance

**User Story:** As a user, I want to see the total of all my expenses at the top of the page, so that I always know how much I have spent in total.

#### Acceptance Criteria

1. THE Balance_Display SHALL be positioned at the top of the page and visible without scrolling.
2. THE Balance_Display SHALL show the sum of all transaction amounts, formatted as a currency value with two decimal places.
3. WHEN a transaction is added, THE Balance_Display SHALL update automatically without requiring a page reload.
4. WHEN a transaction is deleted, THE Balance_Display SHALL update automatically without requiring a page reload.
5. WHEN no transactions exist, THE Balance_Display SHALL show a value of 0.00.

---

### Requirement 5: Visualize Spending by Category

**User Story:** As a user, I want to see a pie chart of my spending broken down by category, so that I can understand where my money is going.

#### Acceptance Criteria

1. THE Chart SHALL render as a pie chart displaying the proportional spending for each category (Food, Transport, Fun) relative to the total.
2. WHEN a transaction is added, THE Chart SHALL update automatically to reflect the new category distribution.
3. WHEN a transaction is deleted, THE Chart SHALL update automatically to reflect the updated category distribution.
4. WHEN no transactions exist, THE Chart SHALL display an empty or placeholder state.
5. THE Chart SHALL use a charting library (such as Chart.js) loaded via CDN, requiring no local installation.

---

### Requirement 6: Persist Data Across Sessions

**User Story:** As a user, I want my transactions to be saved between browser sessions, so that I do not lose my data when I close or refresh the page.

#### Acceptance Criteria

1. WHEN a transaction is added, THE Storage SHALL serialize and save the full transaction list to Local Storage.
2. WHEN a transaction is deleted, THE Storage SHALL serialize and save the updated transaction list to Local Storage.
3. WHEN the App loads, THE Storage SHALL deserialize and restore all previously saved transactions.
4. IF Local Storage is unavailable or returns malformed data, THEN THE App SHALL initialize with an empty transaction list and continue operating normally.

---

### Requirement 7: Technical Constraints

**User Story:** As a developer, I want the app to use only HTML, CSS, and Vanilla JavaScript with no backend, so that it is simple to deploy and maintain.

#### Acceptance Criteria

1. THE App SHALL be implemented using only HTML, CSS, and Vanilla JavaScript with no frontend frameworks or build tools.
2. THE App SHALL require no backend server and SHALL be fully functional when opened as a local file in a browser.
3. THE App SHALL function correctly in current stable versions of Chrome, Firefox, Edge, and Safari.
4. THE App SHALL contain exactly one CSS file located in the `css/` directory.
5. THE App SHALL contain exactly one JavaScript file located in the `js/` directory.

---

### Requirement 8: Non-Functional — Performance and Usability

**User Story:** As a user, I want the app to load quickly and respond instantly to my interactions, so that using it feels smooth and effortless.

#### Acceptance Criteria

1. THE App SHALL render the initial page and all stored transactions within 2 seconds on a standard broadband connection.
2. WHEN the user adds or deletes a transaction, THE App SHALL update the Transaction_List, Balance_Display, and Chart within 100 milliseconds.
3. THE App SHALL present a clean, minimal interface with clear visual hierarchy and readable typography, requiring no onboarding or documentation to use.
