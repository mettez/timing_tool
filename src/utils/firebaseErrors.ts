import { FirebaseError } from 'firebase/app';

export function getFirebaseErrorMessage(error: unknown): string {
  if (error instanceof FirebaseError) {
    switch (error.code) {
      case 'auth/invalid-credential':
      case 'auth/wrong-password':
      case 'auth/user-not-found':
        return 'Ongeldig e-mailadres of wachtwoord. Controleer je gegevens en probeer opnieuw.';
      case 'auth/email-already-in-use':
        return 'Er bestaat al een account met dit e-mailadres.';
      case 'auth/invalid-email':
        return 'Voer een geldig e-mailadres in.';
      case 'auth/weak-password':
        return 'Het wachtwoord is te zwak. Gebruik minstens 6 tekens.';
      case 'auth/too-many-requests':
        return 'Te veel mislukte pogingen. Wacht even en probeer het daarna opnieuw.';
      case 'auth/user-disabled':
        return 'Dit account is uitgeschakeld. Neem contact op met een beheerder.';
      case 'auth/network-request-failed':
        return 'Geen verbinding met de server. Controleer je internetverbinding.';
      case 'auth/operation-not-allowed':
        return 'Aanmelden met e-mail en wachtwoord is nog niet ingeschakeld in Firebase.';
      case 'permission-denied':
        return 'Onvoldoende rechten in Firestore om deze actie uit te voeren.';
      default:
        return `Er is een fout opgetreden (${error.code}). Probeer het opnieuw.`;
    }
  }

  if (error instanceof Error && error.message) {
    return error.message;
  }

  return 'Er is een onverwachte fout opgetreden. Probeer het opnieuw.';
}
