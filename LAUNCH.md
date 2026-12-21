# Finsmart 3.0 beta launch guide

**You can try Finsmart now.** Open **Finsmart.html** in a current desktop browser. The first screen uses sample data. Choose **Start using Finsmart** or **Demo · Get started** to create a private workspace or restore records.

The app works as a personal finance tracker for Indian rupees. The banking feature is a free simulation using fictional accounts. It has no hosted accounts, live bank access or shared online database. Each browser profile on your site has its own workspace. The website package is ready for a staging deployment. No public site has been created.

## What to share

| Item | Purpose |
| --- | --- |
| Finsmart.html | A self-contained copy for a quick trial on a desktop. Keep the file at the same path. Back up before moving or replacing it. |
| Finsmart-Website.zip | The static website. Its index.html sits at the archive root. |
| Finsmart-Source.zip | Editable code, dependency lockfile, tests and documentation for the maintainer. |
| QA.md | Bug fixes, test coverage and remaining checks for this release. |
| BANKING.md | Demo walkthrough, API contract and the remaining work for a live provider. |
| Bank-demo.png | Two fictional accounts, automatic categories and preset transactions. |
| Finsmart-preview.png | A desktop screenshot using only fictional demo records. |
| Safe-to-spend.png | The payday planner and purchase checker with sample figures. |

For a public release, give visitors the final HTTPS address. Their local data will belong to that address. A different domain, browser profile or device will have separate storage.

## Publish the site

1. Set up a dedicated HTTPS origin on your chosen static host. Keep the address stable after launch.
2. Upload **Finsmart-Website.zip** if your host accepts a ZIP. Otherwise extract it and upload its contents with **index.html** at the web root. Do not publish the source ZIP, original prototype, developer folders or any user backups.
3. Preserve the files exactly. Turn off automatic HTML or JavaScript rewriting, injected analytics and advertising. Modifying the script can break its content security policy.
4. Apply the headers in **_headers** if the host does not read that file. Serve **sw.js** as JavaScript, **manifest.webmanifest** as a web manifest and all pages as UTF-8. Revalidate the service worker and HTML on each visit. Do not point missing files at index.html.
5. Run the checks below on the staging address using fictional entries. Repeat after connecting the final domain. For updates, deploy the whole website together. Ask testers to close all tabs on that origin and reopen once the new worker has installed.

## Before promoting the public link

- [ ] Select **Bank accounts**, connect Grove Bank, simulate a coffee and sync again. The balance should stay at ₹53,130 after the second sync. Confirm that **Exit bank demo** removes the sample accounts and leaves the personal workspace unchanged. Describe this feature as a simulation everywhere it is offered.

- [ ] Check the site and any install prompt on physical Android and iOS devices, Safari and Firefox. The included desktop browser tests cover Chrome and Edge. Simulated mobile widths do not establish physical-device compatibility.
- [ ] Start in the demo, then create a workspace. Use an opening balance of ₹1,000, income of ₹500 and an expense of ₹80. The balance should be ₹1,420 and this month's net savings should be ₹420.
- [ ] Check **Safe to spend**. With the same records dated today, choose payday four days from now and a ₹100 cash buffer. With no bills or other reserves, today's remaining share should be ₹270. Preview a ₹200 purchase and check that ₹70 remains in the preview. Your actual balance should stay at ₹1,420 until you record it.
- [ ] Lock, reload and unlock. Request an encrypted backup, locate the downloaded file, restore it in a different profile and compare the totals. Try an incorrect password. Keep the original profile intact during this check.
- [ ] After the first successful online visit, close and reopen the installed app offline. Confirm the latest version loads after reconnecting. Verify the app makes no unexpected requests on the actual host.
- [ ] Have an independent reviewer check the release, hosting permissions, response headers, storage, encryption, imports, recovery and update flow before inviting people to trust it with sensitive records.
- [ ] Add a monitored support contact and a privacy notice for your operator and host, including any access logs and retention. Review the launch wording and any local requirements for your audience. Never ask users to send their password, backup, OTP, statement or private transaction details for troubleshooting.
- [ ] Start with a small pilot, record feedback, and keep the previous website build for rollback. A site rollback cannot restore a visitor's local records. Preserve the same domain and backup compatibility.

## Suggested product description

Finsmart helps you track spending in rupees and see what a purchase could leave you until payday. Set aside bills, savings and a cash buffer, then try a price before you buy. The estimate uses your own entries. Explore a working demo or create a password-protected workspace in your browser. Keep an encrypted backup to move your records or recover after clearing browser data.

## What users need to know

- **Personal records stay in browser storage.** Private browsing, clearing site data, switching browsers or moving a downloaded HTML file can make records unavailable. Use a trusted device. An unlocked workspace is visible to anyone using it.
- **Save encrypted backups regularly.** Use Settings → Download backup. Confirm the file exists. A download request alone cannot establish that a file was saved. A changed workspace prompts again after seven days. The app cannot recover a lost password. Backups keep the password that was active when they were made.
- **CSV files and printouts are unencrypted.** Store them carefully. Restore a full JSON backup to transfer a workspace. CSV transfers transactions only.
- **The app never initiates a payment.** Its bill reminders run inside the app. It does not monitor SMS, sync UPI, send invitations, fetch live prices or offer redeemable rewards. Calculators are illustrations based on entered assumptions.

For developer commands, data migration, calculations and test coverage, see [README.md](README.md).
