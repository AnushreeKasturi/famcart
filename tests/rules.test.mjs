// Security rules tests. Run with: npm run test:rules
// (starts the Firestore emulator, needs Java installed)
import { readFileSync } from 'node:fs';
import { after, before, beforeEach, describe, test } from 'node:test';
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
} from '@firebase/rules-unit-testing';
import {
  arrayRemove,
  arrayUnion,
  collection,
  doc,
  getDoc,
  getDocs,
  query,
  setDoc,
  updateDoc,
  deleteDoc,
  deleteField,
  where,
  writeBatch,
} from 'firebase/firestore';

let env;
const MOM = 'mom', DAD = 'dad', ME = 'me', STRANGER = 'stranger';

before(async () => {
  env = await initializeTestEnvironment({
    projectId: 'famcart-rules-test',
    firestore: { rules: readFileSync('firestore.rules', 'utf8'), host: '127.0.0.1', port: 8080 },
  });
});
after(async () => env?.cleanup());

const as = (uid) => env.authenticatedContext(uid, { email: `${uid}@example.com` }).firestore();

// Mirrors joinCircle() in src/lib/db.ts
const join = (uid, code = 'ABC234', id = 'c1') =>
  updateDoc(doc(as(uid), 'circles', id), { memberIds: arrayUnion(uid), joinCode: code });

// Mirrors removeMember() in src/lib/db.ts
function removeAndRotate(db, member, oldCode, newCode, uid = MOM, id = 'c1') {
  const b = writeBatch(db);
  b.delete(doc(db, 'invites', oldCode));
  b.set(doc(db, 'invites', newCode), { circleId: id, createdBy: uid });
  b.update(doc(db, 'circles', id), { memberIds: arrayRemove(member), inviteCode: newCode });
  return b.commit();
}

// Mirrors createCircle() in src/lib/db.ts
async function createCircle(db, uid, id = 'c1', code = 'ABC234') {
  const b = writeBatch(db);
  b.set(doc(db, 'circles', id), { name: 'Home', ownerId: uid, memberIds: [uid], inviteCode: code, createdAt: new Date() });
  b.set(doc(db, 'invites', code), { circleId: id, createdBy: uid });
  b.set(doc(db, 'circles', id, 'lists', 'l1'), { name: 'Groceries', createdBy: uid, createdAt: new Date() });
  await b.commit();
}

beforeEach(async () => {
  await env.clearFirestore();
});

