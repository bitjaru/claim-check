# Claim Check privacy policy

Last updated: December 2026

Claim Check is a Forge app for Confluence and Jira. It runs entirely on Atlassian's Forge platform. It makes no calls to servers outside Atlassian and uses no outside AI model.

## What the app reads
- Text of Confluence pages you open or that are created or updated, so it can check the wording.
- Summary, description and links of Jira work items you open or move through a workflow that uses the Claim Check validator.

The text is checked in memory and is not stored.

## What the app stores
It stores the following in Forge storage, which Atlassian hosts for your site:
- For each checked page: its title, a fingerprint of the text, the number of flags and the time of the check.
- The product type a user picked for a page or work item, if any.
- Sign-offs, plus up to 20 earlier ones per page or work item: the reviewer's Atlassian account ID, the time, the note they typed, the text fingerprint and the flag counts.
- App settings: which rule packs are on, team phrases, and the account IDs of people allowed to sign off.

The app stores account IDs only. Names and profile pictures are fetched from Atlassian each time they are shown, and are not stored.

## Who can see it
People on your site who can see the page or work item see its Claim Check results and sign-off history. The developer does not receive this data.

## Deleting data
Uninstalling the app removes its access to your site. Atlassian deletes the app's stored data under its Forge data retention rules. To ask for something to be deleted sooner, contact us below.

## Contact
Open an issue at https://github.com/bitjaru/claim-check/issues
