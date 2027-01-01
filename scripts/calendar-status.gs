// Google Apps Script, not part of the site build. Tells the footer chat when
// Dries is busy, without sharing titles, guests or anything else.
//
// Setup, signed in to Google as the owner of the calendar:
//   1. https://script.new, replace everything with this file, save.
//   2. Project settings > show appsscript.json, and add to that file, so the
//      script can only read calendars:
//      "oauthScopes": ["https://www.googleapis.com/auth/calendar.readonly"]
//   3. Deploy > New deployment > type "Web app".
//      Execute as: Me. Who has access: Anyone.
//   4. Copy the web app URL (ends in /exec) to CALENDAR_STATUS_URL in
//      .env.local and in Netlify. Treat it as private.
function doGet() {
  const now = new Date();
  const tomorrow = new Date(now.getTime() + 24 * 60 * 60 * 1000);
  const busy = CalendarApp.getDefaultCalendar()
    .getEvents(now, tomorrow)
    // Same rule as the booking page: an event marked "Free" doesn't count, one
    // marked "Busy" and out of office do. Declined invitations don't.
    .filter((event) => event.getTransparency() === CalendarApp.EventTransparency.OPAQUE)
    .filter((event) => event.getMyStatus() !== CalendarApp.GuestStatus.NO)
    .map((event) => [event.getStartTime().getTime(), event.getEndTime().getTime()]);

  return ContentService.createTextOutput(JSON.stringify({ busy })).setMimeType(
    ContentService.MimeType.JSON,
  );
}
