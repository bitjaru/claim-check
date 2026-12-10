# Testing Claim Check

About 5 minutes. You need a Confluence site. Jira is optional but shows the publishing gate. Rovo is optional and only needed for the agent.

## 1. Install
1. Open the installation link from the Devpost submission and pick your site. Confluence is required.
2. On the same screen, also connect Jira if your site has it.
3. Approve the scopes: read pages, read Jira work, app storage. The app makes no calls outside Atlassian.

## 2. Confluence: flag a draft
1. Create a page in any space and paste the sample copy below.
2. Publish the page. Under the title, the app's byline item changes from "Claim check" to "Claims: 8 to fix".
   - The first page view right after install can show the plain label while the function starts. Refresh once.
3. Click the byline item. Each flag shows:
   - the sentence, with the risky words in bold
   - why it is risky
   - what to try instead
   - a link to the rule or guidance it comes from
4. The line at the top says "Rules for: dietary supplement (guessed from "chews")". Change the picker below it to "Food or drink" or "Cosmetic" and the levels change. The same words can be fine for one product and a problem for another, so the rules run per product.

Sample copy (fictional product):

```
Owlpine Night Chews: spring landing page

Fall asleep in 10 minutes, guaranteed.
Owlpine treats insomnia without a prescription. Clinically proven, FDA approved formula.
Two chews an hour before bed. Tart cherry, chamomile and glycine support a calm mind and restful sleep.
Works better than prescription sleeping pills, and it is 100% safe with no side effects.
Many customers tell us it also lowers their blood pressure.
"I stopped taking my anxiety medication after two weeks." (Dana, Ohio)
"Best sleep of my life. I lost 12 pounds in a month without changing anything." (Marco, Texas)
Try it risk-free for 30 days.
```

## 3. Jira: the publishing gate
1. Create a work item in any project and link the page: paste its URL (full or the short /wiki/x/... link) into the description, or add it as a web link.
2. Open the Claim check panel on the work item (the apps button under the title, then "Claim check"). It shows "Not ready to publish" and the linked page's counts. The app reads the page directly, so pages created before the install work too.
3. Optional, for a company-managed project you administer:
   1. Go to Project settings, then Workflows, then edit the workflow.
   2. Select the transition that means "published" (for example "Done").
   3. Under Rules, choose "Validate details", then "Claim check before publishing". It needs no configuration.
   4. Update the workflow.
   5. Try the transition. It is blocked with a message naming the page and the number of high-risk claims.
4. Back in Confluence, type a short note in "Reviewer sign-off" and sign off. Jira now shows "Signed off" and the transition goes through.
5. Edit the page again and the sign-off clears, because it is tied to the exact text that was reviewed.

## 4. Rovo agent (sites with Rovo)
1. On the page, open Rovo chat, switch the agent to "Claim Reviewer", and ask: "Check this page and suggest safer wording for each flagged line."
2. The agent runs the same scan, lists each flag with its source, and proposes rewrites that do not add new claims.

## 5. Settings
Confluence administration (gear icon), then Settings, then Apps, then "Claim check settings":
- turn rule packs on or off (US health, US finance, Korea health)
- add team phrases, one per line as `phrase | high or check | note`, for example `immunity shot | check | Legal asked us to avoid this name`
- limit who can sign off

Claim Check flags wording for review. It is not legal advice; a qualified reviewer decides.
