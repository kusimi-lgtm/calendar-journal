# Calendar Journal

A calendar-based journal in one page: day, month and year views, mood 1 to 5, daily tasks, KPI fields, monthly focus and targets, and yearly resolutions. Works on phone and desktop.

Data is saved in the browser first, then synced to your own Google Sheet through a small Apps Script. No data, URL or key is stored in this repository.

## Host on GitHub Pages

Settings > Pages > Deploy from a branch > `main` / root. The app is `index.html`.

## Connect your Google Sheet

1. Create a new Google Sheet. Open **Extensions > Apps Script**, delete the sample code and paste `apps-script/Code.gs`. Save.
2. Choose the function **setup** in the toolbar and press **Run**. Allow the permissions it asks for (it is your own script).
3. Open the **Execution log** and copy the line `Your journal key: ...`.
4. **Deploy > New deployment**, type **Web app**:
   - Execute as: **Me**
   - Who has access: **Anyone**

   Copy the Web app URL (it ends with `/exec`).
5. Open the journal, menu > **Sync and backup**, paste the URL and key, press **Connect**. Do the same on each device.

The Sheet gets four tabs: Journals, Entries, Goals and Deleted. You can read them, but edit entries in the app: the app rewrites these tabs on every sync.

## Security notes

- The Sheet stays private in your Drive. "Anyone" only means the script URL can be called without a Google sign-in; every call without the right key is refused.
- The URL and key are kept in each browser's local storage, never in this repo.
- If the key leaks, run **resetKey** in Apps Script and paste the new key on your devices.
- After changing `Code.gs`, use **Deploy > Manage deployments > Edit > New version** so the URL stays the same.
