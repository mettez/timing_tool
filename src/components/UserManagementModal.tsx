import { useEffect, useMemo, useState } from 'react';
import {
  collection,
  doc,
  onSnapshot,
  Timestamp,
  updateDoc,
} from 'firebase/firestore';
import {
  AlertCircle,
  Loader2,
  Search,
  Shield,
  User as UserIcon,
  Users,
  X,
} from 'lucide-react';
import { db } from '../firebase';
import { useAuth } from '../contexts/useAuth';
import type { UserProfile, UserRole } from '../types';
import { getFirebaseErrorMessage } from '../utils/firebaseErrors';

interface UserManagementModalProps {
  isOpen: boolean;
  onClose: () => void;
}

function parseTimestamp(value: unknown): Date | null {
  if (value instanceof Timestamp) return value.toDate();
  if (value instanceof Date) return value;
  if (typeof value === 'string' || typeof value === 'number') {
    const parsed = new Date(value);
    return Number.isNaN(parsed.getTime()) ? null : parsed;
  }
  return null;
}

export default function UserManagementModal({
  isOpen,
  onClose,
}: UserManagementModalProps) {
  const { user: currentUser, isAdmin } = useAuth();
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [updatingUid, setUpdatingUid] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    if (!isOpen || !isAdmin || !db) return;

    setLoading(true);
    setError(null);

    const unsubscribe = onSnapshot(
      collection(db, 'users'),
      (snapshot) => {
        const list: UserProfile[] = snapshot.docs.map((docSnap) => {
          const data = docSnap.data();
          return {
            uid: docSnap.id,
            email: typeof data.email === 'string' ? data.email : '',
            name: typeof data.name === 'string' ? data.name : '',
            organization:
              typeof data.organization === 'string' ? data.organization : '',
            role: data.role === 'admin' ? 'admin' : 'huurder',
            createdAt: parseTimestamp(data.createdAt),
          };
        });

        list.sort((a, b) => {
          const timeA = a.createdAt ? a.createdAt.getTime() : 0;
          const timeB = b.createdAt ? b.createdAt.getTime() : 0;
          return timeB - timeA;
        });

        setUsers(list);
        setLoading(false);
      },
      (err) => {
        console.error('Fout bij laden gebruikerslijst:', err);
        setError(getFirebaseErrorMessage(err));
        setLoading(false);
      }
    );

    return () => unsubscribe();
  }, [isOpen, isAdmin]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  const filteredUsers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return users;
    return users.filter(
      (u) =>
        u.name.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        (u.organization ?? '').toLowerCase().includes(q)
    );
  }, [users, searchQuery]);

  const handleToggleRole = async (targetUser: UserProfile) => {
    if (!db || !isAdmin) return;
    if (targetUser.uid === currentUser?.uid) return;

    const nextRole: UserRole =
      targetUser.role === 'admin' ? 'huurder' : 'admin';

    setUpdatingUid(targetUser.uid);
    setError(null);
    try {
      await updateDoc(doc(db, 'users', targetUser.uid), {
        role: nextRole,
      });
    } catch (err) {
      setError(getFirebaseErrorMessage(err));
    } finally {
      setUpdatingUid(null);
    }
  };

  if (!isOpen || !isAdmin) {
    return null;
  }

  const adminCount = users.filter((u) => u.role === 'admin').length;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-[1px]"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="user-management-title"
    >
      <div
        className="bg-white rounded-xl shadow-xl border border-slate-200 w-full max-w-3xl max-h-[85vh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center">
              <Users className="w-5 h-5" />
            </div>
            <div>
              <h2
                id="user-management-title"
                className="text-lg font-semibold text-slate-900"
              >
                Gebruikersbeheer
              </h2>
              <p className="text-xs text-slate-500">
                {users.length} geregistreerde gebruiker{users.length === 1 ? '' : 's'} ·{' '}
                {adminCount} beheerder{adminCount === 1 ? '' : 's'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Sluiten"
            className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-lg transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="px-6 py-3 border-b border-slate-100 bg-slate-50/60">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Zoek op naam, e-mailadres of organisatie..."
              className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
            />
          </div>
        </div>

        <div className="p-6 overflow-y-auto flex-1 space-y-4">
          {error && (
            <div
              role="alert"
              className="flex items-start gap-2.5 p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-sm"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {loading ? (
            <div className="flex items-center justify-center py-12 text-slate-500 gap-2">
              <Loader2 className="w-5 h-5 animate-spin" />
              <span className="text-sm">Gebruikers laden...</span>
            </div>
          ) : filteredUsers.length === 0 ? (
            <div className="text-center py-10 text-sm text-slate-500">
              {searchQuery
                ? 'Geen gebruikers gevonden voor deze zoekopdracht.'
                : 'Er zijn nog geen gebruikers geregistreerd.'}
            </div>
          ) : (
            <div className="divide-y divide-slate-200 border border-slate-200 rounded-lg overflow-hidden">
              {filteredUsers.map((u) => {
                const isSelf = u.uid === currentUser?.uid;
                const isRowUpdating = updatingUid === u.uid;

                return (
                  <div
                    key={u.uid}
                    className="p-4 bg-white flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50/70 transition-colors"
                  >
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-medium text-slate-900 text-sm truncate">
                          {u.name || 'Onbekende gebruiker'}
                        </span>
                        {isSelf && (
                          <span className="text-[11px] font-medium px-1.5 py-0.5 rounded bg-blue-50 text-blue-700 border border-blue-200">
                            Jij
                          </span>
                        )}
                        <span
                          className={`inline-flex items-center gap-1 text-xs font-semibold px-2 py-0.5 rounded-full ${
                            u.role === 'admin'
                              ? 'bg-indigo-100 text-indigo-800'
                              : 'bg-slate-100 text-slate-700'
                          }`}
                        >
                          {u.role === 'admin' ? (
                            <>
                              <Shield className="w-3 h-3" />
                              Beheerder
                            </>
                          ) : (
                            <>
                              <UserIcon className="w-3 h-3" />
                              Huurder
                            </>
                          )}
                        </span>
                      </div>

                      <p className="text-xs text-slate-600 truncate">{u.email}</p>

                      <div className="flex items-center gap-2 text-xs text-slate-400 flex-wrap">
                        {u.organization && <span>{u.organization}</span>}
                        {u.organization && u.createdAt && <span>·</span>}
                        {u.createdAt && (
                          <span>
                            Geregistreerd op{' '}
                            {u.createdAt.toLocaleDateString('nl-BE', {
                              day: '2-digit',
                              month: '2-digit',
                              year: 'numeric',
                            })}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="shrink-0">
                      <button
                        type="button"
                        disabled={isSelf || isRowUpdating}
                        onClick={() => handleToggleRole(u)}
                        title={
                          isSelf
                            ? 'Je kunt je eigen beheerdersrol niet wijzigen'
                            : undefined
                        }
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors ${
                          isSelf
                            ? 'bg-slate-50 text-slate-400 border-slate-200 cursor-not-allowed'
                            : u.role === 'admin'
                              ? 'bg-white hover:bg-amber-50 text-amber-700 border-amber-300'
                              : 'bg-indigo-600 hover:bg-indigo-700 text-white border-indigo-600'
                        }`}
                      >
                        {isRowUpdating && (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        )}
                        {u.role === 'admin' ? 'Maak huurder' : 'Maak beheerder'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="px-6 py-3 border-t border-slate-200 bg-slate-50 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 text-sm font-medium text-slate-700 bg-white hover:bg-slate-100 border border-slate-300 rounded-lg transition-colors"
          >
            Sluiten
          </button>
        </div>
      </div>
    </div>
  );
}
