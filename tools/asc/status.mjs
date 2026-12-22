import {api, APP, versions} from './asc.mjs';
for (const v of await versions()) console.log('version', v.attributes.versionString, v.attributes.appStoreState);
const builds = (await api('GET', `/v1/builds?filter[app]=${APP}&sort=-uploadedDate&limit=5&include=preReleaseVersion`));
const pre = Object.fromEntries((builds.included ?? []).map(x => [x.id, x.attributes.version]));
for (const b of builds.data) {
  const beta = (await api('GET', `/v1/builds/${b.id}/betaAppReviewSubmission`).catch(() => null))?.data;
  console.log('build', pre[b.relationships.preReleaseVersion.data?.id], b.attributes.version, b.attributes.processingState, 'beta review', beta?.attributes.betaReviewState ?? '-');
}
