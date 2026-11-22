// db/index.js - the tiny embedded database layer (NeDB). Nothing to install, nothing to start:
// every collection is one plain-text file inside the "storage" folder of the project.
//
// NeDB speaks MongoDB-style queries ($gte, $in, $or, $inc ...), so the code that uses it looks
// like MongoDB code. This file adds the few things NeDB does not do by itself:
//   - a schema per model (defaults, trimming, required fields, min/max, enum, match)
//   - 24-character ids that grow over time (same shape as MongoDB ObjectIds)
//   - unique indexes that report a "duplicate" error with code 11000
//   - toJSON that renames _id to id and hides internal fields (like the password hash)
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const Datastore = require('@seald-io/nedb');

const models = []; // every defined model, so connect() can open all collections

// ---------------------------------------------------------------- ids
// 4 bytes time + 5 random bytes (per process) + 3 bytes counter = 24 hex characters.
// Because the time comes first, newer ids sort after older ones.
const processRandom = crypto.randomBytes(5).toString('hex');
let counter = crypto.randomBytes(3).readUIntBE(0, 3);
function newId() {
  counter = (counter + 1) % 0x1000000;
  const time = Math.floor(Date.now() / 1000)
    .toString(16)
    .padStart(8, '0');
  return time + processRandom + counter.toString(16).padStart(6, '0');
}

// ---------------------------------------------------------------- validation
class ValidationError extends Error {
  constructor(errors) {
    super('Validation failed');
    this.name = 'ValidationError';
    this.status = 400;
    this.errors = errors; // { fieldPath: { message } }
  }
}

const has = (v) => v !== undefined && v !== null;

// Clean one value according to its field spec. Problems are collected in "errors".
function cleanValue(spec, value, at, errors) {
  const fail = (message) => {
    errors[at] = { message };
  };

  if (!has(value) || value === '') {
    if (spec.default !== undefined) {
      value = typeof spec.default === 'function' ? spec.default() : spec.default;
    } else if (spec.type === 'array') {
      value = [];
    } else if (spec.type === 'object') {
      value = {};
    }
  }

  if (!has(value) || (value === '' && spec.required)) {
    if (spec.required) fail((spec.label || at) + ' is required');
    return value; // optional and empty: stays undefined / null / ''
  }

  switch (spec.type) {
    case 'string': {
      if (typeof value !== 'string') return fail((spec.label || at) + ' must be text');
      if (spec.trim) value = value.trim();
      if (spec.lowercase) value = value.toLowerCase();
      if (spec.uppercase) value = value.toUpperCase();
      if (spec.minlength && value.length < spec.minlength)
        fail((spec.label || at) + ' is too short (minimum ' + spec.minlength + ')');
      if (spec.maxlength && value.length > spec.maxlength)
        fail((spec.label || at) + ' is too long (maximum ' + spec.maxlength + ')');
      if (spec.enum && !spec.enum.includes(value))
        fail((spec.label || at) + ' must be one of: ' + spec.enum.join(', '));
      if (spec.match && !spec.match.test(value)) fail((spec.label || at) + ' has a wrong format');
      return value;
    }
    case 'number': {
      if (typeof value !== 'number' || Number.isNaN(value)) return fail((spec.label || at) + ' must be a number');
      if (has(spec.min) && value < spec.min) fail((spec.label || at) + ' must be at least ' + spec.min);
      if (has(spec.max) && value > spec.max) fail((spec.label || at) + ' must be at most ' + spec.max);
      return value;
    }
    case 'boolean':
      return Boolean(value);
    case 'date': {
      const d = value instanceof Date ? value : new Date(value);
      if (Number.isNaN(d.getTime())) return fail((spec.label || at) + ' must be a date');
      return d;
    }
    case 'id':
      return String(value);
    case 'array': {
      if (!Array.isArray(value)) return fail((spec.label || at) + ' must be a list');
      if (spec.nonEmpty && value.length === 0) fail(spec.message || 'Add at least one ' + (spec.label || at));
      return value.map((item, i) => cleanValue(spec.of, item, at + '.' + i, errors));
    }
    case 'object': {
      if (typeof value !== 'object' || Array.isArray(value)) return fail((spec.label || at) + ' must be an object');
      return cleanObject(spec.fields, value, at, errors);
    }
    default:
      return value;
  }
}

// Keep ONLY the fields named in the schema (so nobody can sneak in extra fields).
function cleanObject(fields, input, prefix, errors) {
  const out = {};
  for (const [key, spec] of Object.entries(fields)) {
    const v = cleanValue(spec, input[key], prefix ? prefix + '.' + key : key, errors);
    if (v !== undefined) out[key] = v;
  }
  return out;
}

