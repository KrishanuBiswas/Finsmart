# Finsmart 3.0 beta test report

The local release passed the checks below using fictional records. The original project archive is unchanged.

## Bank simulation

The [banking walkthrough](BANKING.md) uses synthetic data. Browser tests verified that connecting a sample account locks a personal workspace, updates the sample balance and Safe to spend, and leaves the encrypted personal record byte-for-byte unchanged. Tests covered a category correction, a second account, repeat sync, mobile navigation, offline use, disconnecting and recovery from an incomplete response.

Thirteen bank and provider tests cover reconciliation in paise, repeated and conflicting IDs, identical purchases, ordering, input limits, calendar boundaries and the local API. The provider tests checked inactive, expired and revoked grants, changes while a request is in progress, permissions, unexpected accounts and response filtering. The tests use a local adapter. No external provider, live database, real user consent journey or live account has been tested.

## Earlier 2.1.1 fixes retained

| Problem | Verified result |
| --- | --- |
| Imported expenses under “food” could escape a “Food” budget. | The budget, purchase preview, filters and reports count the same expenses regardless of case. |
| Reimporting exported CSV descriptions such as “-Uber” could create a duplicate. | The importer recognizes the spreadsheet protection in Finsmart exports. It preserves literal apostrophes and skips matching entries. |
| The payment reader accepted “Not paid ₹400” and could misread partial amounts. | It rejects those examples and asks for a clearer payment excerpt. Users review drafts before saving. |
| Values such as .05 failed validation. | The app records .05 as five paise. It still rejects excess decimal places. |
| Monthly rounding caused loan schedules to drift away from their quotes. | The payment rows sum to the quoted total, principal and interest, with zero remaining balance. |
| A page left open across New Year could keep the previous date. | The active month and default transaction date advance. A deliberately selected historical month and search text are preserved. |
| Budget alerts could open an old month. | The alert opens the current budget period. |
| A recurring reminder could count one payment even when several were due. | Three unpaid ₹150 instalments total ₹450. Marking one paid advances the reminder by one period. |
| An unchanged spending total could appear as “₹0 more”. | The comparison now says that spending is unchanged. |
| Old page links could trigger a missing browser icon. | The website serves the icon and redirects supported legacy links. |

During testing, two budget names with different Unicode encodings also exposed an upgrade risk. The final build preserves the previous budget identity rule, so those workspaces remain accessible.

## Checks performed

- **npm run check** passed the build, 44 automated tests, Chrome workflows and six date and reminder checks. The date tests simulate December 31 to January 2 in India.
- **npm run test:browser** also passed with the Edge channel. Both browsers used temporary profiles. Tests included a personal workspace, the spending planner, importing, exporting, password changes, locking, an offline reload, a full storage simulation, another tab and encrypted backup recovery.
- Chrome checked all 14 screens and seven connected bank demo views for horizontal overflow at 320, 390, 768, 1024 and 1366 CSS pixels. Automated axe-core checks found no violations in the tested desktop and phone views, selected forms and dark theme samples.
- **node test/loan-sweep.js** reconciled 66,000 schedules across ten principal amounts, eleven rates and every term from one to 600 months. The check establishes internal agreement with the quote.
- The 2.1.0 and 2.1.1 storage modules opened each other's encrypted sample records. The sample included a plan, recurring bill, marked payment, paid loan and two visually identical budget names encoded differently.

## Updating and remaining checks

Back up an existing workspace in **Settings → Download backup** before moving the app. The update does not delete prior entries. If you reimported a CSV in an older version, review any suspected duplicates before removing them.

Physical Android and iOS devices, Firefox, Safari, manual accessibility testing, independent security review and the final HTTPS hosting configuration remain outside this local test run. See the [launch checklist](LAUNCH.md) before public release.
