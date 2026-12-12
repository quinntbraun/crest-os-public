import {expect,it,vi} from 'vitest';
vi.mock('server-only',()=>({}));
import {readCustodyIntervalReviewJsonBody,readNestedJsonBody,PrivateHttpError} from '../../src/security/private-http';
const request=(body:string)=>new Request('https://crest.example/api/business/finance-accounts/custody-interval-review-save',{method:'POST',headers:{'content-type':'application/json'},body});
it('accepts the bounded review decision envelope without increasing the generic private request allowance',async()=>{
 const input={reviewEpoch:'synthetic',save:{timing:[{evidence:'a'.repeat(140000)}]}},body=JSON.stringify(input);
 expect(await readCustodyIntervalReviewJsonBody(request(body),['reviewEpoch','save'])).toEqual(input);
 await expect(readNestedJsonBody(request(body),['reviewEpoch','save'])).rejects.toThrow(PrivateHttpError);
});
it('refuses duplicate nested decoded keys and oversized review bodies',async()=>{
 for(const body of ['{"reviewEpoch":"synthetic","save":{"reason":"a","\\u0072eason":"b"}}',JSON.stringify({reviewEpoch:'synthetic',save:{evidence:'a'.repeat(1114112)}})])await expect(readCustodyIntervalReviewJsonBody(request(body),['reviewEpoch','save'])).rejects.toThrow(PrivateHttpError);
});
