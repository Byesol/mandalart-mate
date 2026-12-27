// Takes the version that is waiting for review (or in review) back out of review. Submits nothing.
import {api, APP, sleep, versions} from './asc.mjs';
const pending = ['WAITING_FOR_REVIEW', 'IN_REVIEW'];
for (const v of await versions()) console.log('before', v.attributes.versionString, v.attributes.appStoreState);
const open = (await api('GET', `/v1/reviewSubmissions?filter[app]=${APP}&filter[platform]=IOS&limit=20`)).data
  .filter(s => pending.includes(s.attributes.state));
for (const s of open) {
  await api('PATCH', `/v1/reviewSubmissions/${s.id}`, {data: {type: 'reviewSubmissions', id: s.id, attributes: {canceled: true}}});
  console.log('canceled submission', s.id);
}
let list = await versions();
for (let i = 0; i < 40 && list.some(v => pending.includes(v.attributes.appStoreState)); i++) { await sleep(10000); list = await versions(); }
for (const v of list) console.log('after', v.attributes.versionString, v.attributes.appStoreState);
