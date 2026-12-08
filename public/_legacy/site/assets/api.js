/* VoltGuard API boundary (Website A). Enquiries are stored in Firestore (collection "enquiries");
   rules allow anyone to create one and nobody to read from the browser. Read them in the Firebase console. */
window.VGApi = window.VGApi || {};
window.VGApi.configured = true;
window.VGApi.submitEnquiry = function (payload) {
  if (!window.VGFire) return Promise.reject(new Error('NOT_CONFIGURED'));
  var doc = Object.assign({}, payload, { createdAt: new Date(), status: 'new', page: location.pathname });
  return window.VGFire.add('enquiries', doc).then(function () {});
};