// ---------------------------------------------------------------- model
function defineModel(name, def) {
  const model = {
    name,
    fields: def.fields,
    unique: def.unique || [], // single-field unique indexes
    hidden: def.hidden || [], // fields that never leave the server in JSON
    ds: null,
  };

  // Turn a raw database record into the object the rest of the app uses
  // (the same record with a toJSON that renames _id and hides secrets).
  function wrap(raw) {
    if (!raw) return null;
    Object.defineProperty(raw, 'toJSON', {
      enumerable: false,
      value() {
        const { _id, ...rest } = this;
        for (const key of model.hidden) delete rest[key];
        return { id: _id, ...rest };
      },
    });
    return raw;
  }

  const store = () => {
    if (!model.ds) throw new Error('Database is not open yet. Call connect() first.');
    return model.ds;
  };

  // NeDB reports a duplicate with errorType "uniqueViolated": give it the MongoDB code 11000
  // so the rest of the app can treat "already exists" the same way everywhere.
  const rethrow = (err) => {
    if (err && err.errorType === 'uniqueViolated') err.code = 11000;
    throw err;
  };

  // Apply defaults + validation. Throws ValidationError (-> HTTP 400).
  function prepare(data) {
    const errors = {};
    const clean = cleanObject(model.fields, data, '', errors);
    if (def.prepare) def.prepare(clean, errors);
    if (Object.keys(errors).length) throw new ValidationError(errors);
    return clean;
  }

  // ----- reading
  model.find = async (filter = {}, opts = {}) => {
    let cursor = store().findAsync(filter);
    if (opts.sort) cursor = cursor.sort(opts.sort);
    if (opts.skip) cursor = cursor.skip(opts.skip);
    if (opts.limit) cursor = cursor.limit(opts.limit);
    return (await cursor).map(wrap);
  };
  model.findOne = async (filter = {}, opts = {}) => {
    const list = await model.find(filter, { ...opts, limit: 1 });
    return list[0] || null;
  };
  model.findById = (id) => model.findOne({ _id: String(id) });
  model.count = (filter = {}) => store().countAsync(filter);
  model.distinct = async (field) => [...new Set((await model.find()).map((d) => d[field]))];

  // ----- writing
  model.create = async (data) => {
    const clean = prepare(data);
    if (def.beforeCreate) await def.beforeCreate(clean);
    clean._id = newId();
    try {
      return wrap(await store().insertAsync(clean));
    } catch (err) {
      return rethrow(err);
    }
  };
  model.createMany = async (list) => {
    const out = [];
    for (const data of list) out.push(await model.create(data)); // one by one: keeps the order
    return out;
  };

  // Change fields of ONE record. Plain fields are set, { $inc: { field: n } } adds to a number.
  // NeDB runs each update as one uninterrupted step, so "stock >= qty then $inc" is safe.
  // Returns the updated record, or null when no record matched the filter.
  model.findOneAndUpdate = async (filter, changes) => {
    const { $inc, ...plain } = changes;
    const update = {};
    if (Object.keys(plain).length) update.$set = plain;
    if ($inc) update.$inc = $inc;
    try {
      const { numAffected, affectedDocuments } = await store().updateAsync(filter, update, { returnUpdatedDocs: true });
      return numAffected ? wrap(affectedDocuments) : null;
    } catch (err) {
      return rethrow(err);
    }
  };
  model.updateOne = async (filter, changes) => Boolean(await model.findOneAndUpdate(filter, changes));

  // Like save() on a loaded record: merge the changes, run the full validation again, store it.
  model.findByIdAndUpdate = async (id, changes) => {
    const current = await model.findById(id);
    if (!current) return null;
    const { _id, ...fields } = current;
    for (const key of Object.keys(changes)) if (changes[key] === undefined) delete changes[key];
    const clean = prepare({ ...fields, ...changes });
    try {
      await store().updateAsync({ _id }, { ...clean, _id });
      return wrap({ ...clean, _id });
    } catch (err) {
      return rethrow(err);
    }
  };

  model.deleteOne = async (filter) => (await store().removeAsync(filter, {})) > 0;
  model.deleteMany = (filter = {}) => store().removeAsync(filter, { multi: true });
  model.findByIdAndDelete = async (id) => {
    const doc = await model.findById(id);
    if (doc) await store().removeAsync({ _id: doc._id }, {});
    return doc;
  };

  // Called by connect(): open the file and create the unique indexes.
  model.open = async (dir) => {
    model.ds = new Datastore(dir ? { filename: path.join(dir, name + '.db') } : { inMemoryOnly: true });
    await model.ds.loadDatabaseAsync();
    for (const fieldName of model.unique) await model.ds.ensureIndexAsync({ fieldName, unique: true });
  };

  Object.assign(model, def.statics || {});
  models.push(model);
  return model;
}

// ---------------------------------------------------------------- connection
// dir = folder for the database files, or ':memory:' for a throw-away in-memory database (tests).
async function connect(dir) {
  const memory = dir === ':memory:';
  if (!memory) fs.mkdirSync(dir, { recursive: true });
  for (const model of models) await model.open(memory ? null : dir);
}

module.exports = { defineModel, connect, ValidationError, newId };