describe('circles', () => {
  test('owner creates circle, invite and first list in one batch', async () => {
    await assertSucceeds(createCircle(as(MOM), MOM));
  });

  test('cannot create a circle on behalf of someone else', async () => {
    await assertFails(setDoc(doc(as(STRANGER), 'circles', 'x'), { name: 'X', ownerId: MOM, memberIds: [MOM], inviteCode: 'Q' }));
  });

  test('join with code, then read lists; stranger cannot read', async () => {
    await createCircle(as(MOM), MOM);
    const dad = as(DAD);
    await assertFails(getDoc(doc(dad, 'circles', 'c1')));
    const invite = await assertSucceeds(getDoc(doc(dad, 'invites', 'ABC234')));
    await assertSucceeds(join(DAD, 'ABC234', invite.data().circleId));
    await assertSucceeds(getDocs(collection(dad, 'circles', 'c1', 'lists')));
    await assertFails(getDocs(collection(as(STRANGER), 'circles', 'c1', 'lists')));
  });

  test('cannot join with only the circle id, or with a wrong code', async () => {
    await createCircle(as(MOM), MOM);
    await assertFails(updateDoc(doc(as(STRANGER), 'circles', 'c1'), { memberIds: arrayUnion(STRANGER) }));
    await assertFails(join(STRANGER, 'WRONG2'));
    await assertFails(updateDoc(doc(as(STRANGER), 'circles', 'c1'), { memberIds: arrayUnion(STRANGER), joinCode: null }));
    await assertFails(getDoc(doc(as(STRANGER), 'circles', 'c1')));
  });

  test('a removed member cannot rejoin once the code has changed', async () => {
    await createCircle(as(MOM), MOM);
    await join(DAD);
    await join(STRANGER);
    await assertSucceeds(removeAndRotate(as(MOM), STRANGER, 'ABC234', 'NEW345'));
    await assertFails(join(STRANGER, 'ABC234'));
    await assertFails(updateDoc(doc(as(STRANGER), 'circles', 'c1'), { memberIds: arrayUnion(STRANGER) }));
    const oldInvite = await getDoc(doc(as(STRANGER), 'invites', 'ABC234'));
    if (oldInvite.exists()) throw new Error('old invite code still works');
    // Someone given the new code can still join, and existing members stay.
    await assertSucceeds(join(ME, 'NEW345'));
    await assertSucceeds(getDoc(doc(as(DAD), 'circles', 'c1')));
  });

  test('non-owners cannot remove others even while changing the code', async () => {
    await createCircle(as(MOM), MOM);
    await join(DAD);
    await join(ME);
    await assertFails(removeAndRotate(as(DAD), ME, 'ABC234', 'NEW345', DAD));
  });

  test('invites cannot be listed', async () => {
    await createCircle(as(MOM), MOM);
    await assertFails(getDocs(collection(as(STRANGER), 'invites')));
  });

  test('joining cannot add other people or change the name', async () => {
    await createCircle(as(MOM), MOM);
    const dad = as(DAD);
    await assertFails(updateDoc(doc(dad, 'circles', 'c1'), { memberIds: arrayUnion(DAD, STRANGER), joinCode: 'ABC234' }));
    await assertFails(updateDoc(doc(dad, 'circles', 'c1'), { memberIds: arrayUnion(DAD), joinCode: 'ABC234', name: 'Hacked' }));
  });

  test('my circles query works for members only', async () => {
    await createCircle(as(MOM), MOM);
    const q = (db, uid) => getDocs(query(collection(db, 'circles'), where('memberIds', 'array-contains', uid)));
    const res = await assertSucceeds(q(as(MOM), MOM));
    if (res.size !== 1) throw new Error('expected 1 circle');
    // Querying for someone else's circles is rejected.
    await assertFails(q(as(STRANGER), MOM));
  });

  test('member can leave, but cannot remove others; owner can remove', async () => {
    await createCircle(as(MOM), MOM);
    await join(DAD);
    await join(ME);
    await assertFails(updateDoc(doc(as(DAD), 'circles', 'c1'), { memberIds: arrayRemove(ME) }));
    await assertFails(updateDoc(doc(as(DAD), 'circles', 'c1'), { memberIds: arrayRemove(MOM) }));
    await assertSucceeds(updateDoc(doc(as(DAD), 'circles', 'c1'), { memberIds: arrayRemove(DAD) }));
    await assertSucceeds(updateDoc(doc(as(MOM), 'circles', 'c1'), { memberIds: arrayRemove(ME) }));
    await assertFails(getDoc(doc(as(ME), 'circles', 'c1')));
  });

  test('owner cannot remove themselves or add members directly', async () => {
    await createCircle(as(MOM), MOM);
    await assertFails(updateDoc(doc(as(MOM), 'circles', 'c1'), { memberIds: arrayRemove(MOM) }));
    await assertFails(updateDoc(doc(as(MOM), 'circles', 'c1'), { memberIds: arrayUnion(STRANGER) }));
  });

  test('only owner renames, regenerates code, deletes', async () => {
    await createCircle(as(MOM), MOM);
    await join(DAD);
    await assertFails(updateDoc(doc(as(DAD), 'circles', 'c1'), { name: 'Dad' }));
    await assertSucceeds(updateDoc(doc(as(MOM), 'circles', 'c1'), { name: 'Our Home' }));

    const mom = as(MOM);
    const b = writeBatch(mom);
    b.delete(doc(mom, 'invites', 'ABC234'));
    b.set(doc(mom, 'invites', 'XYZ789'), { circleId: 'c1', createdBy: MOM });
    b.update(doc(mom, 'circles', 'c1'), { inviteCode: 'XYZ789' });
    await assertSucceeds(b.commit());

    await assertFails(deleteDoc(doc(as(DAD), 'circles', 'c1')));
    await assertSucceeds(deleteDoc(doc(as(MOM), 'circles', 'c1')));
  });

  test("cannot create an invite pointing at someone else's circle", async () => {
    await createCircle(as(MOM), MOM);
    await assertFails(setDoc(doc(as(STRANGER), 'invites', 'EVIL22'), { circleId: 'c1', createdBy: STRANGER }));
  });
});

