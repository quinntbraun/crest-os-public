// Own isolated actual database and real MFA acceptance; no configured shared database.
import {after} from 'node:test';
import {randomUUID} from 'node:crypto';
import {mkdir} from 'node:fs/promises';
import {recoveryCluster} from '../support/recovery-drill.mjs';
const directory='.local/period-close-outstanding-'+randomUUID();await mkdir(directory,{recursive:false});
const cluster=await recoveryCluster();after(async()=>{await cluster.close();});
process.env.CREST_TEST_DATABASE_URL=cluster.testDatabaseUrl;
process.env.CREST_TEST_EVIDENCE_DIRECTORY=directory;
process.env.CREST_TEST_PERIOD_CLOSE_RECONCILIATIONS='1';
process.env.CREST_TEST_PERIOD_CLOSE_OUTSTANDING='1';
await import('./opening-journal145-http-auth.test.mjs');
