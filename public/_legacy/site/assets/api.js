/* VoltGuard API boundary (Website A). Nothing here talks to a real backend yet.
   INTEGRATION POINTS (replace when services exist; keep the function signatures):
   - submitEnquiry(payload): POST to your form/email endpoint or API (HTTPS). Must resolve only on confirmed receipt.
   - Auth (login, signup, reset, logout): use a managed auth provider. Never store passwords or tokens in localStorage.
   - Devices / logs / tickets: authenticated API returning ONLY the signed-in customer's records (server-side isolation). */
window.VGApi = {
  configured: false,
  submitEnquiry: function (payload) {
    return Promise.reject(new Error('NOT_CONFIGURED'));
  }
};
