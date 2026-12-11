import type {MileageHistoryPage} from '../operations/mileage-history';
import type {ReportPdf} from './report-pdf';
export function mileageHistoryPdf(saved:MileageHistoryPage,timeZone:string):ReportPdf{
 const rows:ReportPdf['rows'][number][]=[];
 for(const row of saved.evidence){
  rows.push({cells:[String(row.sequence)+' · '+String(row.created_at),row.actual_miles===null?'Not recorded':String(row.actual_miles),row.estimate_miles===null?'Not recorded':String(row.estimate_miles),String(row.id)]});
  // Preserve long notes in bounded continuation rows, without repeating miles.
  const notes=Array.from(new Intl.Segmenter(undefined,{granularity:'grapheme'}).segment(row.notes===null?'':String(row.notes)),part=>part.segment);
  for(let i=0;i<notes.length;i+=400)rows.push({cells:['Version '+String(row.sequence)+' notes'+(i?' (continued)':''),'','',notes.slice(i,i+400).join('')]});
 }
 if(!saved.evidence.length)throw Error('MILEAGE_HISTORY_REQUIRED');
 return {businessId:saved.businessId,kind:'mileage_history',title:'Mileage · loaded trip history',period:'Versions '+String(saved.evidence[0]!.sequence)+' to '+String(saved.evidence.at(-1)!.sequence),observedAt:String(saved.evidence.at(-1)!.created_at),timestampLabel:'Source recorded',timeZone,units:'Miles',filename:'crest-mileage-history-'+saved.legId+'.pdf',
  coverage:'Only loaded evidence for this trip. Historical versions are not additive. '+(saved.hasMore?'More versions exist. ':'')+'Actual and estimated distances remain separate; no tax deduction is calculated.',basis:'Trip reference '+saved.legId,
  columns:[{label:'Version / recorded',weight:3},{label:'Actual miles',weight:2,numeric:true},{label:'Estimated miles',weight:2,numeric:true},{label:'Evidence / notes',weight:5}],rows};
}
