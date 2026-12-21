# Finsmart 3.0 banking demo

The demo runs without a provider subscription, external API calls or real account data. It does not request bank credentials, read messages, initiate payments or sign users into a bank. A local Finsmart password only unlocks the local workspace.

## Try it in one minute

1. Open **Finsmart.html** and select **Connect bank** on the balance card, or choose **Bank accounts** from the menu.
2. Connect **Grove Bank** and review the simulation notice. Choose **Connect & sync**. Its ten posted transactions and ₹53,315 closing balance appear automatically.
3. Select **Coffee**. The demo posts ₹185, assigns Food and updates the balance to ₹53,130. The available daily share falls by ₹185 unless it reaches zero. Choose **Sync now** to see the same balance without another charge.
4. Connect **Tideway Bank**. The new total is ₹90,206.10 after that coffee. Change **Demo account** to choose where the next simulated payment appears. Use **Recent activity** to review or correct a category.
5. Reload the same tab to rebuild the demo from its sample history. Disconnect one account to remove its balance and entries. **Bank demo · Exit** clears both accounts. A personal workspace must be unlocked again.

![Two connected fictional accounts and the transaction simulator](Bank-demo.png)

The tab remembers sample account IDs, connection dates, preset names, dates and ordering in session storage. Each sample account accepts up to 60 extra events per connection. Category and planning edits are in memory and reset on reload. Browsers that block session storage can run the simulation until reload. The bank demo has its own starting plan, example bills and category limits. It cannot add, edit or delete personal transactions. Personal records retain the existing encrypted backup format.

## How data moves

| Component | Responsibility |
| --- | --- |
| [Bank screens](src/bank-view.js) and [controller](src/app.js) | Confirm simulation, release access to the personal workspace, switch accounts and display results. |
| [Browser client](src/bank-client.js) | Validate a request, call the local server when enabled, run fixtures offline, and apply verified results. |
| [Demo provider](src/bank-demo.js) | Define both sample statements, opening and closing balances and preset events. Accept only the specified simulation fields. |
| [Local API](server/banking.js) | Accept a bounded JSON request, serve sample data with caching disabled and discard request state. |
| [Provider interface](server/provider.js) | Check connection ownership, permissions, expiry and revision before and after the read. Verify the expected accounts and return only fields in the snapshot contract. |
| [Ledger](src/bank-ledger.js) | Reconcile posted entries, remove repeated IDs, preserve category corrections and update the planner and reports. |

The standalone HTML and website ZIP run the built-in simulation locally. With Node.js 22 or later, run **npm ci --ignore-scripts**, **npm run build** and **npm start**. Open [Bank accounts on the local server](http://127.0.0.1:4317/#banks). This version uses the local API while online. The service worker caches app assets only. The browser uses the same fixtures offline. The server never needs a bank key.

## Demo API

The only endpoint is **POST /api/banking/demo/v1/sync**. It accepts JSON up to 12 KiB. The example uses one sample account and one simulated coffee.

~~~json
{
  "day": "2026-12-20",
  "links": [
    {
      "id": "grove",
      "linkedOn": "2026-12-20",
      "events": [
        { "kind": "coffee", "day": "2026-12-20", "sequence": 1 }
      ]
    }
  ]
}
~~~

Use **grove** or **tide** as the account ID. Event kinds are **coffee**, **metro**, **market** and **income**. Use unique positive sequence numbers across both accounts. The endpoint rejects extra fields and arbitrary amounts.

The response carries version 1, mode **demo**, an ISO timestamp **asOf** and **accounts**. Each account includes an opaque **id**, **currency** set to INR, **openingPaise**, **balancePaise** and **transactions**. Each posted entry has an account-scoped **id**, a local calendar **date** in YYYY-MM-DD format, a **description**, **direction** of debit or credit, a positive integer **amountPaise** and an optional numeric **sequence** for same-day ordering. The current internal ID format allows 1–26 ASCII letters, digits or hyphens.

The starting amount plus credits minus debits must equal the reported closing balance for each account. A successful sync replaces the entire sample ledger in one step. Duplicate references with matching details count once. Two purchases with distinct references count separately, even for the same amount. A conflicting reference, unknown account, missing account or balance mismatch rejects the update. A failed refresh leaves the current screen's records intact. A failed initial reload returns to the normal app.

## Connecting an approved provider later

This release exposes no live endpoint. The local mock has a disposable sample grant. **Never use this sample grant, browser-selected links or preset events as proof of live account permission.** The production work is a separate deployment.

1. Confirm the proposed personal-finance use case, approved recipient, data scope and retention with the chosen provider. Obtain sandbox access and a production agreement. Review the [RBI Account Aggregator directions](https://rbi.org.in/Scripts/BS_ViewMasDirections.aspx?id=12936) and [Sahamati personal finance template](https://sahamati.org.in/aa-fair-use-template-library/consent-template-id-ct008-personal-finance-management/) with the partner.
2. Implement authenticated server sessions and a provider-hosted consent journey. Bind each callback to its initiating user and verify provider notifications. Keep provider credentials, raw payloads and bank identifiers out of the browser bundle and Git. Store opaque connection IDs, access scope, expiry, revision and revocation status on the server.
3. Implement the two methods below and pass the adapter to **readBankSnapshot** from a separate authenticated server route. The server supplies the subject, connection ID, business date and mode. The demo route must always stay in demo mode.

| Method | Adapter contract |
| --- | --- |
| resolveGrant({ subject, connectionId }) | Look up the latest authorized connection. Return subject, connectionId, mode, immutable revision string, status, expiresAt in Unix milliseconds, permissions with balances and transactions, and accountIds. Return no grant for an unknown user or connection. |
| read({ subject, connectionId, revision, accountIds, day }) | Fetch only authorized data within the agreement's permitted date range and refresh frequency. Reassemble provider pages into a complete snapshot, convert amounts exactly to paise and map IDs to stable opaque internal references. Return the versioned response above with the correct mode. |

4. Distinguish booked balances from immediately available funds. Handle pending charges, reversals, transfers between the user's own accounts and refunds before calculating spend. Store the last good timestamp per account. Reject stale updates, reconcile all pages together and display any delay. This demo covers posted income and expenses only.
5. Build the real account selector and authenticated client separately from **syncDemo**. Retrieve masked labels from the approved backend, remove the simulator controls and prevent live sessions from falling back to fixtures. Define how users reconcile any existing manual entries before importing bank history. Never send a personal ledger to the demo endpoint.
6. Implement provider-side revocation, retention and deletion workflows, audit logging without sensitive payloads, request limits and independent security review. Test consent expiry during a fetch, account removal, partial responses, duplicate callbacks, user isolation and recovery in the provider sandbox before any live pilot.

Run **npm run check** to build and test the demo. The [test report](QA.md) lists local coverage and remaining checks.