describe('items', () => {
  const item = (uid) => ({
    name: 'Milk', qty: '2', note: '', addedBy: uid, addedAt: new Date(),
    checked: false, checkedBy: null, checkedAt: null,
  });

  test('members add and tick items; strangers cannot', async () => {
    await createCircle(as(MOM), MOM);
    await join(DAD);
    const ref = (db) => doc(db, 'circles', 'c1', 'lists', 'l1', 'items', 'i1');
    await assertSucceeds(setDoc(ref(as(MOM)), item(MOM)));
    await assertSucceeds(updateDoc(ref(as(DAD)), { checked: true, checkedBy: DAD, checkedAt: new Date() }));
    await assertFails(getDoc(ref(as(STRANGER))));
    await assertFails(updateDoc(ref(as(STRANGER)), { checked: false }));
    await assertFails(setDoc(doc(as(STRANGER), 'circles', 'c1', 'lists', 'l1', 'items', 'i2'), item(STRANGER)));
  });

  test('cannot add an item as someone else or rewrite who added it', async () => {
    await createCircle(as(MOM), MOM);
    await join(DAD);
    const ref = (db, id) => doc(db, 'circles', 'c1', 'lists', 'l1', 'items', id);
    await assertFails(setDoc(ref(as(DAD), 'i1'), item(MOM)));
    await setDoc(ref(as(MOM), 'i2'), item(MOM));
    await assertFails(updateDoc(ref(as(DAD), 'i2'), { addedBy: DAD }));
  });

  test('members can create, rename and delete lists', async () => {
    await createCircle(as(MOM), MOM);
    await join(DAD);
    const l = doc(as(DAD), 'circles', 'c1', 'lists', 'l2');
    await assertSucceeds(setDoc(l, { name: 'Party', createdBy: DAD, createdAt: new Date() }));
    await assertSucceeds(updateDoc(l, { name: 'Diwali party' }));
    await assertSucceeds(deleteDoc(l));
    await assertFails(setDoc(doc(as(STRANGER), 'circles', 'c1', 'lists', 'l3'), { name: 'x', createdBy: STRANGER }));
  });
});

describe('profiles', () => {
  const profile = (extra = {}) => ({ name: 'Mom', emoji: '👩', color: '#2F7D5B', updatedAt: new Date(), ...extra });
  const mine = (db = as(MOM)) => doc(db, 'users', MOM);

  test('write own profile only; signed-in users can fetch one by id', async () => {
    await assertSucceeds(setDoc(mine(), profile()));
    await assertFails(setDoc(doc(as(DAD), 'users', MOM), profile({ name: 'Not mom' })));
    await assertSucceeds(getDoc(mine(as(DAD))));
    await assertFails(getDoc(mine(env.unauthenticatedContext().firestore())));
  });

  test('nobody can list or search profiles', async () => {
    await setDoc(mine(), profile());
    await assertFails(getDocs(collection(as(STRANGER), 'users')));
    await assertFails(getDocs(query(collection(as(STRANGER), 'users'), where('name', '==', 'Mom'))));
    await assertFails(getDocs(query(collection(as(MOM), 'users'), where('name', '==', 'Mom'))));
  });

  test("profiles can't hold someone else's email or extra fields", async () => {
    await assertFails(setDoc(mine(), profile({ email: 'victim@example.com' })));
    await assertFails(setDoc(mine(), profile({ phone: '12345' })));
    await assertFails(setDoc(mine(), profile({ name: '' })));
    await assertFails(setDoc(mine(), profile({ emoji: 'x'.repeat(40) })));
  });

  test('older app versions can still save, and the stored email can be removed', async () => {
    // What the version on people's phones today writes.
    await assertSucceeds(setDoc(mine(), profile({ email: 'mom@example.com' }), { merge: true }));
    await assertSucceeds(setDoc(mine(), profile({ email: null }), { merge: true }));
    await assertSucceeds(setDoc(mine(), profile({ email: 'mom@example.com' }), { merge: true }));
    await assertSucceeds(updateDoc(mine(), { email: deleteField() }));
    const after = await getDoc(mine());
    if ('email' in after.data()) throw new Error('email still stored');
  });
});
