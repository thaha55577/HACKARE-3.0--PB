import { initializeApp } from 'firebase/app';
import { getAuth, Auth } from 'firebase/auth';
import { getDatabase, Database } from 'firebase/database';
import { getStorage, FirebaseStorage } from 'firebase/storage';

const firebaseConfig = {
  apiKey: "AIzaSyDq2QsDAdrtIAO-PfRD-YJWcCut8I0hhTw",
  authDomain: "hackare-edb2b.firebaseapp.com",
  databaseURL: "https://hackare-edb2b-default-rtdb.firebaseio.com/",
  projectId: "hackare-edb2b",
  storageBucket: "hackare-edb2b.appspot.com",
};

const app = initializeApp(firebaseConfig);
export const auth: Auth = getAuth(app);
export const database: Database = getDatabase(app);
export const storage: FirebaseStorage = getStorage(app);
