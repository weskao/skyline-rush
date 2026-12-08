import { createUserWithEmailAndPassword, getAuth } from 'firebase/auth';

// The exact Vite dependency shared with the app. Test identities must never
// connect to the real provider when this fixture runs.
export async function createLocalCloudTestAccount(email) {
  const auth = getAuth();
  if (!auth.emulatorConfig || !['127.0.0.1', 'localhost'].includes(auth.emulatorConfig.host))
    throw Error('The responsive cloud check must use the local Auth emulator');
  await createUserWithEmailAndPassword(auth, email, 'test-only-passphrase');
}
