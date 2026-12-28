'use strict';

// Sprites 2 only. Importing this module performs no discovery or I/O.
const child = require('node:child_process');
const http = require('node:http');

const LIMIT = 100;
const MAX_PAGES = 3;
const MAX_BYTES = 8 * 1024 * 1024;
const GATEWAY = /^http:\/\/sprite\.internal(\/v1\/gateway\/custom_api\/[A-Za-z0-9][A-Za-z0-9_-]{0,127})\/?$/;
const REPO = /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,37}[A-Za-z0-9])?\/[A-Za-z0-9._-]{1,100}$/;
const MESSAGES = {
  BAD_OPTIONS: 'Pass only repository and an optional asOf date.',
  BAD_REPOSITORY: 'Use a public owner/repo name without a URL, query or .git suffix.',
  BAD_DATE: 'Use an actual calendar date in YYYY-MM-DD format for asOf.',
  DISCOVERY_FAILED: 'Could not discover GitHub. Run inside a Sprites 2 Sprite with sprite-env available.',
  DISCOVERY_TIMEOUT: 'GitHub connector discovery timed out. No request was sent.',
  CONNECTOR_MISSING: 'A connected GitHub connector is required. Ask the owner to check the setup.',
  CONNECTOR_RESTRICTED: 'This Sprite lacks access. Ask the owner to review the connector policy.',
  CONNECTOR_AMBIGUOUS: 'Several connectors matched. Limit this Sprite to the intended GitHub connection.',
  INVALID_GATEWAY: 'Discovery did not identify a valid Sprites 2 GitHub gateway. No request was sent.',
  REQUEST_TIMEOUT: 'The Sprites gateway request timed out. Try again later.',
  NETWORK_ERROR: 'The Sprites gateway connection failed. Check connectivity inside the Sprite.',
  REDIRECT: 'Redirect refused. Confirm the current public owner/repo name.',
  ACCESS_DENIED: 'Read access denied. Check the two repository paths and connector permissions.',
  NOT_FOUND: 'Repository or endpoint unavailable. Check the name and connector path policy.',
  RATE_LIMITED: 'The provider rate limit was reached. Wait before trying again.',
  HTTP_ERROR: 'The gateway returned an unexpected HTTP status. No partial board was returned.',
  TOO_LARGE: 'The gateway response exceeded the size limit. Try a smaller board.',
  INVALID_RESPONSE: 'The gateway did not return valid GitHub JSON. No partial board was returned.',
  NOT_PUBLIC: 'The requested repository could not be confirmed as public. Issue reads were stopped.',
  REPOSITORY_MISMATCH: 'Repository identity changed or did not match the request. No board was returned.',
  INVALID_ISSUE: 'An open issue had invalid fields. No partial board was returned.',
};

class BoardError extends Error {
  constructor(code) {
    super(MESSAGES[code]);
    this.name = 'BoardReadError';
    this.code = code;
  }
}

function fail(code) { throw new BoardError(code); }
function object(v) { return v !== null && typeof v === 'object' && !Array.isArray(v); }
function validDay(s) {
  if (typeof s !== 'string' || !/^\d{4}-\d\d-\d\d$/.test(s)) return false;
  const date = new Date(s + 'T00:00:00Z');
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === s;
}

function inputs(options) {
  if (!object(options) || Object.keys(options).some(k => k !== 'repository' && k !== 'asOf')) {
    fail('BAD_OPTIONS');
  }
  const {repository, asOf = new Date().toISOString().slice(0, 10)} = options;
  if (typeof repository !== 'string' || !REPO.test(repository) ||
      /\/\.{1,2}$|\.git$/i.test(repository)) fail('BAD_REPOSITORY');
  if (!validDay(asOf)) fail('BAD_DATE');
  return {repository, asOf};
}

