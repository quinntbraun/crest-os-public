import { DeviceAccess } from './access';
import './access.css';
export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';
export default function Devices() {
  return (
    <main className="device-access">
      <a href="/settings">Business settings</a>
      <h1>Signed-in devices</h1>
      <DeviceAccess />
    </main>
  );
}
