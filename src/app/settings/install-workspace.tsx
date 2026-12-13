'use client';

import {useEffect, useRef, useState} from 'react';

type InstallPrompt = Event & {
  prompt(): Promise<unknown>;
  userChoice: Promise<{outcome: 'accepted' | 'dismissed'}>;
};

export function InstallWorkspace() {
  const pending = useRef<InstallPrompt | null>(null);
  const [available, setAvailable] = useState(false);
  const [installed, setInstalled] = useState(false);
  const [message, setMessage] = useState('');

  useEffect(() => {
    const standalone = window.matchMedia('(display-mode: standalone)');
    const finish = () => {
      pending.current = null;
      setAvailable(false);
      setInstalled(true);
    };
    const offer = (event: Event) => {
      if (!('prompt' in event) || typeof event.prompt !== 'function' || !('userChoice' in event)) return;
      event.preventDefault();
      pending.current = event as InstallPrompt;
      setAvailable(true);
      setMessage('');
    };
    if (standalone.matches || ('standalone' in navigator && navigator.standalone === true)) finish();
    window.addEventListener('beforeinstallprompt', offer);
    window.addEventListener('appinstalled', finish);
    return () => {
      window.removeEventListener('beforeinstallprompt', offer);
      window.removeEventListener('appinstalled', finish);
      pending.current = null;
    };
  }, []);

  async function install() {
    const prompt = pending.current;
    if (!prompt) return;
    pending.current = null;
    setAvailable(false);
    try {
      await prompt.prompt();
      const {outcome} = await prompt.userChoice;
      setMessage(outcome === 'dismissed' ? 'Installation cancelled.' : 'Check your home screen for Crest OS.');
    } catch {
      setMessage('Open the browser menu to add Crest OS to this device.');
    }
  }

  return <details className="install-workspace">
    <summary>{installed ? 'Crest OS on this device' : 'Add Crest OS to your home screen'}</summary>
    {installed ? <p>Use the Crest OS icon to open your schedule.</p> : <>
      {available && <button type="button" onClick={() => void install()}>Install Crest OS</button>}
      <p><strong>iPhone or iPad</strong> · Open this page in Safari. Tap Share, then Add to Home Screen.
        Choose Open as Web App if offered, then Add.</p>
      <p><strong>Android</strong> · Open Chrome’s menu and choose Install app or Add to Home screen.</p>
      <p role="status">{message}</p>
    </>}
    <p className="field-help">Use a personal, locked device. An internet connection is required to check or save records.</p>
  </details>;
}