async function discover() {
  const stdout = await new Promise((resolve, reject) => {
    const options = {
      shell: false, windowsHide: true, timeout: 5000, maxBuffer: 128 * 1024,
      encoding: 'utf8', env: {PATH: process.env.PATH || '/usr/local/bin:/usr/bin:/bin'},
    };
    try {
      child.execFile('sprite-env', ['connectors', 'find', 'overknit-public'], options, (err, output) => {
        if (err) reject(new BoardError(err.killed ? 'DISCOVERY_TIMEOUT' : 'DISCOVERY_FAILED'));
        else resolve(output);
      });
    } catch { reject(new BoardError('DISCOVERY_FAILED')); }
  });
  let found;
  try { found = JSON.parse(stdout); } catch { fail('INVALID_GATEWAY'); }
  if (found?.match === 'restricted') fail('CONNECTOR_RESTRICTED');
  if (found?.match === 'none' || found?.match === 'available') fail('CONNECTOR_MISSING');
  if (found?.match !== 'connected') fail('INVALID_GATEWAY');
  if (Array.isArray(found.candidates) && found.candidates.length > 0) fail('CONNECTOR_AMBIGUOUS');
  const api = found.connector;
  if (api?.provider !== 'custom_api' || api.display_name !== 'overknit-public' ||
      api.base_api_url !== 'https://api.github.com' || api.upstream_host !== 'api.github.com') {
    fail('INVALID_GATEWAY');
  }
  const url = api.gateway_base_url;
  const match = typeof url === 'string' && GATEWAY.exec(url);
  if (!match) fail('INVALID_GATEWAY');
  return match[1]; // Only a validated path. Never expose the connector ID.
}

function checkStatus(status, headers) {
  if (status === 200) return;
  if (status >= 300 && status < 400) fail('REDIRECT');
  if (status === 429 || (status === 403 &&
      (headers['x-ratelimit-remaining'] === '0' || headers['retry-after']))) fail('RATE_LIMITED');
  if (status === 401 || status === 403) fail('ACCESS_DENIED');
  if (status === 404) fail('NOT_FOUND');
  fail('HTTP_ERROR');
}

async function get(path) {
  const signal = AbortSignal.timeout(10000);
  let response;
  try {
    response = await new Promise((resolve, reject) => {
      http.get({
        hostname: 'sprite.internal', protocol: 'http:', port: 80, method: 'GET',
        path, signal, agent: false, maxHeaderSize: 32768,
        headers: {
          Accept: 'application/vnd.github+json',
          'Accept-Encoding': 'identity',
          'X-GitHub-Api-Version': '2026-03-10',
          'User-Agent': 'PublicBoardReader/1.0',
        },
      }, resolve).on('error', reject);
    });
    const headers = response.headers;
    checkStatus(response.statusCode, headers);
    if (Number(headers['content-length']) > MAX_BYTES) fail('TOO_LARGE');
    const mime = (headers['content-type'] || '').split(';', 1)[0].trim();
    if (!/^application\/(?:json|vnd\.github\+json)$/i.test(mime) ||
        (headers['content-encoding'] && headers['content-encoding'] !== 'identity')) {
      fail('INVALID_RESPONSE');
    }
    let bytes = 0;
    const chunks = [];
    for await (const chunk of response) {
      bytes += chunk.length;
      if (bytes > MAX_BYTES) fail('TOO_LARGE');
      chunks.push(chunk);
    }
    if (response.complete === false) fail('NETWORK_ERROR');
    let data;
    try {
      data = JSON.parse(new TextDecoder('utf-8', {fatal: true}).decode(Buffer.concat(chunks, bytes)));
    } catch { fail('INVALID_RESPONSE'); }
    // Link targets are external GitHub URLs. Only the relation is used.
    const next = /;\s*rel\s*=\s*"?next"?(?:\s*[,;]|$)/i.test(headers.link || '');
    return {data, next};
  } catch (error) {
    if (error instanceof BoardError) throw error;
    fail(signal.aborted || error?.code === 'ABORT_ERR' ? 'REQUEST_TIMEOUT' : 'NETWORK_ERROR');
  } finally { response?.destroy(); }
}

