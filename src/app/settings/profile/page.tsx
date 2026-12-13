import { BusinessProfile } from './business-profile';
import './profile.css';
export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';
export default function Page() {
  return (
    <main className="business-profile">
      <a className="profile-return" href="/settings">
        Business settings
      </a>
      <h1>Business profile</h1>
      <BusinessProfile />
    </main>
  );
}
