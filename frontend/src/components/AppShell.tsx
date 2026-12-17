import { Outlet } from 'react-router';
import { useBackendDown } from '../api/backendStatus';
import { useStages } from '../api/queries';
import { BackendDown } from './BackendDown';
import { Rail } from './Rail';

export function AppShell() {
  // The stage list is needed on most pages, and loading it here tells the shell whether the backend answers.
  useStages();
  const down = useBackendDown();
  return (
    <div className="app">
      <Rail />
      <main className="content">{down ? <BackendDown /> : <Outlet />}</main>
    </div>
  );
}
