---
name: check-expenses
description: Monthly expense check for Harmony Hill Manager. Opens the app in the browser, compares every expense record of a month with its receipt photo (date, amount, category, duplicates) and reports what should be corrected, without changing anything. Use when the user asks to check, review, audit or go through a month's expenses or receipts, typically at the end of a month or the start of the next.
argument-hint: "[month and year]"
---

# Monthly expense check

Compare each expense record of one month with its receipt photo and give the user a list of records to correct. The user makes the corrections.

**Read only.** The app usually runs against live production data, also on localhost. Never click Edit, Delete, Restore, Report, Resolve or `+`, and never write to Firestore. Deleting an already deleted record removes it for good.

## 1. Pick the month

Use the month the user names. Otherwise: in the last week of a month, that month; in the first half of a month, the previous one. Say which month you are checking. If it isn't over yet, say that later records are not covered.

## 2. Open the app

1. Open `http://localhost:3000` in the built-in browser. If nothing answers, start the dev server (`npm start`).
2. If it shows the login page, ask the user to sign in themself, as admin. Other roles only see cash expenses.
3. Set the viewport to 600x960, so the bottom navigation doesn't hide the end of the receipts.
4. Open the Expenses tab.

## 3. List the records

Paste [helpers.js](helpers.js) into the page with `javascript_tool` (again after any reload). If a helper fails, compare its selectors with `src/components/ExpenseComponent.js` and `ExpenseList.js`.

1. `await __previous()` opens the "Previous" section.
2. `await __list()` returns every record with its position, title, amount, date, category and so on. If it times out, run it again: it continues where it stopped. An `Issue:` line means the record is already flagged: still check it, but mark it as already flagged in the report.

**Make sure the whole month is there.** The screen only reaches back to the last petty cash closing, so after a month change or a closing, part of the month can be missing. Record numbers restart at 1 each month: check that the numbers run from 1 without gaps. If some are missing, use the filter icon: after = the 1st of the month, before = the 1st of the next month. Ignore records outside the month. Explain any gap that remains in the report.

Write down the number of records and of deleted ones. Skip the deleted ones.

## 4. Read every receipt

For each position: `await __open(i)`, then a screenshot. Use `browser_batch` with about 12 receipts per call and screenshot scale 0.6. Go through all of them, not a sample.

Save notes to a file in the scratchpad after each batch, one line per record: number, receipt date, receipt total, **items**, paid by cash/debit/transfer, remarks. Long checks get summarised on the way, and the user may ask afterwards what was on a receipt.

Check for each record:

- **Date:** the record date equals the receipt date. For laundry, use the completion date.
- **Amount:** the record equals the receipt total. Add up the items on handwritten notes. Look for admin or transfer fees that were included or left out.
- **Category:** it suits what is on the receipt. Take the current categories from `src/components/AddExpensesScreen.js`. Also compare with how the same item is categorised elsewhere in the month.
- **Description:** it matches what was bought.
- **Duplicates:** the same photo, reference number, or date + amount + shop on two records.
- **Photo:** missing, unreadable, or without a visible date.

## 5. Confirm before flagging

Open every doubtful receipt again at full size or with `zoom`. Handwritten digits are easy to misread, so check the total against the sum of the items. Flag only what still looks wrong, and say so when you are unsure.

Then `await __close()`, set the viewport back to `desktop`, and check that the numbers of records and deleted records are the same as at the start. New records from staff can explain a difference.

## 6. Report

Keep it short, and refer to records by their number in the app. Start with how many were checked and that nothing was changed. Then, leaving out empty groups:

1. Likely duplicates
2. Amount doesn't match (table: record, receipt, note)
3. Date doesn't match (table: record, receipt). Point out receipts that belong to another month.
4. Category or description, with the suggested one
5. Couldn't fully check, and why

Keep probable slips of the pen and judgement calls apart from clear errors.

## Common findings

Patterns from earlier checks that can turn up in any month. Worth a closer look, not proof of an error:

- The same Meta ads receipt on two records, and one florist note entered by two people.
- Small differences from rounding or a 2,500 bank fee. Fees are not handled the same way on all records.
- Receipts from the last days of the previous month entered in the new month.
- Records dated on the day they were entered, a day or two after the receipt.
- Supermarket receipts under food that also hold cat food, candles or tissues.
- Meta ads and petrol under Utilities. "Other" was suggested, as there is no marketing or transport category.
- Tokopedia payments that only show a bank confirmation, so the items can't be seen.
- Handwritten notes with the wrong month or year, or a total that doesn't match the items.