// All text is untrusted. Suppress likely contact details, links and credential
// material rather than trying to preserve part of a potentially sensitive token.
function plain(value, length) {
  if (typeof value !== 'string' || value.length > 4096) fail('INVALID_ISSUE');
  const text = value.normalize('NFKC').replace(/[\p{Cf}\p{Cs}]/gu, '')
    .replace(/[\p{Cc}\s]+/gu, ' ').trim();
  if (!text || /@|:\/\/|www\.|[<>]|(?:\d[ ().+-]*){10}/iu.test(text) ||
      /(?:authorization|cookie|credentials?|pass(?:word|wd)?|secret|token|api[ _-]?key|session[ _-]?id)\s*[:=]|\bbearer\s+\S+|\bbasic\s+[a-z0-9+/_=-]{12,}|\b(?:gh[pousr]_|github_pat_|sk-|AKIA|xox[baprs]-)\w+|\beyJ[\w-]+\.[\w-]+\.|[A-Za-z0-9_=-]{32,}/iu.test(text)) {
    return null;
  }
  return Array.from(text).slice(0, length).join('');
}

function day(value) {
  if (typeof value !== 'string' ||
      !/^\d{4}-\d\d-\d\dT(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d(?:\.\d{1,9})?Z$/.test(value) ||
      !validDay(value.slice(0, 10))) fail('INVALID_ISSUE');
  return value.slice(0, 10);
}

function issue(row) {
  const {number: id, comments, milestone} = row;
  if (!Number.isSafeInteger(id) || id < 1 || !Number.isSafeInteger(comments) ||
      comments < 0 || !Array.isArray(row.labels) ||
      (milestone != null && !object(milestone))) fail('INVALID_ISSUE');
  const created = day(row.created_at);
  const updated = day(row.updated_at);
  if (Date.parse(row.updated_at) < Date.parse(row.created_at)) fail('INVALID_ISSUE');
  const due = milestone?.due_on == null ? null : day(milestone.due_on);
  const title = plain(row.title, 140) || '[hidden]';
  const labels = new Set();
  for (const label of row.labels) {
    const name = plain(typeof label === 'string' ? label : label?.name, 50);
    if (name) labels.add(name);
    if (labels.size === 24) break;
  }
  return {id, title, labels: [...labels], created, updated, due, comments};
}

async function publicCount(base, name) {
  const {data: meta} = await get(base);
  if (!object(meta) || meta.private !== false || meta.visibility !== 'public') fail('NOT_PUBLIC');
  if (typeof meta.full_name !== 'string' || meta.full_name.toLowerCase() !== name) {
    fail('REPOSITORY_MISMATCH');
  }
  return Number.isSafeInteger(meta.open_issues_count) && meta.open_issues_count >= 0
    ? meta.open_issues_count : null;
}

async function readBoard(options) {
  const {repository, asOf} = inputs(options);
  const base = (await discover()) + '/repos/' + repository;
  const name = repository.toLowerCase();
  const count = await publicCount(base, name);
  const items = [];
  const seen = new Set();
  let truncated = false;
  let scanned = 0;
  for (let page = 1; page <= MAX_PAGES; page++) {
    const {data, next} = await get(base + '/issues?state=open&sort=created&direction=desc&per_page=100&page=' + page);
    if (!Array.isArray(data) || data.length > LIMIT) fail('INVALID_RESPONSE');
    scanned += data.length;
    for (const row of data) {
      if (!object(row)) fail('INVALID_ISSUE');
      if (Object.hasOwn(row, 'pull_request') || row.state === 'closed') continue;
      if (row.state !== 'open') fail('INVALID_ISSUE');
      if (typeof row.repository_url !== 'string' ||
          row.repository_url.toLowerCase() !== 'https://api.github.com/repos/' + name) {
        fail('REPOSITORY_MISMATCH');
      }
      if (seen.has(row.number)) continue;
      if (items.length === LIMIT) { truncated = true; break; }
      items.push(issue(row));
      seen.add(row.number);
    }
    // Some gateways omit Link. open_issues_count includes PRs and is only a hint.
    const more = next || (data.length === LIMIT && (count === null || count > scanned));
    if (!more) break;
    if (items.length === LIMIT || page === MAX_PAGES) { truncated = true; break; }
  }
  return {repository, asOf, truncated, items};
}

module.exports = Object.freeze({readBoard});
