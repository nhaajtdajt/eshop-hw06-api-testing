import {
  array, check, clientError, jsonContent, makeCase, noCredentials, request, status, successMessage,
} from './shared.mjs';

const path = '/api/cart';
const item = { id: 1, name: 'iPhone 15 Pro Max', price: 30000000, quantity: 1 };
const alternate = { id: 3, name: 'MacBook Pro M3', price: 45000000, quantity: 2 };
const cartOk = [status(200), jsonContent, array];
const added = [status(200), jsonContent, successMessage, noCredentials];
const length = n => check(`Cart contains ${n} row(s)`, `Array.isArray(json) && json.length === ${n}`);
const empty = length(0);
const rejected = [clientError, jsonContent];
const customer = 'cart_main';
const read = (account, checks) => request('GET', path, {account, checks});
const write = (account, body, checks) => request('POST', path, {account, body, checks});
const malformed = index => ({
  verdict: 'INCOMPLETE',
  original: 'Expect HTTP 400 and an exact error message for an invalid cart input.',
  reason: index === 'quantity'
    ? 'FR-06 specifies a positive integer quantity but the API does not prescribe an error status or body.'
    : 'The API example gives the field shape but does not define a rejection status or detailed validation rule.',
  change: 'Treat client error as a declared validation oracle and keep any unspecified rule provisional.',
});

function add(index, title, dimension, steps, review = {}, reference = 'FR-07; API §4.1–4.2') {
  return makeCase('B', index, title, dimension, reference, steps, review);
}
const matchesItem = expected => check('Expected item values and types',
  `Array.isArray(json) && json.some(row => exactKeys(row, ["id", "name", "price", "quantity"])
  && row.id === ${expected.id} && row.name === ${JSON.stringify(expected.name)}
  && row.price === ${expected.price} && row.quantity === ${expected.quantity})`);
const rowsFor = (id, count, quantity) => check(`Product ${id} appears in ${count} row(s) with quantity ${quantity}`,
  `Array.isArray(json) && json.filter(row => row.id === ${id}).length === ${count}
  && json.find(row => row.id === ${id})?.quantity === ${quantity}`);
const noToken = [status(401), jsonContent, noCredentials];
const invalidToken = [check('Authentication is refused', 'status === 401 || status === 403'), jsonContent, noCredentials];
const invalidBody = (index, title, values, parameter, review = {}) => add(index, title, 'Domain',
  [write('cart_invalid', values, rejected)], { ...malformed(parameter), ...review },
  parameter === 'quantity' ? 'FR-06 positive integer; API §4.2' : 'API §4.2; proposed input validation');

