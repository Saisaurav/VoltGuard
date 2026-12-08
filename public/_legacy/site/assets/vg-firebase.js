/* VoltGuard Firebase adapter -> window.VGFire
   Auth + Firestore via the Firebase compat SDK (loaded from Google's CDN on first use).
   Used by portal-api.js, portal.js, the fleet dashboard data layer (data.js) and src/lib/auth.ts.
   Storage (map images) loads lazily via upload()/fileURL()/removeFile().
   Reads convert Firestore Timestamps to milliseconds; every doc from get()/list() carries its id. */
(function () {
  'use strict';
  var VER = '10.14.1', BASE = 'https://www.gstatic.com/firebasejs/' + VER + '/';
  var cfg = window.VG_FIREBASE_CONFIG, ready = null, auth = null, db = null, storageReady = null, storage = null;
  // Local testing only: window.VG_FIREBASE_EMULATORS = { host: '127.0.0.1', auth: 9099, firestore: 8080, storage: 9199 }
  // is ignored unless the page itself is served from localhost, so it can never redirect production traffic.
  var emu = /^(localhost|127\.0\.0\.1)$/.test(location.hostname) ? window.VG_FIREBASE_EMULATORS || null : null;

  function notConfigured() { var e = new Error('NOT_CONFIGURED'); e.code = 'vg/not-configured'; return e; }
  function loadScript(src) {
    return new Promise(function (res, rej) {
      var s = document.createElement('script');
      s.src = src; s.onload = res; s.onerror = function () { rej(new Error('Could not load ' + src)); };
      document.head.appendChild(s);
    });
  }
  function boot() {
    if (ready) return ready;
    ready = new Promise(function (res, rej) {
      if (!cfg || !cfg.apiKey || /YOUR_/.test(cfg.apiKey + cfg.projectId)) return rej(notConfigured());
      res();
    }).then(function () {
      if (window.firebase && window.firebase.apps && window.firebase.apps.length) return;
      return loadScript(BASE + 'firebase-app-compat.js').then(function () {
        return Promise.all([loadScript(BASE + 'firebase-auth-compat.js'), loadScript(BASE + 'firebase-firestore-compat.js')]);
      });
    }).then(function () {
      var fb = window.firebase;
      if (!fb.apps.length) fb.initializeApp(cfg);
      auth = fb.auth(); db = fb.firestore();
      if (emu) { auth.useEmulator('http://' + emu.host + ':' + emu.auth); db.useEmulator(emu.host, emu.firestore); }
    });
    return ready;
  }

  /* Firebase Storage is only needed by the map editor, so its SDK loads on first use. */
  function bootStorage() {
    if (storageReady) return storageReady;
    storageReady = boot().then(function () {
      if (!cfg.storageBucket) { var e = new Error('NO_BUCKET'); e.code = 'vg/no-bucket'; throw e; }
      if (window.firebase.storage) return;
      return loadScript(BASE + 'firebase-storage-compat.js');
    }).then(function () { storage = window.firebase.storage(); if (emu) storage.useEmulator(emu.host, emu.storage); }).catch(function (e) { storageReady = null; throw e; });
    return storageReady;
  }

  /* ---------- value helpers ---------- */
  function conv(v) {                       // Timestamp -> ms, recursively
    if (v && typeof v.toMillis === 'function') return v.toMillis();
    if (Array.isArray(v)) return v.map(conv);
    if (v && typeof v === 'object' && v.constructor === Object) { var o = {}; Object.keys(v).forEach(function (k) { o[k] = conv(v[k]); }); return o; }
    return v;
  }
  function clean(v) {                      // Firestore rejects undefined
    if (Array.isArray(v)) return v.map(clean);
    if (v && typeof v === 'object' && v.constructor === Object) { var o = {}; Object.keys(v).forEach(function (k) { if (v[k] !== undefined) o[k] = clean(v[k]); }); return o; }
    return v;
  }
  function docOut(snap) { return snap.exists ? Object.assign({ id: snap.id }, conv(snap.data())) : null; }

  /* ---------- Firestore ---------- */
  var F = window.VGFire = {
    get: function (path) { return boot().then(function () { return db.doc(path).get(); }).then(docOut); },
    list: function (path, qfn) {
      return boot().then(function () { var q = db.collection(path); if (qfn) q = qfn(q) || q; return q.get(); })
        .then(function (snap) { return snap.docs.map(docOut); });
    },
    set: function (path, data, merge) { return boot().then(function () { return db.doc(path).set(clean(data), merge ? { merge: true } : {}); }); },
    add: function (path, data) { return boot().then(function () { return db.collection(path).add(clean(data)); }).then(function (r) { return r.id; }); },
    update: function (path, patch) { return boot().then(function () { return db.doc(path).update(clean(patch)); }); },
    remove: function (path) { return boot().then(function () { return db.doc(path).delete(); }); },
    since: function (ms) { return window.firebase.firestore.Timestamp.fromMillis(ms); },
    /* Sentinels for use inside set/update/batch data. */
    inc: function (n) { return window.firebase.firestore.FieldValue.increment(n); },
    serverTime: function () { return window.firebase.firestore.FieldValue.serverTimestamp(); },
    /* Atomic multi-document write. ops: [{ op: 'set'|'update'|'delete', path, data, merge }].
       Max 500 operations (Firestore limit); callers chunk larger jobs. */
    batch: function (ops) {
      return boot().then(function () {
        if (!ops || !ops.length) return;
        if (ops.length > 500) throw new Error('A batch can contain at most 500 writes.');
        var b = db.batch();
        ops.forEach(function (o) {
          var ref = db.doc(o.path);
          if (o.op === 'delete') b.delete(ref);
          else if (o.op === 'update') b.update(ref, clean(o.data));
          else b.set(ref, clean(o.data), o.merge ? { merge: true } : {});
        });
        return b.commit();
      });
    },

    /* ---------- Storage ---------- */
    /* Uploads a File/Blob. onProgress(fraction 0..1) is optional. Resolves { path, size, contentType }. */
    upload: function (path, file, meta, onProgress) {
      return bootStorage().then(function () {
        return new Promise(function (res, rej) {
          var task = storage.ref(path).put(file, meta || { contentType: file.type });
          task.on('state_changed', function (snap) {
            if (onProgress && snap.totalBytes) onProgress(snap.bytesTransferred / snap.totalBytes);
          }, rej, function () { res({ path: path, size: task.snapshot.totalBytes, contentType: (task.snapshot.metadata || {}).contentType || file.type }); });
        });
      });
    },
    /* Signed download URL for an object the signed-in user may read (Storage rules apply). */
    fileURL: function (path) { return bootStorage().then(function () { return storage.ref(path).getDownloadURL(); }); },
    /* Deletes an object; an already-missing object counts as success. */
    removeFile: function (path) {
      return bootStorage().then(function () { return storage.ref(path).delete(); })
        .catch(function (e) { if (e && e.code === 'storage/object-not-found') return; throw e; });
    },

    /* ---------- Auth ---------- */
    user: function () {
      return boot().then(function () {
        return new Promise(function (res) { var off = auth.onAuthStateChanged(function (u) { off(); res(u); }); });
      });
    },
    signIn: function (email, pw, remember) {
      return boot().then(function () {
        var P = window.firebase.auth.Auth.Persistence;
        return auth.setPersistence(remember ? P.LOCAL : P.SESSION);
      }).then(function () { return auth.signInWithEmailAndPassword(email, pw); }).then(function (c) { return c.user; });
    },
    signUp: function (name, email, pw) {
      return boot().then(function () { return auth.createUserWithEmailAndPassword(email, pw); }).then(function (c) {
        return c.user.updateProfile({ displayName: name }).then(function () { return c.user; });
      });
    },
    signInWithGoogle: function () {
      return boot().then(function () { return auth.signInWithPopup(new window.firebase.auth.GoogleAuthProvider()); }).then(function (c) { return c.user; });
    },
    signOut: function () { return boot().then(function () { return auth.signOut(); }); },
    resetPassword: function (email) { return boot().then(function () { return auth.sendPasswordResetEmail(email); }); },
    changePassword: function (current, next) {
      return boot().then(function () {
        var u = auth.currentUser; if (!u) throw { code: 'auth/requires-recent-login' };
        var cred = window.firebase.auth.EmailAuthProvider.credential(u.email, current);
        return u.reauthenticateWithCredential(cred).then(function () { return u.updatePassword(next); });
      });
    },

    /* Creates users/{uid} on first login and applies a pending invites/{email} (joins the organisation). */
    ensureProfile: function (u, extra) {
      var email = (u.email || '').toLowerCase(), path = 'users/' + u.uid;
      return F.get(path).then(function (p) {
        if (p) return p;
        var doc = { name: (extra && extra.name) || u.displayName || '', email: email, phone: '', accountType: 'personal', orgId: null,
          createdAt: new Date(), prefs: { emailAlerts: true, weeklySummary: false, units: 'raw' } };
        return F.set(path, doc).then(function () { return F.get(path); });
      }).then(function (profile) {
        if (!email) return profile;
        return F.get('invites/' + email).catch(function () { return null; }).then(function (inv) {
          if (!inv || !inv.orgId || profile.orgId === inv.orgId) return profile;
          var name = profile.name || inv.name || email;
          return F.set('orgs/' + inv.orgId + '/members/' + u.uid, { name: name, email: email, role: inv.role || 'Operator', team: inv.team || '',
              status: 'Active', joinedAt: new Date(), lastActiveAt: new Date() })
            .then(function () { return F.set(path, { orgId: inv.orgId, accountType: 'organisation' }, true); })
            .then(function () { return F.remove('invites/' + email).catch(function () {}); })
            .then(function () { return F.get(path); });
        }).catch(function () { return profile; });   // an invite problem must never block login
      });
    },
    /* Sends the user to the right place after login. */
    homeFor: function (profile) { return profile && profile.orgId ? '/dashboard' : '/account'; },
    /* Redirects to /login when signed out; otherwise resolves { user, profile }. */
    requireUser: function () {
      return F.user().then(function (u) {
        if (!u) { location.replace('/login?next=' + encodeURIComponent(location.pathname + location.search)); return new Promise(function () {}); }
        return F.ensureProfile(u).then(function (profile) { return { user: u, profile: profile }; });
      });
    },

    message: function (e) {
      var c = (e && e.code) || (e && e.message) || '';
      var m = {
        'vg/not-configured': 'Sign-in is not connected yet. Add your Firebase keys to firebase-config.js.',
        NOT_CONFIGURED: 'Sign-in is not connected yet. Add your Firebase keys to firebase-config.js.',
        'auth/invalid-email': 'That email address does not look right.',
        'auth/user-not-found': 'Email or password is incorrect.',
        'auth/wrong-password': 'Email or password is incorrect.',
        'auth/invalid-credential': 'Email or password is incorrect.',
        'auth/invalid-login-credentials': 'Email or password is incorrect.',
        'auth/email-already-in-use': 'An account with this email already exists. Try logging in.',
        'auth/weak-password': 'Choose a stronger password (at least 8 characters).',
        'auth/too-many-requests': 'Too many attempts. Wait a few minutes and try again.',
        'auth/network-request-failed': 'Network problem. Check your connection and try again.',
        'auth/popup-closed-by-user': 'Google sign-in was closed before it finished.',
        'auth/cancelled-popup-request': 'Google sign-in was cancelled.',
        'auth/popup-blocked': 'Your browser blocked the Google sign-in window. Allow pop-ups and try again.',
        'auth/unauthorized-domain': 'This website address is not authorised in Firebase yet (Authentication > Settings > Authorized domains).',
        'auth/requires-recent-login': 'Please log in again, then retry.',
        'permission-denied': 'You do not have permission to do that.',
        'unavailable': 'The service is temporarily unavailable. Try again shortly.',
        'failed-precondition': 'A database index is still being built. Try again in a few minutes.',
        'vg/no-bucket': 'File storage is not configured. Add storageBucket to firebase-config.js.',
        'storage/unauthorized': 'You do not have permission to upload or view this file.',
        'storage/unauthenticated': 'Please log in again, then retry.',
        'storage/quota-exceeded': 'The file storage quota has been reached. Ask an administrator to check the Firebase plan.',
        'storage/canceled': 'The upload was cancelled.',
        'storage/retry-limit-exceeded': 'The upload kept failing. Check your connection and try again.',
        'storage/object-not-found': 'The file could not be found. It may have been removed.',
        'storage/bucket-not-found': 'File storage is not set up for this Firebase project yet.',
        'storage/project-not-found': 'File storage is not set up for this Firebase project yet.',
        'storage/invalid-checksum': 'The file was corrupted during upload. Try again.'
      };
      return m[c] || m[String(c).replace(/^firestore\//, '')] || 'Something went wrong. Please try again.';
    }
  };
})();
