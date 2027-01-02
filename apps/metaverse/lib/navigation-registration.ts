export const navigationRegistration = `
if (location.origin === "https://metaverse.youthfinlab.com" && "serviceWorker" in navigator) {
  addEventListener("load", async () => {
    try {
      await navigator.serviceWorker.register("/finplay-navigation.js", { updateViaCache: "none" });
    } catch {
      // Browsers that restrict service workers keep native navigation.
    }
  }, { once: true });
}
`;
