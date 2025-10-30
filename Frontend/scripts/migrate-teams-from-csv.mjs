import { initializeApp } from 'firebase/app';
import { getDatabase, ref, set } from 'firebase/database';
import fs from 'fs/promises';
import Papa from 'papaparse';

// Firebase client config copied from src/lib/firebase.ts
const firebaseConfig = {
  apiKey: "AIzaSyDq2QsDAdrtIAO-PfRD-YJWcCut8I0hhTw",
  authDomain: "hackare-edb2b.firebaseapp.com",
  databaseURL: "https://hackare-edb2b-default-rtdb.firebaseio.com/",
  projectId: "hackare-edb2b",
  storageBucket: "hackare-edb2b.appspot.com",
};

const app = initializeApp(firebaseConfig);
const database = getDatabase(app);

async function run() {
  const csvPath = '/Users/shaikthaha/Downloads/HackARE-3.0-Team-Details (6).csv';
  console.log('Reading CSV:', csvPath);
  const content = await fs.readFile(csvPath, 'utf8');

  const parsed = Papa.parse(content, { header: true, skipEmptyLines: true });
  if (parsed.errors.length) {
    console.error('CSV parse errors:', parsed.errors.slice(0, 5));
  }

  const teamsMap = {};
  for (const row of parsed.data) {
    if (!row['Team Number']) continue;
    const teamNumber = String(row['Team Number']).trim();
    if (teamsMap[teamNumber]) continue; // keep first occurrence

    const rawName = row['Name'];
    const firstName = rawName ? String(rawName).trim().split(/\s+/)[0] : '';

    teamsMap[teamNumber] = {
      teamNumber: teamNumber,
      teamName: row['Team Name'] || '',
      regNumber: row['Register Number'] ?? row['Reg Number'] ?? '',
      name: firstName || (row['Name'] ?? ''),
      residenceType: row['Residence Type'] ?? '',
      phoneNumber: row['Phone Number'] ?? '',
      hostelName: row['Hostel Name'] ?? '',
      roomNumber: row['Room Number'] ?? '',
      wardenName: row['Warden Name'] ?? '',
      wardenPhone: row['Warden Phone'] ?? '',
    };
  }

  const entries = Object.values(teamsMap);
  console.log(`Found ${entries.length} unique teams in CSV. Updating database...`);

  let updated = 0;
  for (const team of entries) {
    try {
      await set(ref(database, `teams/${team.teamNumber}`), team);
      updated++;
      if (updated % 20 === 0) console.log(`Updated ${updated}/${entries.length} teams...`);
    } catch (err) {
      console.error('Error updating team', team.teamNumber, err);
    }
  }

  console.log(`Finished. Updated ${updated} teams.`);
}

run().catch(err => {
  console.error('Migration failed:', err);
  process.exit(1);
});
