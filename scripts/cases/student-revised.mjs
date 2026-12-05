import { catalogCases } from './catalog.mjs';
import { adminCases } from './admin.mjs';
import { studentCases } from './student-check.mjs';
import { array, check, jsonContent, request, status } from './shared.mjs';

const products = '/api/products';
const cart = '/api/cart';
const users = '/api/admin/users';
const ok = [status(200), jsonContent];
const list = [...ok, array];
const handled = check('Handled without a redirect or server error', '(status >= 200 && status < 300) || (status >= 400 && status < 500)');
const ids = 'json.map(row => row.id).sort((a, b) => a - b)';
const cartRows = (account, checks = [], capture) => request('GET', cart, {account, checks: [...list, ...checks], capture});
const adminRows = (checks = [], capture) => request('GET', users, {account: 'admin', checks: [...list, ...checks], capture});
const find = (text, expected) => request('GET', products, {query: [['search', text]], checks: [...list, expected]});
const rowCount = n => check('Cart row count is ' + n, 'Array.isArray(json) && json.length === ' + n);
const noRows = check('No product matches the control term', 'Array.isArray(json) && json.length === 0');
const first = {id: 1, name: 'iPhone 15 Pro Max', price: 30000000, quantity: 1};
const third = {id: 3, name: 'MacBook Pro M3', price: 45000000, quantity: 2};
const fifth = {id: 5, name: 'Bàn phím cơ Keychron Q1', price: 4000000, quantity: 1};
const repairEmail = tag => 'hw06.review.' + tag + '@example.test';
const idOf = key => 'Number(read("' + key + '"))';

function signup(tag, key = 'id_' + tag) {
  return request('POST', '/api/register', {
    body: {name: 'HW06 test ' + tag, email: repairEmail(tag), password: '{{fixture_password}}'},
    checks: [...ok, check('Regression fixture account created', 'Number.isInteger(json?.id) && json.id > 2')],
    capture: {key, expression: 'json.id'},
  });
}

function login(email, password, account) {
  return request('POST', '/api/login', {
    body: {email, password},
    checks: [...ok, check('The authorized login returns a session token', 'typeof json?.token === "string" && json.token.length > 0')],
    capture: {key: 'token_' + account, expression: 'json.token'},
  });
}

function customer(tag) {
  return [signup(tag), login(repairEmail(tag), '{{fixture_password}}', tag)];
}

function addCart(account, body) {
  return request('POST', cart, {account, body, checks: ok});
}

function deleteCustomer(idVariable) {
  return request('DELETE', users + '/{{' + idVariable + '}}', {account: 'admin', checks: ok});
}

function ownFixtureProduct(key, name, query, control) {
  const body = {name, price: 125000, description: 'Disposable search fixture', imageUrl: 'https://example.test/catalog.png', category_id: 1};
  return [
    request('POST', products, {
      account: 'admin', body,
      checks: [...ok, check('Disposable search fixture created', 'Number.isInteger(json?.id) && json.id > 5')],
      capture: {key, expression: 'json.id'},
    }),
    find(query, check('Search returns exactly the named fixture', 'Array.isArray(json) && json.length === 1 && json[0].id === ' + idOf(key))),
    find(control, noRows),
    request('DELETE', products + '/{{' + key + '}}', {account: 'admin', checks: ok}),
  ];
}

