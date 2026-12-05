import { array, check, clientError, jsonContent, makeCase, object, productShape, request, status } from './shared.mjs';

const listPath = '/api/products';
const first = { id: 1, name: 'iPhone 15 Pro Max', price: 30000000, category_id: 1 };
const second = { id: 2, name: 'Samsung Galaxy S24 Ultra', price: 28000000, category_id: 1 };
const previousName = 'HW06 Fixture Atlas';
const revisedName = 'HW06 Fixture Voyager';
const productFixture = {name: previousName, price: 125000, description: 'Isolated catalog fixture', imageUrl: '', category_id: 1};
const listCheck = [status(200), jsonContent, array];
const listShape = check('All rows have the product JSON schema',
  `Array.isArray(json) && json.every(value => ${productShape})`);
const detailShape = check('Detail has the product JSON schema',
  `((value) => ${productShape})(json)`);
const seedIds = check('All five fixture IDs',
  'Array.isArray(json) && json.map(row => row.id).sort((a, b) => a - b).join(",") === "1,2,3,4,5"');
const noRows = (label = 'Empty product array') => check(label, 'Array.isArray(json) && json.length === 0');
const idsAre = ids => check(`Matching IDs = ${ids.join(', ')}`,
  `Array.isArray(json) && json.map(row => row.id).sort((a, b) => a - b).join(",") === ${JSON.stringify(ids.join(','))}`);
const field = (key, value) => check(`Expected fixture ${key}`, `isObject(json) && json[${JSON.stringify(key)}] === ${JSON.stringify(value)}`);

function find(search, checks, options = {}) {
  return request('GET', listPath, { query: search === undefined ? [] : [['search', search]], checks, ...options });
}
function detail(id, checks, options = {}) {
  return request('GET', `${listPath}/${id}`, { checks, ...options });
}
function add(index, title, dimension, steps, review = {}, reference = 'FR-05; API §3.1') {
  return makeCase('A', index, title, dimension, reference, steps, review);
}