export const cartCases = [
  add(1, 'A freshly created customer sees an empty cart', 'State', [read(customer, [...cartOk, empty])], {baseline: true}),
  add(2, 'Posting a seeded product at the minimum valid quantity succeeds', 'Boundary',
    [write(customer, item, added)], {baseline: true}),
  add(3, 'A successful add persists an exact cart row', 'Schema',
    [read(customer, [...cartOk, length(1), matchesItem(item)])], {baseline: true}),
  add(4, 'Adding the same product merges rows and sums quantity', 'State', [
    write(customer, {...item, quantity: 2}, added),
    read(customer, [...cartOk, length(1), rowsFor(1, 1, 3)]),
  ], {
    original: 'An OK status after adding the same product demonstrates the merge.',
    verdict: 'INCOMPLETE', reason: 'FR-07 specifies the post-operation cart state; a status-only assertion misses duplicate rows.',
    change: 'Read the cart and assert one row with the summed quantity.',
    defect: 'HW06-02',
  }),
  add(5, 'A different product is visible as its own cart item', 'State', [
    write(customer, alternate, added), read(customer, [...cartOk, matchesItem(alternate)]),
  ], {baseline: true}),
  add(6, 'The first product remains visible when a different product is added', 'State',
    [read(customer, [...cartOk, check('Different IDs both present',
      'Array.isArray(json) && [1, 3].every(id => json.some(row => row.id === id))')])], {baseline: true}),
  add(7, 'Cart owner can perform repeated reads without mutation', 'State', [
    request('GET', path, {account: customer, checks: cartOk, capture: {key: 'cartPrior', expression: 'json'}}),
    read(customer, [...cartOk, check('Identical snapshot', 'JSON.stringify(json) === read("cartPrior")')]),
  ]),
  add(8, 'A second valid customer has a separate empty cart', 'Access',
    [read('cart_other', [...cartOk, empty])], {baseline: true}, 'FR-07; API §4; SEC-02'),
  add(9, 'Second customer adding their first product does not change the first cart', 'State', [
    request('GET', path, {account: customer, checks: cartOk, capture: {key: 'cartPrior', expression: 'json'}}),
    write('cart_other', alternate, added),
    read(customer, [...cartOk, check('First customer snapshot unchanged', 'JSON.stringify(json) === read("cartPrior")')]),
    read('cart_other', [...cartOk, length(1), matchesItem(alternate)]),
  ], {baseline: true}, 'FR-07; API §4; own-account isolation'),
  add(10, 'Cart GET rejects a missing Authorization header', 'Access', [read(undefined, noToken)],
    {baseline: true}, 'API §4; SEC-02'),
  add(11, 'Cart POST rejects a missing Authorization header', 'Access', [write(undefined, item, noToken)],
    {baseline: true}, 'API §4; SEC-02'),
  add(12, 'Cart GET rejects a syntactically invalid bearer credential', 'Access', [read('invalid', invalidToken)],
    {}, 'API §4; SEC-02'),
  add(13, 'Cart POST rejects a syntactically invalid bearer credential', 'Access', [write('invalid', item, invalidToken)],
    {}, 'API §4; SEC-02'),
  add(14, 'Add acknowledgement matches the message-only schema', 'Schema', [write('cart_repeat', item, [
    ...added, check('Message only', 'exactKeys(json, ["message"])'),
  ])], {}, 'API §4.2; observed acknowledgement shape'),
  add(15, 'Cart rows expose numeric price and integer quantity', 'Schema', [
    read('cart_other', [...cartOk, check('Numeric fields', 'json.length === 1 && Number.isFinite(json[0].price) && Number.isInteger(json[0].quantity)')]),
  ]),
  add(16, 'Quantity 0 is rejected and does not enter the cart', 'Boundary', [
    write('cart_invalid', {...item, quantity: 0}, rejected),
    read('cart_invalid', [...cartOk, empty]),
  ], {...malformed('quantity'), defect: 'HW06-03'}, 'FR-06 positive integer; API §4.2'),
  invalidBody(17, 'A negative quantity is rejected', {...item, quantity: -1}, 'quantity', {defect: 'HW06-03'}),
  invalidBody(18, 'A fractional quantity is rejected', {...item, quantity: 1.5}, 'quantity', {defect: 'HW06-03'}),
  invalidBody(19, 'A nonnumeric quantity string is rejected', {...item, quantity: 'two'}, 'quantity', {defect: 'HW06-03'}),
  invalidBody(20, 'A null quantity is rejected', {...item, quantity: null}, 'quantity', {defect: 'HW06-03'}),
  invalidBody(21, 'A missing quantity is rejected', {id: item.id, name: item.name, price: item.price}, 'quantity', {defect: 'HW06-03'}),
  invalidBody(22, 'A boolean quantity is rejected', {...item, quantity: true}, 'quantity', {defect: 'HW06-03'}),
  invalidBody(23, 'A missing product ID is rejected', {name: item.name, price: item.price, quantity: 1}, 'id'),
  invalidBody(24, 'Product ID 0 is rejected', {...item, id: 0}, 'id'),
  invalidBody(25, 'A nonnumeric product ID is rejected', {...item, id: 'product'}, 'id'),
  invalidBody(26, 'An empty product name is rejected', {...item, name: ''}, 'name'),
  invalidBody(27, 'A non-text product name is rejected', {...item, name: 123}, 'name'),
  invalidBody(28, 'A missing product name is rejected', {id: item.id, price: item.price, quantity: 1}, 'name'),
  invalidBody(29, 'A nonnumeric price is rejected', {...item, price: 'thirty'}, 'price'),
  invalidBody(30, 'A null price is rejected', {...item, price: null}, 'price'),
  invalidBody(31, 'A missing price is rejected', {id: item.id, name: item.name, quantity: 1}, 'price'),
  invalidBody(32, 'An empty JSON object is rejected', {}, 'body'),
  invalidBody(33, 'An array is rejected in place of the item object', [item], 'body'),
  add(34, 'Rejected write without authentication does not change another customer’s cart', 'State', [
    request('GET', path, {account: 'cart_other', checks: cartOk, capture: {key: 'cartPrior', expression: 'json'}}),
    write(undefined, item, noToken),
    read('cart_other', [...cartOk, check('Authorized snapshot unchanged', 'JSON.stringify(json) === read("cartPrior")')]),
  ], {}, 'FR-07; API §4; SEC-02'),
  add(35, 'A second addition merges correctly for an independent account', 'State', [
    write('cart_repeat', item, added),
    read('cart_repeat', [...cartOk, length(1), rowsFor(1, 1, 2)]),
  ], {defect: 'HW06-02'}),
];
