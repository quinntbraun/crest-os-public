import {MoneyChannelsScreen} from './screen';
import {FinanceSetupReturn} from '../setup-return';

export const dynamic='force-dynamic';
export const runtime='nodejs';

export default function MoneyChannelsPage(){
 return <main className="customers services-workspace">
  <FinanceSetupReturn/>
  <h1>Money channels</h1>
  <p className="field-help">Record where Crest’s money is held and review opening evidence. Adding a channel does not post a transaction.</p>
  <MoneyChannelsScreen/>
 </main>;
}