export const catalogCases = [
  add(1, 'List products without a search parameter', 'Domain', [find(undefined, [...listCheck, seedIds])], {baseline: true}),
  add(2, 'Exact full-name search', 'Domain', [find(first.name, [...listCheck, idsAre([1])])], {baseline: true}),
  add(3, 'Search by a prefix', 'Domain', [find('Samsung', [...listCheck, idsAre([2])])], {baseline: true}),
  add(4, 'Search by a substring inside the name', 'Domain', [find('Book Pro', [...listCheck, idsAre([3])])]),
  add(5, 'Search with different ASCII letter case', 'Domain', [find('iphone', [...listCheck, idsAre([1])])], {
    original: 'Assert case-insensitive search for every locale.',
    verdict: 'INCOMPLETE', reason: 'FR-05 does not define Unicode case folding.',
    change: 'Check the declared ASCII behavior for the pinned SQLite fixture only.',
  }),
  add(6, 'Accented Vietnamese search text', 'Domain', [find('Bàn phím', [...listCheck, idsAre([5])])]),
  add(7, 'Term with spaces and a digit', 'Domain', [find('Pro 2', [...listCheck, idsAre([4])])]),
  add(8, 'Search term has multiple matches', 'Domain', [find('Pro', [...listCheck, idsAre([1, 3, 4])])]),
  add(9, 'Unknown term returns no rows', 'Domain', [find('HW06_No_Match_23120231', [...listCheck, noRows()])], {baseline: true}),
  add(10, 'Search with exactly one character', 'Boundary', [find('Q', [...listCheck, idsAre([5])])]),
  add(11, 'An empty search behaves as no filter', 'Boundary', [find('', [...listCheck, seedIds])], {
    original: 'Treat an empty optional search as an invalid request.',
    verdict: 'INVALID', reason: 'The query is optional and the specification says nothing about rejecting blank values.',
    change: 'Check the declared compatibility oracle that an empty term leaves the collection unfiltered.',
  }),
  add(12, 'A long unmatched search remains a valid empty collection', 'Boundary',
    [find('AbsentProduct'.repeat(16), [...listCheck, noRows()])]),
  add(13, 'Numeric characters are matched as text', 'Domain', [find('24', [...listCheck, idsAre([2])])]),
  add(14, 'Category text alone does not select products by category', 'Domain',
    [find('Phụ kiện', [...listCheck, noRows()])]),
  add(15, 'List returns a consistent product schema for each fixture', 'Schema', [find(undefined, [...listCheck, listShape])], {baseline: true}),
  add(16, 'Empty search result is an empty JSON array', 'Schema',
    [find('no-schema-match-2026', [...listCheck, check('Exactly []', 'JSON.stringify(json) === "[]"')])]),
  add(17, 'Catalog is readable without a login', 'Access', [find('iPhone', [...listCheck, idsAre([1])])], {},
    'FR-05; API §3.1; public catalog'),
  add(18, 'Perform two searches without carrying over the first filter', 'State', [
    find('Galax', [...listCheck, idsAre([2])]), find('AirPods', [...listCheck, idsAre([4])]),
  ]),
  add(19, 'Detail of the smallest existing positive ID', 'Boundary',
    [detail(1, [status(200), jsonContent, object, field('id', 1)])], {baseline: true}, 'FR-06; API §3.2'),
  add(20, 'Detail of the highest seeded ID', 'Boundary', [detail(5, [status(200), field('id', 5)])], {}, 'FR-06; API §3.2'),
  add(21, 'Detail retains the fixture name', 'Domain', [detail(3, [status(200), field('name', 'MacBook Pro M3')])], {}, 'FR-06; API §3.2'),
  add(22, 'Even-ID product price remains numeric', 'Schema',
    [detail(2, [status(200), jsonContent, field('price', second.price)])],
    {defect: 'HW06-01'}, 'FR-06; API §3.2; numeric product price in §3.3'),
  add(23, 'Odd-ID detail has the full product schema', 'Schema',
    [detail(1, [status(200), jsonContent, detailShape])], {baseline: true}, 'FR-06; API §3.2'),
  add(24, 'A missing positive ID is reported as a failure', 'Domain',
    [detail(900001, [jsonContent, clientError])], {
      original: 'Require the exact undocumented 404 status for a missing product ID.',
      verdict: 'INCOMPLETE', reason: 'The endpoint has no error-status table.',
      change: 'Declare a client-error contract assumption and record an HTTP 200 empty object separately.',
    }, 'FR-06; API §3.2; proposed missing-resource HTTP oracle'),
  add(25, 'Product ID zero is outside the seeded positive domain', 'Boundary',
    [detail(0, [jsonContent, clientError])], {}, 'API §3.2; proposed ID error oracle'),
  add(26, 'Negative product ID cannot resolve to a product', 'Domain',
    [detail(-1, [jsonContent, clientError])], {}, 'API §3.2; proposed ID error oracle'),
  add(27, 'Fractional product ID cannot resolve to a product', 'Domain',
    [detail('1.25', [jsonContent, clientError])], {}, 'API §3.2; proposed ID error oracle'),
  add(28, 'Alphabetic product ID cannot resolve to a product', 'Domain',
    [detail('catalog', [jsonContent, clientError])], {}, 'API §3.2; proposed ID error oracle'),
  add(29, 'Very large numeric ID is handled as a missing resource', 'Boundary',
    [detail('999999999999999999999', [jsonContent, clientError])], {}, 'API §3.2; proposed ID error oracle'),
  add(30, 'Product detail includes the display description', 'Schema',
    [detail(1, [status(200), check('Nonempty description string', 'typeof json?.description === "string" && json.description.length > 0')])],
    {}, 'FR-06; API §3.2'),
  add(31, 'Product detail includes an HTTP(S) image URL', 'Schema',
    [detail(1, [status(200), check('HTTP(S) image URL', 'typeof json?.imageUrl === "string" && /^https?:\\/\\//.test(json.imageUrl)')])],
    {}, 'FR-06; API §3.2'),
  add(32, 'Detail identifies the fixture category', 'Schema',
    [detail(1, [status(200), field('category_id', first.category_id)])], {}, 'FR-06; API §3.2'),
  add(33, 'Search reflects creation, rename, and removal of one fixture', 'State', [
    find(previousName, [...listCheck, noRows()]),
    request('POST', listPath, {account: 'admin', body: productFixture, checks: [
      status(200), check('Disposable product ID is present', 'Number.isInteger(json?.id) && json.id > 5'),
    ], capture: {key: 'temporaryProduct', expression: 'json.id'}}),
    find(previousName, [...listCheck, check('Created product is searchable',
      'json.length === 1 && json[0].id === Number(read("temporaryProduct"))')]),
    request('PUT', `${listPath}/{{temporaryProduct}}`,
      {account: 'admin', body: {...productFixture, name: revisedName}, checks: [status(200)]}),
    find(previousName, [...listCheck, noRows('Previous name no longer matches')]),
    find(revisedName, [...listCheck, check('Renamed product retains ID',
      'json.length === 1 && json[0].id === Number(read("temporaryProduct"))')]),
    request('DELETE', `${listPath}/{{temporaryProduct}}`, {account: 'admin', checks: [status(200)]}),
    find(revisedName, [...listCheck, noRows('Removed product no longer matches')]),
  ], {}, 'FR-05; API §3.1; §3.3 for fixture setup and cleanup'),
  add(34, 'List and detail have the same product price type and value', 'Schema', [
    find(second.name, [...listCheck, idsAre([2])], {capture: {key: 'catalogPrice', expression: 'json[0].price'}}),
    detail(2, [status(200), check('Price equals list value without type coercion', 'JSON.stringify(json?.price) === read("catalogPrice")')]),
  ], {defect: 'HW06-01'}, 'FR-05, FR-06; API §3.1–3.2'),
  add(35, 'Unauthenticated detail is publicly readable with the same price', 'Access',
    [detail(1, [status(200), field('price', first.price)])], {}, 'FR-06; API §3.2; public catalog'),
];
