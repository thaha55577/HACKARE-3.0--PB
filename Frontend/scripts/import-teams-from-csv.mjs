import { initializeApp, cert } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getDatabase } from 'firebase-admin/database';
import fs from 'fs/promises';
import path from 'path';
import Papa from 'papaparse';

// Path to your service account key
const serviceAccountPath = path.resolve(__dirname, 'serviceAccountKey.json');
const serviceAccount = JSON.parse(await fs.readFile(serviceAccountPath, 'utf8'));

// Initialize Firebase Admin
initializeApp({
  credential: cert(serviceAccount),
  databaseURL: 'https://hackare-edb2b-default-rtdb.firebaseio.com/',
});

const auth = getAuth();
const db = getDatabase();

const csvPath = path.resolve('/Users/shaikthaha/Downloads/Untitled spreadsheet - Sheet1.csv');
const csvContent = await fs.readFile(csvPath, 'utf8');
const parsed = Papa.parse(csvContent, { header: true, skipEmptyLines: true });

for (const row of parsed.data) {
  const teamNumber = String(row['Team Number']).trim();
  const teamName = String(row['Team Name']).trim();
  const password = String(row['password']).trim();
  const email = `${teamName.toLowerCase().replace(/\s+/g, '')}@hackare.team`;

  // Create or update user in Firebase Auth
  try {
    let user;
    try {
      user = await auth.getUserByEmail(email);
      await auth.updateUser(user.uid, { password });
      console.log(`Updated password for ${teamName}`);
    } catch (e) {
      if (e.code === 'auth/user-not-found') {
        user = await auth.createUser({ email, password, displayName: teamName });
        console.log(`Created user for ${teamName}`);
      } else {
        throw e;
      }
    }
  } catch (err) {
    console.error(`Error for team ${teamName}:`, err.message);
  }

  // Store team info in Realtime Database
  try {
    await db.ref(`teams/${teamNumber}`).set({
      teamNumber,
      teamName,
      email,
      password,
    });
    console.log(`Stored team info for ${teamName}`);
  } catch (err) {
    console.error(`DB error for team ${teamName}:`, err.message);
  }
}

console.log('All teams processed.');
