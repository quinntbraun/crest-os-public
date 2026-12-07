// Exact reviewed test-source admission; never production release authority.
import {createHash} from 'node:crypto';
const reviewedManagedRoots=new Map([[167,'5a1c098db0daea56283a9849c26b8ae595b2a8d5e6ef147aca9df2e3bd2d1c34'],[168,'dec04d7f5b5bba5be235ca9862171d612cffece198093c02eb0cdf68f7703ace'],[169,'64f142235fe6916735d5bd2f7b40aed48c1761f5c916b52e43517a44ce0072dc'],[170,'13ae52c66954fdc7914c12b00113f98781e9da9abe6acce859aaac7d7e76368f'],[171,'46b3fb0e06eab12bbb0caf41b14bedb67204c15f8ed361f922e4014f4e6b086e'],[172,'e757dbd703f4da5fa1aede861d9beb417113e4a13d15b861a3f1429ecf15b7ff'],[173,'e4592ee4a612bdc9d3ba64df3c14d03a5e17f19abd08d04087fea95bfbbca777'],[176,'aac0705d6857526a9a602f91a5b1fb99380be872eb0bd589f909a1303f62cb81']]);
export function reviewedManagedDistributionRoot(bytes){
 try{const registry=JSON.parse(bytes.toString('utf8'));return reviewedManagedRoots.get(registry.migrations.length)===createHash('sha256').update(bytes).digest('hex');}catch{return false;}
}