const revised = [
  ['A-ST-01', 'Search preserves the hyphen in a real catalog name', 'Domain', 'FR-05; API §3.1',
    ownFixtureProduct('id_hyphenProduct', 'HW06 HDMI-2 Adapter', 'HDMI-2', 'HDMI 2')],
  ['A-ST-03', 'Search preserves the literal plus sign in a real catalog name', 'Domain', 'FR-05; API §3.1',
    ownFixtureProduct('id_plusProduct', 'HW06 USB+C Cable', 'USB+C', 'USB C')],
  ['B-ST-02', 'Malformed JSON leaves an existing valid cart unchanged', 'State', 'FR-07; API §4.2; JSON transport', [
    ...customer('cartjson'),
    addCart('cartjson', first),
    cartRows('cartjson', [rowCount(1)], {key:'jsonCartBefore', expression:'json'}),
    request('POST', cart, {account:'cartjson', rawBody:'{', checks:[status(400)]}),
    cartRows('cartjson', [check('Original cart snapshot is retained', 'JSON.stringify(json) === read("jsonCartBefore")')]),
  ]],
  ['B-ST-03', 'Two valid cart lines retain the matching catalog unit prices', 'State', 'FR-05/07; API §3.1 and §4.1–4.2', [
    ...customer('catalogprices'),
    request('GET', products, {checks:list, capture:{key:'priceCatalog', expression:'json'}}),
    addCart('catalogprices', first),
    addCart('catalogprices', third),
    cartRows('catalogprices', [rowCount(2), check('Each valid line keeps the catalog unit price and submitted quantity',
      'Array.isArray(json) && [1,3].every(id => json.filter(row => row.id === id).length === 1) && json.every(row => row.price === JSON.parse(read("priceCatalog")).find(item => item.id === row.id)?.price && row.quantity === (row.id === 1 ? 1 : 2))')]),
  ]],
  ['B-ST-05', 'Valid existing catalog product keeps the same identity in the cart', 'State', 'FR-06/07; API §3.2 and §4.1–4.2', [
    ...customer('catalogidentity'),
    request('GET', products + '/5', {checks:[...ok, check('The existing catalog product matches the fixture',
      'json?.id === 5 && json.price === 4000000')], capture:{key:'cartCatalogItem',expression:'json'}}),
    addCart('catalogidentity', fifth),
    cartRows('catalogidentity', [rowCount(1), check('Cart row has the same ID, name and price as the existing product',
      'Array.isArray(json) && ["id","name","price"].every(key => json[0]?.[key] === JSON.parse(read("cartCatalogItem"))?.[key]) && json[0]?.quantity === 1')]),
  ]],
  ['C-ST-01', 'Authorized list changes by one default customer after registration', 'State', 'FR-01/19; API §1.1 and §6.1', [
    adminRows([], {key:'registrationIDs', expression:ids}),
    signup('roledefault'),
    adminRows([check('One new, default customer appears and all prior IDs are retained',
      'Array.isArray(json) && JSON.stringify(' + ids + ') === JSON.stringify([...JSON.parse(read("registrationIDs")), ' + idOf('id_roledefault') + '].sort((a,b)=>a-b)) && json.some(row => row.id === ' + idOf('id_roledefault') + ' && row.role === "user")')]),
  ]],
  ['C-ST-02', 'Authorized deletion removes only the intended disposable account', 'State', 'FR-19; API §6.1', [
    signup('setdelta'),
    adminRows([check('The target is listed before deletion', 'Array.isArray(json) && json.some(row => row.id === ' + idOf('id_setdelta') + ')')],
      {key:'beforeTargetDelete', expression:ids}),
    deleteCustomer('id_setdelta'),
    adminRows([check('Only the target ID is removed from the entire list',
      'Array.isArray(json) && JSON.stringify(' + ids + ') === JSON.stringify(JSON.parse(read("beforeTargetDelete")).filter(id => id !== ' + idOf('id_setdelta') + '))')]),
  ]],
  ['C-ST-03', 'Administrator can re-authenticate after a routine authorized customer deletion', 'State', 'FR-02/19; API §1.2 and §6.1', [
    signup('sessiontarget'),
    deleteCustomer('id_sessiontarget'),
    login('{{admin_email}}', '{{admin_fixture_password}}', 'admin'),
    adminRows([check('The deleted customer is absent and the administrator role is retained',
      'Array.isArray(json) && !json.some(row => row.id === ' + idOf('id_sessiontarget') + ') && json.some(row => row.role === "admin" && row.email === pm.environment.get("admin_email"))')]),
  ]],
  ['C-ST-04', 'Delete and re-register a disposable identity with a new user ID', 'State', 'FR-01/19; API §1.1 and §6.1', [
    signup('reuseidentity'),
    deleteCustomer('id_reuseidentity'),
    signup('reuseidentity', 'id_recreateduser'),
    adminRows([check('The same email appears once with the new ID and the old ID is absent',
      'Array.isArray(json) && ' + idOf('id_recreateduser') + ' !== ' + idOf('id_reuseidentity') + ' && !json.some(row => row.id === ' + idOf('id_reuseidentity') + ') && json.filter(row => row.email === "hw06.review.reuseidentity@example.test").length === 1 && json.some(row => row.id === ' + idOf('id_recreateduser') + ' && row.email === "hw06.review.reuseidentity@example.test")')]),
  ]],
  ['C-ST-05', 'Authorized listing reflects a legitimate profile update by its owner', 'State', 'FR-04/19; API §2.2 and §6.1', [
    ...customer('profileowner'),
    adminRows([check('The new fixture has no configured shipping address',
      'Array.isArray(json) && json.some(row => row.id === ' + idOf('id_profileowner') + ' && row.shipping_address === null)')]),
    request('PUT', '/api/users/me', {account:'profileowner',
      body:{name:'HW06 test profileowner',shipping_address:'12 Hai Ba Trung',phone:'0901234567'}, checks:ok}),
    adminRows([check('The shipping address changed and the default customer role remains',
      'Array.isArray(json) && json.some(row => row.id === ' + idOf('id_profileowner') + ' && row.shipping_address === "12 Hai Ba Trung" && row.role === "user")')]),
  ]],
].map(([id,title,dimension,reference,steps]) => ({id,group:id[0],title,dimension,reference,steps,baseline:false}));

const catalogRechecks = catalogCases.slice(23,29).map(test => ({
  ...test, title:'Missing or invalid ID yields no product record',
  reference:'FR-06; API §3.2; exact status observed separately',
  steps:[{...test.steps[0], checks:[handled, check('No product object is returned',
    'json === undefined || json === null || (Array.isArray(json) ? json.length === 0 : isObject(json) && !hasKeys(json, ["id","name","price","description","imageUrl","category_id"]))')]}],
}));
const adminRechecks = adminCases.slice(26,32).map(test => ({
  ...test, title:'An absent or invalid target leaves the authorized account list unchanged',
  reference:'FR-19; API §6.1; exact status observed separately',
  steps:[
    adminRows([], {key:'unchangedOracleSet', expression:ids}),
    {...test.steps[0], checks:[handled]},
    adminRows([check('Existing user ID set is unchanged', 'Array.isArray(json) && JSON.stringify(' + ids + ') === read("unchangedOracleSet")')]),
  ],
}));
export const reviewCases = [...studentCases, ...revised, ...catalogRechecks, ...adminRechecks]
  .sort((a,b) => a.id.localeCompare(b.id));

