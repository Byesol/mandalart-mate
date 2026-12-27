// In-memory stand-ins for the parts of Firestore and Cloud Storage that server/mates.js and server/boards.js use.
// Development and tests only.
export function createFakeCloud() {
  const collections = new Map();
  let autoId = 0;
  const table = name => {
    if (!collections.has(name)) collections.set(name, new Map());
    return collections.get(name);
  };
  const copy = value => structuredClone(value);
  const snapshot = ref => {
    const value = copy(table(ref.collection).get(ref.id));
    return {exists: value !== undefined, id: ref.id, ref, data: () => value, get: field => value?.[field],
      createTime: {toMillis: () => value?.madeAt ?? Date.now()}};
  };
  const doc = (collection, id) => {
    const ref = {
      collection, id,
      get: async () => snapshot(ref),
      set: async (value, {merge} = {}) => { table(collection).set(id, {...(merge ? table(collection).get(id) : {}), ...copy(value)}); },
      create: async value => {
        if (table(collection).has(id)) throw Object.assign(new Error('Already exists'), {code: 6});
        table(collection).set(id, copy(value));
      },
      update: async value => {
        if (!table(collection).has(id)) throw Object.assign(new Error('Not found'), {code: 5});
        table(collection).set(id, {...table(collection).get(id), ...copy(value)});
      },
      delete: async () => { table(collection).delete(id); }
    };
    return ref;
  };
  const query = (collection, filters = []) => ({
    where: (field, operator, value) => query(collection, [...filters, [field, operator, value]]),
    get: async () => ({docs: [...table(collection).keys()].map(id => snapshot(doc(collection, id))).filter(item =>
      filters.every(([field, operator, value]) => (operator === '==' ? item.get(field) === value : item.get(field)?.includes(value))))})
  });
  const writer = () => {
    const work = [];
    const add = method => (ref, ...rest) => { work.push(() => ref[method](...rest)); };
    return {set: add('set'), create: add('create'), update: add('update'), delete: add('delete'),
      commit: async () => { for (const step of work) await step(); }};
  };
  const db = {
    collection: name => ({...query(name), doc: id => doc(name, id), add: async value => doc(name, 'auto' + ++autoId).set(value)}),
    getAll: async (...refs) => refs.map(snapshot),
    batch: writer,
    runTransaction: async run => {
      const tx = writer();
      const result = await run({...tx, get: target => target.get()});
      await tx.commit();
      return result;
    }
  };

  const files = new Map();
  const file = name => ({
    name,
    exists: async () => [files.has(name)],
    save: async bytes => { files.set(name, Buffer.from(bytes)); },
    download: async () => {
      if (!files.has(name)) throw Object.assign(new Error('Not found'), {code: 404});
      return [files.get(name)];
    },
    delete: async () => { files.delete(name); }
  });
  const under = prefix => [...files.keys()].filter(name => name.startsWith(prefix));
  const bucket = {
    file,
    getFiles: async ({prefix}) => [under(prefix).map(file)],
    deleteFiles: async ({prefix}) => { for (const name of under(prefix)) files.delete(name); }
  };
  return {db, bucket, files};
}
