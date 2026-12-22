// The gate in front of every page (spec 2.9, 3.4). Signed out, it shows the sign-in screen. Signed in, it shows the page
// once the team's time has loaded, because every page takes its dates from it.
import type { ReactNode } from 'react';
import { BackendUnreachableError } from '../../api/client';
import { useMe } from '../../api/queries';
import { BackendDown } from '../../components/BackendDown';
import { SignInPage } from './SignInPage';
import { useSession } from './session';

export function SignInGate({ children }: { children: ReactNode }) {
  const session = useSession();
  if (!session) return <SignInPage />;
  return <SignedInGate>{children}</SignedInGate>;
}

function SignedInGate({ children }: { children: ReactNode }) {
  const me = useMe();
  if (me.data) return children;
  if (me.error instanceof BackendUnreachableError) return <BackendDown />;
  if (me.error) {
    return (
      <main className="signin">
        <section className="signin-panel">
          <p className="field-error" role="alert">
            {me.error.message}
          </p>
        </section>
      </main>
    );
  }
  return null;
}
