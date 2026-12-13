'use client';

import {authentication} from '../../client/authentication';
import {useEffect, useState} from 'react';
import type {Settings} from '../../client/business-settings';
import type {ActivityReport} from '../../reports/owner-activity';
import {amount, formatMetric, metrics} from '../../reports/owner-metrics';
import type {Metric} from '../../reports/owner-metrics';
import styles from './today-activity.module.css';

const attention: readonly Metric[] = [
  'awaitingHandoff', 'activeWork', 'inCustody', 'travelling', 'overdueItems', 'invoiceDrafts', 'unbilledParts',
  'needsMileage', 'unverifiedUploads', 'unclassifiedItems', 'pendingStatements', 'pendingHistory',
  'pendingContacts', 'unpostedExpenses', 'unpostedBills', 'heldLots',
];
const summary: readonly Metric[] = ['netServiceCents', 'netCashCents', 'completedJobs'];

export function TodayActivity({settings}: {settings: Settings}) {
  const [physical,setPhysical] = useState(false);
  const [state, setState] = useState<ActivityReport | 'checking' | 'unavailable' | 'unsupported'>('checking');
  useEffect(() => {
    const controller = new AbortController();
    const {signal} = controller;
    async function check() {
      try {
        const [{financeReports}, proof] = await Promise.all([
          import('../../client/finance-reports'), authentication.session(signal),
        ]);
        if (signal.aborted) return;
        const context = await financeReports.context(signal, proof);
        if (context.businessId !== settings.businessId || context.recoveryEpoch !== settings.recoveryEpoch ||
          context.writeState !== settings.writeState) throw Error('OWNER_CONTEXT_CHANGED');
        const next = context.ownerActivity ? await financeReports.readOwnerActivity(context, 'today', signal, false, proof) : 'unsupported';
        if (!signal.aborted) {setPhysical(context.physicalMoney===true);setState(next);}
      } catch {
        if (!signal.aborted) setState('unavailable');
      }
    }
    void check();
    return () => controller.abort();
  }, [settings]);
  if (state === 'unsupported') return null;
  const queue = typeof state === 'string' ? [] : attention.filter(key => amount(state.totals, key) > 0n);
  return <section className={'home-panel ' + styles.activity} aria-label="Owner review">
    <div className="section-heading"><h2>Daily review</h2><a href="/reports" className="today-queue-link">Reports</a></div>
    {typeof state === 'string' ? <p role="status">{state === 'checking' ? 'Checking work and balances…' :
      'Work and balances couldn’t be verified. Refresh or open Reports to try again.'}</p> : <>
      {queue.length > 0 && <ul>
        {queue.map(key => <li key={key}>
          <a href={'/reports?view=review&measure=' + key}>
            <span>{metrics[key][0]}</span><strong>{formatMetric(key, amount(state.totals, key))}</strong>
          </a>
        </li>)}
      </ul>}
      <dl>
        {summary.map(key => <div key={key}><dt>{metrics[key][0]}</dt>
          <dd><a href={'/reports?measure=' + key}>{formatMetric(key, amount(state.totals, key))}</a></dd></div>)}
      </dl>
      {physical&&<a className="today-queue-link" href="/settings/accounts/checks">Cash and checks</a>}
      <p className="field-help">Posted amounts and completed work for {state.asOf}. Check the books for missing entries.</p>
    </>}
  </section>;
}
