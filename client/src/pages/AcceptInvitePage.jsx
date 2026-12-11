import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Building2, CheckCircle2, AlertCircle } from 'lucide-react';
import { invitationAPI } from '../api/endpoints';
import { getErrorMessage } from '../api/axios';
import { useAuth } from '../context/AuthContext';
import { useWorkspace } from '../context/WorkspaceContext';
import { useToast } from '../context/ToastContext';
import { LoadingSpinner } from '../components/common/LoadingSpinner';

export function AcceptInvitePage() {
  const { token } = useParams();
  const navigate = useNavigate();
  const { isAuthenticated } = useAuth();
  const { refreshWorkspaces, selectWorkspace } = useWorkspace();
  const toast = useToast();

  const [invitation, setInvitation] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [accepting, setAccepting] = useState(false);

  useEffect(() => {
    const loadInvite = async () => {
      try {
        const { data } = await invitationAPI.verify(token);
        setInvitation(data.invitation);
      } catch (err) {
        setError(getErrorMessage(err, 'Invalid or expired invitation link'));
      } finally {
        setLoading(false);
      }
    };
    loadInvite();
  }, [token]);

  const handleAccept = async () => {
    setAccepting(true);
    try {
      const { data } = await invitationAPI.accept(token);
      await refreshWorkspaces();
      if (data.workspaceId) {
        selectWorkspace(data.workspaceId);
      }
      toast.success(data.message || 'Joined workspace!');
      navigate('/dashboard');
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not accept invitation'));
    } finally {
      setAccepting(false);
    }
  };

  if (loading) return <LoadingSpinner fullScreen label="Verifying invitation..." />;

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4 dark:bg-slate-950">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm dark:border-slate-800 dark:bg-slate-900">
        {error ? (
          <>
            <AlertCircle className="mx-auto h-12 w-12 text-rose-500" />
            <h1 className="mt-4 text-xl font-bold">Invitation Unavailable</h1>
            <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">{error}</p>
            <Link
              to="/dashboard"
              className="mt-6 inline-block rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700"
            >
              Go to Dashboard
            </Link>
          </>
        ) : (
          <>
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600 dark:bg-indigo-950 dark:text-indigo-400">
              <Building2 className="h-6 w-6" />
            </div>
            <h1 className="mt-4 text-xl font-bold">Workspace Invitation</h1>
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
              <strong>{invitation?.invitedBy?.name}</strong> invited you to join{' '}
              <strong>{invitation?.workspace?.name}</strong> as a{' '}
              <span className="font-semibold text-indigo-600">{invitation?.role}</span>.
            </p>
            {isAuthenticated ? (
              <button
                onClick={handleAccept}
                disabled={accepting}
                className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
              >
                <CheckCircle2 className="h-4 w-4" />
                {accepting ? 'Joining...' : 'Accept & Join Workspace'}
              </button>
            ) : (
              <div className="mt-6 space-y-3">
                <p className="text-xs text-slate-500">
                  Please sign in or create an account to accept this invitation.
                </p>
                <div className="flex gap-3">
                  <Link
                    to="/login"
                    state={{ from: { pathname: `/invite/${token}` } }}
                    className="flex-1 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700"
                  >
                    Sign In
                  </Link>
                  <Link
                    to="/register"
                    state={{ from: { pathname: `/invite/${token}` } }}
                    className="flex-1 rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200"
                  >
                    Register
                  </Link>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
