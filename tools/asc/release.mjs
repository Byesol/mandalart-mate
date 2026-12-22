// Release the approved version that is waiting for a manual release.
import {api, versions} from './asc.mjs';
const list = await versions();
for (const v of list) console.log('version', v.attributes.versionString, v.attributes.appStoreState);
const pending = list.find(v => v.attributes.appStoreState === 'PENDING_DEVELOPER_RELEASE');
if (!pending) {
  console.log('no version is pending developer release');
} else {
  await api('POST', '/v1/appStoreVersionReleaseRequests', {data: {type: 'appStoreVersionReleaseRequests',
    relationships: {appStoreVersion: {data: {type: 'appStoreVersions', id: pending.id}}}}});
  const after = (await api('GET', `/v1/appStoreVersions/${pending.id}`)).data.attributes.appStoreState;
  console.log('released', pending.attributes.versionString, '->', after);
}
