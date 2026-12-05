import {
  array, check, clientError, jsonContent, makeCase, noCredentials, request, status, successMessage,
} from './shared.mjs';

const path = '/api/admin/users';
const admin = 'admin';
const listOk = [status(200), jsonContent, array];
const notAuthenticated = [status(401), jsonContent, noCredentials];
const invalidToken = [check('Authentication is refused', 'status === 401 || status === 403'), jsonContent, noCredentials];
const deleteOK = [status(200), jsonContent, successMessage, noCredentials];
const rowCheck = (label, test) => check(label, `Array.isArray(json) && json.length > 0 && json.every(row => ${test})`);
const present = (key, presence = true) => check(`Fixture ID ${key} is ${presence ? 'present' : 'absent'}`,
  `Array.isArray(json) && json.some(row => row.id === Number(read(${JSON.stringify(key)}))) === ${presence}`);
const list = (account, checks, options = {}) => request('GET', path, {account, checks, ...options});
const remove = (account, id, checks) => request('DELETE', `${path}/${id}`, {account, checks});
const absentId = 900231;
const absentExpected = [jsonContent, clientError];

function add(index, title, dimension, steps, review = {}, reference = 'FR-19; API §6.1') {
  return makeCase('C', index, title, dimension, reference, steps, review);
}
const invalidIdReview = {
  verdict: 'INCOMPLETE',
  original: 'The API specification mandates HTTP 404 for every nonexistent or malformed deletion ID.',
  reason: 'No malformed or missing-ID status is specified and repeat delete may be idempotent.',
  change: 'Use a provisional 4xx oracle for the stated partition, with no defect classification based on status alone.',
};

