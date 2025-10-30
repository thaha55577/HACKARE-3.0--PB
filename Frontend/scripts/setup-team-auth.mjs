import { initializeApp } from 'firebase/app';
import { getAuth, createUserWithEmailAndPassword } from 'firebase/auth';
import { getDatabase, ref, get } from 'firebase/database';

const firebaseConfig = {
  apiKey: "AIzaSyDq2QsDAdrtIAO-PfRD-YJWcCut8I0hhTw",
  authDomain: "hackare-edb2b.firebaseapp.com",
  databaseURL: "https://hackare-edb2b-default-rtdb.firebaseio.com/",
  projectId: "hackare-edb2b",
  storageBucket: "hackare-edb2b.appspot.com",
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const database = getDatabase(app);

async function run() {
  // First, get all teams from the database
  const teamsRef = ref(database, 'teams');
  const snapshot = await get(teamsRef);
  const teams = snapshot.val();

  console.log(`Found ${Object.keys(teams).length} teams in database. Creating auth accounts...`);

  let created = 0;
  for (const [teamNumber, team] of Object.entries(teams)) {
    try {
      const email = `${teamNumber.toLowerCase().replace(/\s+/g, '')}@hackare.team`;
      const password = `Hackare@${teamNumber}`;

      await createUserWithEmailAndPassword(auth, email, password);
      created++;
      console.log(`Created account for team ${teamNumber} (${email})`);
    } catch (err) {
      if (err.code === 'auth/email-already-in-use') {
        console.log(`Account already exists for team ${teamNumber}`);
      } else {
        console.error(`Error creating account for team ${teamNumber}:`, err);
      }
    }
  }

  console.log(`\nFinished! Created ${created} new team accounts.`);
  console.log('\nTeam login credentials:');
  console.log('------------------------');
  for (const teamNumber of Object.keys(teams)) {
    console.log(`Team ${teamNumber}:`);
    console.log(`  Username: ${teamNumber}`);
    console.log(`  Password: Hackare@${teamNumber}`);
    console.log('------------------------');
  }
}

run().catch(err => {
  console.error('Setup failed:', err);
  process.exit(1);
});