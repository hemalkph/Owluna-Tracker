// Shows Owluna's care-request alerts and opens the Requests page when one is clicked.
// The notify Edge Function sends only a fixed title and body, never what she asked for.

self.addEventListener("push", (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch {
    // Not ours or malformed: fall back to the defaults below.
  }
  event.waitUntil(
    self.registration.showNotification(data.title || "Owluna", {
      body: data.body || "You have a new care request.",
      tag: "care-request",
    }),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  event.waitUntil(self.clients.openWindow("/requests"));
});
