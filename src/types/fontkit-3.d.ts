import 'fontkit';
// Fontkit 3 accepts byte arrays in both builds; upstream 2.x types say Buffer.
declare module 'fontkit' {
 export function create(data:Uint8Array):Font|FontCollection;
}
