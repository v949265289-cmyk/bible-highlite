self.addEventListener("push", event => {
  let payload = {};
  try {
    payload = event.data ? event.data.json() : {};
  } catch {
    payload = { body: event.data ? event.data.text() : "" };
  }
  if (!payload || typeof payload !== "object") payload = {};

  const isAnnouncement = payload.type === "announcement";
  const isPersonalEvent = payload.type === "personal-event";
  const isFamilyReading = payload.type === "child-reading";
  const isMissedReading = payload.type === "parent-missed-reading";
  const title = typeof payload.title === "string"
    ? payload.title
    : isAnnouncement ? "Bible Highlight announcement"
    : isPersonalEvent ? "Your event reminder"
    : isMissedReading ? "Bible reading not marked today"
    : "Bible reading reminder";
  const options = {
    body: typeof payload.body === "string"
      ? payload.body
      : isAnnouncement ? "A new announcement is available."
      : isPersonalEvent ? "Your saved event is coming up."
      : isFamilyReading ? "It's time for your daily Bible reading."
      : isMissedReading ? "A child's reading has not been marked yet."
      : "It's time for your daily Bible reading.",
    tag: isAnnouncement ? `bible-announcement-${payload.id || Date.now()}`
      : isPersonalEvent ? "bible-personal-event-reminder"
      : isFamilyReading ? "family-child-reading"
      : isMissedReading ? `family-missed-reading-${payload.childId || Date.now()}`
      : "daily-bible-reading",
    renotify: isAnnouncement || isPersonalEvent || isFamilyReading || isMissedReading,
    data: {
      url: new URL("./", self.registration.scope).href,
      clickTracking: isAnnouncement && payload.clickTracking && typeof payload.clickTracking === "object"
        ? payload.clickTracking
        : null
    }
  };
  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener("notificationclick", event => {
  event.notification.close();
  const notificationData = event.notification.data || {};
  const targetUrl = notificationData.url
    ? notificationData.url
    : new URL("./", self.registration.scope).href;
  event.waitUntil((async () => {
    const clickTracking = notificationData.clickTracking;
    const trackClick = (async () => {
      if (
        !clickTracking ||
        typeof clickTracking.url !== "string" ||
        typeof clickTracking.apiKey !== "string" ||
        typeof clickTracking.announcementId !== "string" ||
        typeof clickTracking.clickToken !== "string"
      ) return;
      try {
        const response = await fetch(clickTracking.url, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "apikey": clickTracking.apiKey
          },
          body: JSON.stringify({
            announcementId: clickTracking.announcementId,
            clickToken: clickTracking.clickToken
          })
        });
        if (!response.ok) throw new Error(`Click tracker returned HTTP ${response.status}`);
      } catch (error) {
        console.error("Announcement notification click could not be recorded:", error);
      }
    })();

    const openApp = (async () => {
      const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
      for (const client of windows) {
        if (new URL(client.url).origin === self.location.origin) {
          await client.focus();
          return;
        }
      }
      await self.clients.openWindow(targetUrl);
    })();
    await Promise.all([trackClick, openApp]);
  })());
});