export const adminCases = [
  add(1, 'Admin can list users', 'Domain', [list(admin, listOk)], {baseline: true}),
  add(2, 'Default admin is represented in its own list', 'Domain', [
    list(admin, [...listOk, check('Seed admin identity', 'json.some(row => row.id === 1 && row.role === "admin")')]),
  ], {baseline: true}),
  add(3, 'Default non-admin seed appears in the authorized list', 'Domain', [
    list(admin, [...listOk, check('Seed customer identity', 'json.some(row => row.id === 2 && row.role === "user")')]),
  ]),
  add(4, 'Admin list includes both newly registered test targets', 'State', [
    list(admin, [...listOk, present('id_delete_a'), present('id_delete_b')]),
  ], {baseline: true}),
  add(5, 'User IDs are finite positive integers', 'Schema', [
    list(admin, [...listOk, rowCheck('Integer row ID', 'Number.isInteger(row.id) && row.id > 0')]),
  ]),
  add(6, 'Identities occur only once in the list', 'Schema', [
    list(admin, [...listOk, check('Unique IDs', 'new Set(json.map(row => row.id)).size === json.length')]),
  ]),
  add(7, 'User role is in the supported fixture domain', 'Schema', [
    list(admin, [...listOk, rowCheck('Expected role enum', '["admin", "user"].includes(row.role)')]),
  ]),
  add(8, 'User identity names are strings', 'Schema', [
    list(admin, [...listOk, rowCheck('Name is string', 'typeof row.name === "string" && row.name.length > 0')]),
  ]),
  add(9, 'User identity emails are strings', 'Schema', [
    list(admin, [...listOk, rowCheck('Email is string', 'typeof row.email === "string" && row.email.includes("@")')]),
  ]),
  add(10, 'Failed-login attempt counter is a nonnegative integer', 'Schema', [
    list(admin, [...listOk, rowCheck('Counter type and range', 'Number.isInteger(row.login_attempts) && row.login_attempts >= 0')]),
  ]),
  add(11, 'Unlock timestamp supports null and timestamp shape', 'Schema', [
    list(admin, [...listOk, rowCheck('Nullable timestamp', 'row.locked_until === null || (typeof row.locked_until === "string" && !Number.isNaN(Date.parse(row.locked_until)))')]),
  ]),
  add(12, 'Shipping address supports null and text in authorized schema', 'Schema', [
    list(admin, [...listOk, rowCheck('Nullable shipping address', 'row.shipping_address === null || typeof row.shipping_address === "string"')]),
  ]),
  add(13, 'No passwords or recovery secrets in the admin list', 'Access', [
    list(admin, [...listOk, rowCheck('No account credential field', '!hasKeys(row, ["password", "password_hash", "reset_token", "resetToken", "token"])')]),
  ], {
    original: 'Password is allowed in the admin list as long as it is hashed.',
    verdict: 'INVALID', reason: 'FR-19 prohibits password exposure. SEC-01 governs storage separately.',
    change: 'Reject any password field, including a hash, and exclude recovery secrets.',
    baseline: true,
  }, 'FR-19; SEC-01; API §6.1'),
  add(14, 'Known admin-user response schema is exact', 'Schema', [
    list(admin, [...listOk, rowCheck('Declared response fields', 'exactKeys(row, ["id", "name", "email", "role", "login_attempts", "locked_until", "shipping_address"])')]),
  ], {
    original: 'The API specification enumerates every property in admin-users rows.',
    verdict: 'INCOMPLETE', reason: 'The API spec lists the route and role but omits the complete response shape.',
    change: 'Declare the baseline field set for the pinned implementation and check FR-19 independently.',
  }),
  add(15, 'List refuses requests without a bearer credential', 'Access',
    [list(undefined, notAuthenticated)], {baseline: true}, 'API §6; SEC-02'),
  add(16, 'List refuses a syntactically invalid bearer credential', 'Access',
    [list('invalid', invalidToken)], {}, 'API §6; SEC-02'),
  add(17, 'Two list reads have the same set of identities', 'State', [
    list(admin, listOk, {capture: {key: 'adminIDs', expression: 'json.map(row => row.id).sort((a, b) => a-b)'}}),
    list(admin, [...listOk, check('ID set preserved', 'JSON.stringify(json.map(row => row.id).sort((a,b) => a-b)) === read("adminIDs")')]),
  ]),
  add(18, 'Delete refuses missing credentials for an unused ID', 'Access',
    [remove(undefined, absentId, notAuthenticated)], {baseline: true}, 'API §6; SEC-02'),
  add(19, 'Delete refuses a syntactically invalid bearer credential', 'Access',
    [remove('invalid', absentId, invalidToken)], {}, 'API §6; SEC-02'),
  add(20, 'Admin can delete a disposable customer account', 'Domain',
    [remove(admin, '{{id_delete_a}}', deleteOK)], {baseline: true}),
  add(21, 'The deleted customer disappears from the list', 'State', [
    list(admin, [...listOk, present('id_delete_a', false)]),
  ], {baseline: true}),
  add(22, 'Targeted delete preserves the second customer', 'State', [
    list(admin, [...listOk, present('id_delete_b')]),
  ], {baseline: true}),
  add(23, 'Deleted user can no longer start a new login', 'State', [
    request('POST', '/api/login', {body: {email: '{{email_delete_a}}', password: '{{fixture_password}}'},
      checks: [status(401), jsonContent, noCredentials]}),
  ], {baseline: true}, 'FR-19; API §6.1; postcondition via FR-02'),
  add(24, 'Repeat delete keeps the deleted identity absent', 'State', [
    remove(admin, '{{id_delete_a}}', [jsonContent, check('Idempotent response or not found', 'status === 200 || status === 204 || status === 404')]),
    list(admin, [...listOk, present('id_delete_a', false)]),
  ]),
  add(25, 'Admin delete of the second target has a message-only schema', 'Schema', [
    remove(admin, '{{id_delete_b}}', [...deleteOK, check('Exactly a message field', 'exactKeys(json, ["message"])')]),
  ], {baseline: true}),
  add(26, 'Both disposed targets are absent and seeded admin is present', 'State', [
    list(admin, [...listOk, present('id_delete_a', false), present('id_delete_b', false),
      check('Seed admin retained', 'json.some(row => row.id === 1 && row.role === "admin")')]),
  ], {baseline: true}),
  add(27, 'A nonexistent positive deletion ID receives a client error', 'Domain',
    [remove(admin, absentId, absentExpected)], invalidIdReview, 'API §6.1; proposed missing-resource oracle'),
  add(28, 'Zero is outside the deletion ID domain', 'Boundary',
    [remove(admin, 0, absentExpected)], {}, 'API §6.1; proposed ID error oracle'),
  add(29, 'A negative deletion ID is rejected', 'Domain',
    [remove(admin, -1, absentExpected)], {}, 'API §6.1; proposed ID error oracle'),
  add(30, 'A fractional deletion ID is rejected', 'Domain',
    [remove(admin, '1.25', absentExpected)], {}, 'API §6.1; proposed ID error oracle'),
  add(31, 'An alphabetic deletion ID is rejected', 'Domain',
    [remove(admin, 'missing-user', absentExpected)], {}, 'API §6.1; proposed ID error oracle'),
  add(32, 'A deletion ID larger than the fixture key range is safe', 'Boundary',
    [remove(admin, '999999999999999999999', absentExpected)], {}, 'API §6.1; proposed ID error oracle'),
  add(33, 'A malformed deletion ID does not remove existing accounts', 'State', [
    list(admin, listOk, {capture: {key: 'adminIDs', expression: 'json.map(row => row.id).sort((a, b) => a-b)'}}),
    remove(admin, 'missing-user', [jsonContent, check('No server error', 'status < 500')]),
    list(admin, [...listOk, check('ID set preserved', 'JSON.stringify(json.map(row => row.id).sort((a,b) => a-b)) === read("adminIDs")')]),
  ]),
  add(34, 'Unauthorized delete leaves the authorized list unchanged', 'State', [
    list(admin, listOk, {capture: {key: 'adminIDs', expression: 'json.map(row => row.id).sort((a, b) => a-b)'}}),
    remove(undefined, absentId, notAuthenticated),
    list(admin, [...listOk, check('ID set preserved', 'JSON.stringify(json.map(row => row.id).sort((a,b) => a-b)) === read("adminIDs")')]),
  ], {}, 'API §6; SEC-02'),
  add(35, 'List still has a stable schema after deletion', 'Schema', [
    list(admin, [...listOk, rowCheck('Identity fields retained',
      'Number.isInteger(row.id) && typeof row.name === "string" && typeof row.email === "string" && typeof row.role === "string"')]),
  ]),
];
