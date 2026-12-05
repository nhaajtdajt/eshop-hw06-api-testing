import { array, check, jsonContent, request, status } from './shared.mjs';

const products = '/api/products';
const cart = '/api/cart';
const ok = [status(200), jsonContent];
const list = [...ok, array];
const publicProducts = (term, checks = list) => request('GET', products, {
  ...(term === undefined ? {} : {query: [['search', term]]}), checks,
});
const readCart = (account, expected) => request('GET', cart, {
  account, checks: [...list, check(expected.label, expected.expression)],
});
const addCart = (account, body) => request('POST', cart, {account, body, checks: ok});
const rowCount = count => ({label: "Cart has " + count + " row(s)", expression: "json?.length === " + count});
const item = {id: 1, name: 'iPhone 15 Pro Max', price: 30000000, quantity: 1};
const other = {id: 3, name: 'MacBook Pro M3', price: 45000000, quantity: 2};
const initial = {name: 'HW06 Fixture Draft', price: 100000, description: 'Local catalog fixture',
  imageUrl: 'https://example.test/product.png', category_id: 1};
const revised = {...initial, name: 'HW06 Fixture Revised', price: 125000};
const tempDetail = products + '/{{studentFixtureId}}';
const exactIds = (...ids) => check('Result contains only expected product IDs', 'Array.isArray(json) && JSON.stringify(json.map(row => row.id).sort()) === ' + JSON.stringify(JSON.stringify(ids.sort())));
const compare = id => check('Product ' + id + ' has the same six field values and types',
  'isObject(json) && exactKeys(json, ["id","name","price","description","imageUrl","category_id"]) && Object.keys(json).every(key => json[key] === JSON.parse(read("studentCatalog")).find(row => row.id === ' + id + ')?.[key])');

const definitions = [
  ['A-ST-02', 'Compare six list and detail fields across two seeded products', 'Schema', 'FR-05/06; API §3.1–3.2', [
    {...publicProducts(undefined, [...list, check('Products 3 and 4 exist', 'Array.isArray(json) && [3,4].every(id => json.some(row => row.id === id))')]),
      capture: {key: 'studentCatalog', expression: 'json'}},
    request('GET', products + '/3', {checks: [...ok, compare(3)]}),
    request('GET', products + '/4', {checks: [...ok, compare(4)]}),
  ]],
  ['A-ST-04', 'Explore accented lowercase search and leading/trailing whitespace', 'Domain', 'FR-05; API §3.1; provisional case-insensitive expectation', [
    publicProducts('bàn phím', [...list, exactIds(5)]),
    publicProducts(' Samsung ', [...list, check('Whitespace search is empty or selects Samsung only',
      'Array.isArray(json) && (json.length === 0 || (json.length === 1 && json[0].id === 2))')]),
  ]],
  ['A-ST-05', 'Verify search and detail after updating and deleting a disposable product', 'State', 'FR-05/06; API §3.1–3.3', [
    request('POST', products, {account: 'admin', body: initial,
      checks: [...ok, check('Disposable product created', 'Number.isInteger(json?.id) && json.id > 5')],
      capture: {key: 'studentFixtureId', expression: 'json.id'}}),
    request('PUT', tempDetail, {account: 'admin', body: revised, checks: ok}),
    publicProducts(revised.name, [...list, check('Search shows updated name, ID and numeric price',
      'Array.isArray(json) && json.length === 1 && json[0].id === Number(read("studentFixtureId")) && json[0].name === "HW06 Fixture Revised" && json[0].price === 125000')]),
    request('GET', tempDetail, {checks: [...ok, check('Detail shows updated name, ID and numeric price',
      'json?.id === Number(read("studentFixtureId")) && json.name === "HW06 Fixture Revised" && json.price === 125000')]}),
    request('DELETE', tempDetail, {account: 'admin', checks: ok}),
    publicProducts(revised.name, [...list, exactIds()]),
    request('GET', tempDetail, {checks: [jsonContent, check('Deleted product is absent',
      '(status === 404 || status === 200) && json?.id !== Number(read("studentFixtureId"))')]}),
  ]],
  ['B-ST-01', 'Verify that a successful checkout clears the customer cart', 'State', 'FR-07/08; API §4.1–4.3', [
    readCart('cart_main', rowCount(0)),
    publicProducts(undefined, [...list, check('Checkout uses the exact seeded product price',
      'Array.isArray(json) && json.find(row => row.id === 1)?.price === 30000000')]),
    addCart('cart_main', item),
    readCart('cart_main', {label: 'Cart contains exactly the item and its catalog price',
      expression: 'json?.length === 1 && json[0].id === 1 && json[0].quantity === 1 && json[0].price === 30000000'}),
    request('POST', '/api/checkout', {account: 'cart_main', body: {total_amount: 30000000, shipping_address: '123 Le Loi'},
      checks: [...ok, check('Checkout returns a new order ID', 'Number.isInteger(json?.orderId) && json.orderId > 0')]}),
    readCart('cart_main', rowCount(0)),
  ]],
  ['B-ST-04', 'Verify A–B–A adds retain two cart rows with summed quantities', 'State', 'FR-07; API §4.1–4.2', [
    readCart('cart_repeat', rowCount(0)),
    addCart('cart_repeat', item),
    addCart('cart_repeat', other),
    addCart('cart_repeat', {...item, quantity: 3}),
    readCart('cart_repeat', {label: 'ID 1 quantity is 4 and ID 3 quantity is 2 in two rows',
      expression: 'json?.length === 2 && json.filter(row => row.id === 1 && row.quantity === 4).length === 1 && json.filter(row => row.id === 3 && row.quantity === 2).length === 1'}),
  ]],
];

export const studentCases = definitions.map(([id, title, dimension, reference, steps]) =>
  ({id, group: id[0], title, dimension, reference, steps, baseline: false}));
