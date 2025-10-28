import { initializeApp, cert } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { readFile } from 'fs/promises';

// Initialize Firebase Admin with a service account
const serviceAccount = JSON.parse(
  await readFile(new URL('./serviceAccountKey.json', import.meta.url))
);

initializeApp({
  credential: cert(serviceAccount),
  databaseURL: "https://hackare-edb2b-default-rtdb.firebaseio.com"
});

const auth = getAuth();

// Function to create a team account
async function createTeamAccount(teamNumber) {
  const email = `${teamNumber.toLowerCase().replace(/\s+/g, '')}@hackare.team`;
  const password = `Hackare@${teamNumber}`;

  try {
    await auth.createUser({
      email: email,
      password: password,
      displayName: `Team ${teamNumber}`,
    });
    console.log(`Created account for Team ${teamNumber}`);
    console.log(`Email: ${email}`);
    console.log(`Password: ${password}`);
    console.log('------------------------');
  } catch (error) {
    if (error.code === 'auth/email-already-exists') {
      console.log(`Account already exists for Team ${teamNumber}`);
      // Update password for existing user
      try {
        const user = await auth.getUserByEmail(email);
        await auth.updateUser(user.uid, {
          password: password,
        });
        console.log(`Updated password for Team ${teamNumber}`);
        console.log(`Email: ${email}`);
        console.log(`Password: ${password}`);
        console.log('------------------------');
      } catch (updateError) {
        console.error(`Error updating Team ${teamNumber}:`, updateError);
      }
    } else {
      console.error(`Error creating Team ${teamNumber}:`, error);
    }
  }
}

// Create accounts for teams 1 through 50
async function createAllTeamAccounts() {
  for (let i = 1; i <= 50; i++) {
    await createTeamAccount(String(i));
  }
}

createAllTeamAccounts().then(() => {
  console.log('Finished creating/updating team accounts');
  process.exit(0);
}).catch(error => {
  console.error('Error:', error);
  process.exit(1);
});