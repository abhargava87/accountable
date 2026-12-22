import { Outlet } from 'react-router';
import { useBackendDown } from '../api/backendStatus';
import { useStages } from '../api/queries';
import { BackendDown } from './BackendDown';
import { Rail } from './Rail';
import { TopBar } from './TopBar';

export function AppShell() {
  // The stage list is needed on most pages, and loading it here tells the shell whether the backend answers.
  useStages();
  const down = useBackendDown();
  // The top bar sits above the page, outside its <main>, so it is the page's banner (visual-design 3.6).
  return (
    <div className="app">
      <Rail />
      <div className="workspace">
        <TopBar />
        <main className="content">{down ? <BackendDown /> : <Outlet />}</main>
      </div>
    </div>
  );
}
