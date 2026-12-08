import { initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getFirestore, Timestamp } from "firebase-admin/firestore";
initializeApp({ projectId: "voltguard-9e76b" });
const auth = getAuth(), db = getFirestore(), now = Timestamp.now();
const PW = "Demo@12345", ORG = "demo-org";
const people = [
  { email: "admin@demo.voltguard.in",    name: "Demo Admin",    role: "Admin" },
  { email: "manager@demo.voltguard.in",  name: "Demo Manager",  role: "Manager" },
  { email: "operator@demo.voltguard.in", name: "Demo Operator", role: "Operator" },
  { email: "customer@demo.voltguard.in", name: "Demo Customer", role: null },
];
await db.doc(`orgs/${ORG}`).set({ name: "Demo Forest Department", type: "Forest department",
  settings: { syncThresholdH: 72, offlineDays: 7, lowBattery: 20 }, firmware: { current: "1.4.2", releasedAt: now } });
await db.doc(`orgs/${ORG}/teams/north`).set({ name: "North Range", short: "N", color: "#d6a65e", order: 1 });
await db.doc(`orgs/${ORG}/sites/site1`).set({ name: "North Gate", team: "north", x: 300, y: 200 });
for (const p of people) {
  let u;
  try { u = await auth.getUserByEmail(p.email); await auth.updateUser(u.uid, { password: PW }); }
  catch { u = await auth.createUser({ email: p.email, password: PW, displayName: p.name, emailVerified: true }); }
  await db.doc(`users/${u.uid}`).set({ name: p.name, email: p.email, phone: "", createdAt: now,
    accountType: p.role ? "organisation" : "personal", orgId: p.role ? ORG : null,
    prefs: { emailAlerts: true, weeklySummary: false, units: "raw" } });
  if (p.role) await db.doc(`orgs/${ORG}/members/${u.uid}`).set({ name: p.name, email: p.email, role: p.role,
    team: "North Range", status: "Active", joinedAt: now, lastActiveAt: now });
  console.log("ok", p.email, p.role || "personal");
}
