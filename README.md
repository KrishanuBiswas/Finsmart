# Finsmart

**How much can I spend today and still cover my bills until payday?** Finsmart helps you answer that question using your own transactions, upcoming bills and savings goals. It tracks money in Indian rupees and runs in your browser.

[Desktop app](Finsmart.html) · [Website package](Finsmart-Website.zip) · [Banking demo](BANKING.md) · [Launch guide](LAUNCH.md) · [3.0 beta test report](QA.md)

![Finsmart dashboard showing example balances, spending categories and recent transactions](https://raw.githubusercontent.com/KrishanuBiswas/Finsmart/252124a/Finsmart-preview.png)

## Quick start

1. Open [Finsmart.html](Finsmart.html) in a desktop browser. If viewing the file on GitHub, download the raw file first.
2. Choose **Connect bank → Grove Bank → Connect & sync**. This starts a separate simulation with a fictional balance and automatic transaction categories. Select **Coffee** to see ₹185 deducted without typing an amount. The [banking guide](BANKING.md) explains the example and the future provider interface.
3. Select **Check a purchase** to see what a price would leave you today. Exit the bank demo to clear its accounts. The standard sample workspace resets on reload.
4. To keep your own records, choose **Start using Finsmart** and set a password of at least 12 characters. Save an encrypted backup using **Settings → Download backup**. Keep the password safe. Finsmart cannot recover it.

**Your records stay in this browser profile.** Changing devices, moving a local file or clearing site data can make them inaccessible. For ongoing use, keep a stable HTTPS address and make regular backups. Finsmart does not connect to a bank or initiate payments.

## What you can do

| Tool | How it helps |
| --- | --- |
| Bank accounts | Try two fictional accounts, sync their balances, simulate a new payment and review its category. |
| Safe to spend | Reserve upcoming bills, savings and a cash buffer, then preview a purchase before recording it. |
| Transactions and insights | Search your records, import or export CSV files and compare monthly income and expenses. |
| Budgets and reminders | Track weekly and monthly limits and mark individual recurring bills paid. |
| Goals, investments and loans | Update savings progress, record investment values and review repayment schedules. |
| Shared expenses | Divide a cost among group members and record settlements. |

![Bank demo showing two fictional accounts and four preset transactions](Bank-demo.png)

## Run from source

For local development, use Node.js 22 or later and npm from this directory.

    npm ci --ignore-scripts
    npm run build
    npm start

Visit [the local preview](http://127.0.0.1:4317/). The loopback server serves the built site and a stateless banking simulation. The build creates **dist/** for hosting and **Finsmart.html** for a portable copy. Both include the offline bank simulator. Edit files in **src/**, **server/** and **scripts/**, then rebuild. No build tools are required to run either output. To deploy, follow [the launch guide](LAUNCH.md) and serve the contents of **dist/** or the website ZIP.

## Moving from the original project

1. Keep your original archive and records. On the old site, choose **Advanced Tools → Export Data**. This creates a JSON file in rupees.
2. In the new app choose **Start using Finsmart → Restore or import records**. Select the JSON and leave the encrypted backup password blank. Review the counts and create your local password. In an existing workspace, first download a backup, then use **Settings → Restore**. A restore replaces current records after confirmation.
3. Compare the imported transactions, budgets, goals, loans and investments to the original. Only these five collections were included in the original Advanced Tools export. Group expenses, bill reminders, separate budget-page savings goals, reward points and login details were omitted there. Recreate any needed items manually.
4. Edit duplicate budgets and invalid values before retrying a rejected import. New loan estimates use fixed rates and paise precision. Old loans used whole-rupee instalments, so payoff totals may differ. Check original payment records before relying on balances.
5. Save a new encrypted backup and verify restoration in a different browser profile. Old unencrypted exports and old browser entries are separate from the new encrypted workspace. Remove old records only after verification. Clearing all site data on the same origin will also erase the new workspace.

The original ZIP had no index page. Legacy page names now lead to the matching tools in the new application, including premium.html → Overview and analytics.html → Insights.

## Safe to spend

![Safe to spend showing a daily allowance, upcoming payments and a purchase preview using demo data](Safe-to-spend.png)

The following posting and bill controls apply to the standard demo and personal workspace. In the bank demo, simulate an account event to change the balance. Purchase previews and bill reminders cannot create a separate posting there.

Choose **Check a purchase** on the demo overview. In a personal workspace choose **Safe to spend → Set up plan**. Choose a payday in the next 366 days. Enter additional savings and a cash buffer. If savings already assigned to goals are part of your recorded balance, turn on goal protection to reserve their current totals as well. Keep the three amounts separate.

- The estimate starts from opening cash plus transactions through today. It sets aside unpaid bill reminders through payday, including overdue and repeated occurrences. Bills due on payday are included because the payment could precede the incoming deposit. Add rent, loan instalments and other fixed payments as bill reminders. The Loans tracker alone does not reserve cash.
- The remaining amount plus everyday expenses already paid today is divided across the days from today through the day before payday, rounded down to whole paise. Subtracting today's spending gives today's remaining share. The daily amount stops at zero and a deficit appears separately. The plan expires on payday. No future income is assumed.
- Example with four days left, ₹10,000 in recorded cash, ₹2,000 of bills, a ₹1,000 buffer and ₹1,000 of extra savings gives ₹1,500 for today before spending. A ₹600 purchase leaves ₹900 today. With no additional spending today, the following three days would each have ₹1,800.
- Try a price and category in **Can I afford it?**. The preview shows any weekly or monthly budget overrun and the effect on the remaining days. Press **Log as expense** only after making a purchase. It opens a draft for review. The preview alone never stores an expense.
- Use **Mark paid** in Bills & reminders for a reserved bill. This removes the obligation and records the payment without using today's everyday share again. Ordinary expense entries, transactions from older versions and CSV imports have no bill marker and count as everyday spending. Do not also log the same payment manually.
- The planner depends on accurate records. It cannot verify actual account balances or unrecorded expenses. The [CFPB cash flow worksheet](https://www.consumerfinance.gov/documents/10038/cfpb_creating-cash-flow-budget_tool_2021-08.pdf) gives background on accounting for the timing of income and spending. The daily allocation is specific to Finsmart.
- Finsmart 2.0 encrypted backups open with no plan. Version 2.1 saves the plan and bill markers inside encrypted backups. Use the new version when restoring those backups.

## Data entry and reports

- Transactions support editing, copying, search, date and amount filters, selection, bulk deletion, CSV and printable reports. Choose a month or **All dates**. Click a chart month to change the reporting period.
- Transactions → Import accepts a UTF-8 CSV. Download the template there. Use an ordered header of **Date,Description,Type,Category,Amount,Note**. Note is optional. Use YYYY-MM-DD, income or expense and positive decimal rupee values without digit separators. Use one record per line. Matching records, including repeated lines in a file, are skipped. Category matching ignores letter case. Enter intentional identical entries with Duplicate. Exports prefix possible spreadsheet formulas with an apostrophe. Finsmart removes this prefix when reading its own exports.
- Transactions → Import → Paste a payment excerpt accepts one completed payment such as “Paid ₹275.50 via UPI”. Remove sensitive details first. The draft contains only the amount and type. Check the category, date and description before saving. The app does not request access to messages.
- Balance combines the opening cash balance and transactions through the selected month. Income, expenses and net savings cover just that month. A partial month compares against the previous full month. A blank savings rate means no income was entered.
- Budgets repeat monthly or Monday to Sunday. A past month's weekly view shows the week containing its last day. The monthly header includes monthly budget categories only. Spending is derived directly from the ledger.
- Marking a bill paid creates one expense today and advances one period, preserving the original billing day across short months. A one-time bill is removed. Editing or deleting the resulting expense does not change the reminder.
- Goals, investments, loans and shared expenses are manual trackers. Enter related cash inflows and outflows separately. Shared costs divide evenly, assigning any remainder in paise in member order. Settlements mark the whole expense settled.
- Loan schedules assume a fixed rate, no fees and no prepayment effects. The app rounds the outstanding balance and cumulative interest to paise. Individual monthly payments can differ slightly from the displayed instalment so the schedule adds up to the quoted total. The SIP estimate assumes deposits at the beginning of each month. The tax estimate uses an effective percentage you supply. Retirement estimates assume zero real return after retirement.
- Calculations are illustrative. No credit score, investment recommendation, tax filing or reward payout is provided.

## Maintenance and privacy

| File | Responsibility |
| --- | --- |
| src/model.js | Civil dates, integer-paise ledger arithmetic, budgeting and calculators |
| src/bank-*.js, src/banking.css | Bank screens, fixture data, sync, statement reconciliation and automatic categories |
| server/banking.js, server/provider.js | Development demo endpoint and server-side provider interface |
| src/spending.js, planner.js, planner.css | Daily allocation, bills through payday, live purchase previews and plan preferences |
| src/records.js | Record validation, original exports, payment excerpts and CSV |
| src/vault.js | Browser encryption and storage, stale-write checks and cross-tab coordination |
| src/app.js | Navigation, dialogs, data changes, locks, imports and backups |
| src/views.js, ui.js, tools.js, forms.js | Screens and reusable controls |
| src/demo.js | Fictional data independent of the personal workspace |
| src/style.css and src/components.css | Responsive layout, themes and print rules |
| scripts/build.js and scripts/landscape.js | Release assembly, policy hash, asset embedding and original illustration |
| scripts/worker.js | Offline cache restricted to application assets in the deployment scope |

The app keeps one personal workspace per browser profile and origin. The name and financial records are inside an AES-256-GCM payload. The password derives a non-extractable key with PBKDF2-HMAC-SHA-256, a random 16-byte salt and 600,000 iterations. Each save uses a fresh random 12-byte IV. Passwords are never written by the app. The encrypted envelope, appearance preference and last download request metadata remain in local storage. Deleting a workspace does not remove exported files or clear unrelated keys.

The app checks for 10 minutes of inactivity and locks on the next timer tick or return to the page. A change in another tab locks the current workspace. Browser quota and permissions still apply. Input files are limited to 8 MiB with up to 20,000 records per collection. Browser capacity may be lower. Failed writes leave the previous save intact. Keep an encrypted copy outside the browser. File URL persistence varies between browsers, so use a stable HTTPS origin for ongoing use.

Encryption does not protect an unlocked page, a compromised browser, a malicious site update or an exposed password. An independent security review is outstanding. Implementation references include [MDN's Web Crypto overview](https://developer.mozilla.org/en-US/docs/Web/API/Web_Crypto_API), [AES-GCM parameters](https://developer.mozilla.org/en-US/docs/Web/API/AesGcmParams) and [OWASP's PBKDF2 guidance](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html#pbkdf2).

## Verification

Run **npm run check** with desktop Chrome installed. It builds both outputs, runs 44 model, data and provider tests, exercises the app with Playwright, simulates a year change and checks layouts and accessibility with axe-core. See [the test report](QA.md) for the checks performed. To run the workflow in Edge from PowerShell, set the browser channel for the test process.

    $env:BROWSER_CHANNEL = "msedge"
    npm run test:browser

The release was exercised in Chrome and Edge in temporary profiles, including bank simulation, offline reload, restore, a simulated full browser store, inactivity lock, password rotation, original data import and cross-tab changes. The automated layout sweep covers all 14 screens at 320, 390, 768, 1024 and 1366 CSS pixels. Automated accessibility scans cover desktop and phone layouts and selected forms. They do not replace manual keyboard, screen reader, physical-device and public hosting checks.

Lucide icons and DM Sans are distributed with license notices in the generated HTML and dist/NOTICE.txt. No license is asserted here for the owner's original project.
