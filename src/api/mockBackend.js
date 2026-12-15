// In-browser stand-in for the Quick Deliver API, so the app runs as a plain static site.
// It mirrors the real backend: same endpoints, response shapes, role rules and error messages.
// Data lives in localStorage (clear the site data to reset it).
// Set VITE_USE_REAL_API=true to talk to a real backend instead.
//
// Demo logins (password 1234):  test@test.com (customer)   testagent@test.com (agent)   admin@test.com (admin)

const DB_KEY = 'qd_mock_db_v1';
const PASSWORD = '1234';
const TRANSITIONS = { accepted: 'in-transit', 'in-transit': 'delivered' };

const hex = () => Array.from(crypto.getRandomValues(new Uint8Array(12)), (b) => b.toString(16).padStart(2, '0')).join('');
const iso = (ms) => new Date(ms).toISOString().replace('Z', '');
const minutes = (n) => n * 60 * 1000;

const fail = (status, detail) => {
  const error = new Error(detail);
  error.response = { status, statusText: detail, data: { detail } };
  return error;
};

// ---------------------------------------------------------------------------------------------
// seed data
// ---------------------------------------------------------------------------------------------
const seed = () => {
  const now = Date.now();
  const user = (name, email, phone, age, gender, role) => ({ id: hex(), name, email_address: email, phone_number: phone, age, gender, role, password: PASSWORD });

  const customer = user('Test Customer', 'test@test.com', '9000000001', 27, 'female', 'customer');
  const agent = user('Test Agent', 'testagent@test.com', '9000000002', 31, 'male', 'agent');
  const admin = user('Admin User', 'admin@test.com', '9000000003', 35, 'other', 'admin');
  const customer2 = user('Rohan Mehta', 'rohan@demo.com', '9000000004', 34, 'male', 'customer');
  const customer3 = user('Ananya Rao', 'ananya@demo.com', '9000000005', 29, 'female', 'customer');
  const agent2 = user('Meera Nair', 'meera@demo.com', '9000000006', 28, 'female', 'agent');
  const users = [customer, agent, admin, customer2, customer3, agent2];

  const deliveries = [];
  const add = (cust, drv, pickup, drop, item, phone, status, minutesAgo) => {
    const requested = now - minutes(minutesAgo);
    const d = {
      id: hex(), customer_id: cust.id, driver_id: drv ? drv.id : null, pickup_location: pickup, drop_location: drop,
      item_description: item, phone_number: phone, status, requested_at: iso(requested), accepted_at: null, delivered_at: null,
    };
    if (drv) d.accepted_at = iso(requested + minutes(12));
    if (status === 'delivered') d.delivered_at = iso(requested + minutes(95));
    deliveries.push(d);
    return d;
  };

  // test customer: all four stages, so every screen has something to show
  const d1 = add(customer, agent, 'Koregaon Park, Pune', 'Baner, Pune', 'Box of documents', customer.phone_number, 'delivered', 60 * 26);
  const d2 = add(customer, agent2, 'FC Road, Pune', 'Kothrud, Pune', 'Pair of running shoes', customer.phone_number, 'delivered', 60 * 70);
  add(customer, agent, 'Hinjewadi Phase 1, Pune', 'Viman Nagar, Pune', 'Birthday cake', customer.phone_number, 'in-transit', 55);
  add(customer, agent, 'Camp, Pune', 'Aundh, Pune', 'Laptop charger', customer.phone_number, 'accepted', 25);
  add(customer, null, 'Shivajinagar, Pune', 'Wakad, Pune', 'Houseplant', customer.phone_number, 'pending', 8);

  // other customers, so the app-wide stats and the agent's pending list look busy
  const d6 = add(customer2, agent, 'Magarpatta, Pune', 'Kalyani Nagar, Pune', 'Office stationery', customer2.phone_number, 'delivered', 60 * 40);
  const d7 = add(customer2, agent, 'Kharadi, Pune', 'Hadapsar, Pune', 'Grocery bag', customer2.phone_number, 'delivered', 60 * 48);
  const d8 = add(customer3, agent2, 'Balewadi, Pune', 'Pashan, Pune', 'Gift hamper', customer3.phone_number, 'delivered', 60 * 52);
  add(customer3, agent2, 'Deccan, Pune', 'Sadashiv Peth, Pune', 'Medicine parcel', customer3.phone_number, 'in-transit', 40);
  add(customer2, null, 'Pimpri, Pune', 'Chinchwad, Pune', 'Spare phone cover', customer2.phone_number, 'pending', 15);
  add(customer3, null, 'Viman Nagar, Pune', 'Koregaon Park, Pune', 'Birthday flowers', customer3.phone_number, 'pending', 5);
  add(customer2, null, 'Sinhagad Road, Pune', 'Warje, Pune', 'Board game', customer2.phone_number, 'pending', 3);

  const fb = (d, rating, comment, minutesAfter) => ({
    id: hex(), delivery_id: d.id, customer_id: d.customer_id, driver_id: d.driver_id, rating, comment,
    timestamp: iso(new Date(d.delivered_at + 'Z').getTime() + minutes(minutesAfter)),
  });
  const feedback = [
    fb(d1, 5, 'Quick and careful, thank you!', 20), fb(d6, 4, 'Arrived on time.', 35),
    fb(d7, 5, 'Very polite, packed well.', 15), fb(d8, 4, 'Good service.', 50),
  ];
  // d2 (the other agent) is left without feedback so the test customer can try the feedback form

  return { users, deliveries, feedback };
};

const load = () => {
  try {
    const stored = JSON.parse(localStorage.getItem(DB_KEY));
    if (stored && stored.users && stored.deliveries) return stored;
  } catch { /* fall through and reseed */ }
  const fresh = seed();
  localStorage.setItem(DB_KEY, JSON.stringify(fresh));
  return fresh;
};
const save = (db) => localStorage.setItem(DB_KEY, JSON.stringify(db));

// ---------------------------------------------------------------------------------------------
// helpers
// ---------------------------------------------------------------------------------------------
const bodyOf = (data) => {
  if (!data) return {};
  if (typeof data === 'object') return data;
  try { return JSON.parse(data); } catch { return {}; }
};

const currentUser = (db, config) => {
  const header = typeof config.headers?.get === 'function' ? config.headers.get('Authorization') : config.headers?.Authorization;
  const token = String(header || '').replace(/^Bearer\s+/i, '');
  const user = db.users.find((u) => `mock-${u.id}` === token);
  if (!user) throw fail(401, 'Not authenticated');
  return user;
};

const profile = (u) => ({ user_id: u.id, name: u.name, age: u.age, role: u.role, gender: u.gender, email_address: u.email_address, phone_number: u.phone_number });
const row = (d, extra = {}) => ({
  id: d.id, pickup_location: d.pickup_location, drop_location: d.drop_location, status: d.status,
  phone_number: d.phone_number, requested_at: d.requested_at, ...extra,
});
const feedbackOut = (f) => ({ ...f });

const count = (list, pred) => list.filter(pred).length;

// ---------------------------------------------------------------------------------------------
// routes
// ---------------------------------------------------------------------------------------------
const route = (method, rawUrl, body, config) => {
  const path = '/' + rawUrl.replace(/^https?:\/\/[^/]+/, '').replace(/^\/?api\/?/, '').replace(/^\/+/, '').replace(/\/+$/, '');
  const db = load();
  let m;

  // ----- auth
  if (method === 'post' && path === '/auth/login') {
    const user = db.users.find((u) => u.email_address === body.email_address && u.password === body.password);
    if (!user) throw fail(401, 'Invalid credentials');
    return { access_token: `mock-${user.id}`, token_type: 'bearer', user_id: user.id, role: user.role };
  }
  if (method === 'post' && path === '/auth/register') {
    if (db.users.some((u) => u.email_address === body.email_address)) throw fail(400, 'Email already registered');
    if (db.users.some((u) => u.phone_number === body.phone_number)) throw fail(400, 'Phone number already registered');
    if (!/^\d{10}$/.test(String(body.phone_number || ''))) throw fail(422, 'Phone number must be 10 digits');
    const user = { id: hex(), name: body.name, email_address: body.email_address, phone_number: String(body.phone_number),
      age: Number(body.age), gender: body.gender, role: body.role || 'customer', password: body.password };
    db.users.push(user); save(db);
    return { message: 'User registered successfully', user_id: user.id };
  }
  if (method === 'get' && path === '/auth/me') return profile(currentUser(db, config));

  // ----- app wide stats (no login needed)
  if (method === 'get' && path === '/app-stats') {
    const d = db.deliveries;
    return {
      total_deliveries: d.length, total_pending: count(d, (x) => x.status === 'pending'), total_accepted: count(d, (x) => x.status === 'accepted'),
      total_in_transit: count(d, (x) => x.status === 'in-transit'), total_delivered: count(d, (x) => x.status === 'delivered'),
    };
  }

  // ----- deliveries
  if (method === 'post' && path === '/deliveries') {
    const user = currentUser(db, config);
    if (user.role !== 'customer') throw fail(401, 'Customers can only create delvieries');
    const d = { id: hex(), customer_id: user.id, driver_id: null, pickup_location: body.pickup_location, drop_location: body.drop_location,
      item_description: body.item_description, phone_number: body.phone_number, status: 'pending',
      requested_at: iso(Date.now()), accepted_at: null, delivered_at: null };
    db.deliveries.push(d); save(db);
    return { message: 'Delivery Created', delivery_id: d.id };
  }
  if (method === 'get' && path === '/deliveries/pending') {
    currentUser(db, config);
    const list = db.deliveries.filter((d) => d.status === 'pending')
      .map((d) => ({ id: d.id, pickup_location: d.pickup_location, drop_location: d.drop_location, item_description: d.item_description,
        phone_number: d.phone_number, requested_at: d.requested_at }));
    return { 'Pending deliveries': list };
  }
  if (method === 'get' && path === '/deliveries/my') {
    const user = currentUser(db, config);
    if (user.role !== 'agent') throw fail(403, 'Only driver can see their deliveries');
    return { 'my deliveries': db.deliveries.filter((d) => d.driver_id === user.id).map((d) => row(d)) };
  }
  if (method === 'get' && path === '/deliveries/customer') {
    const user = currentUser(db, config);
    if (user.role !== 'customer') throw fail(403, 'Only customers can see their deliveries');
    return { deliveries: db.deliveries.filter((d) => d.customer_id === user.id).map((d) => row(d, { delivered_at: d.delivered_at })) };
  }
  if (method === 'post' && (m = path.match(/^\/deliveries\/([^/]+)\/accept$/))) {
    const user = currentUser(db, config);
    if (user.role !== 'agent') throw fail(403, 'only delivery agents can accept deliveries');
    const d = db.deliveries.find((x) => x.id === m[1]);
    if (!d) throw fail(404, 'Delivery not found');
    if (d.status !== 'pending') throw fail(400, 'Delivery already accepted');
    d.driver_id = user.id; d.status = 'accepted'; d.accepted_at = iso(Date.now()); save(db);
    return { message: 'Delivery accepted' };
  }
  if (method === 'patch' && (m = path.match(/^\/deliveries\/([^/]+)\/status$/))) {
    const user = currentUser(db, config);
    if (user.role !== 'agent') throw fail(403, 'Only delivery agents can update status');
    const d = db.deliveries.find((x) => x.id === m[1]);
    if (!d) throw fail(404, 'Delivery not found');
    if (d.driver_id !== user.id) throw fail(403, 'You are assigned to this delivery');
    if (TRANSITIONS[d.status] !== body.status) throw fail(400, `Invalid status trasition from ${d.status} to ${body.status}`);
    d.status = body.status;
    if (body.status === 'delivered') d.delivered_at = iso(Date.now());
    save(db);
    return { message: `Status updated to ${body.status}` };
  }
  if (method === 'get' && (m = path.match(/^\/deliveries\/([^/]+)$/))) {
    const user = currentUser(db, config);
    if (user.role !== 'customer') throw fail(403, 'Only customers can view their deliveries');
    const d = db.deliveries.find((x) => x.id === m[1] && x.customer_id === user.id);
    if (!d) throw fail(404, 'Delivery not found');
    return row(d, { delivered_at: d.delivered_at });
  }

  // ----- feedback
  if (method === 'post' && path === '/feedback/submit') {
    const user = currentUser(db, config);
    if (user.role !== 'customer') throw fail(403, 'Only customers can submit feedback');
    const d = db.deliveries.find((x) => x.id === body.delivery_id);
    if (!d) throw fail(404, 'Delivery not found');
    if (d.status !== 'delivered') throw fail(400, "Cannot submit feedback until delivery is marked as 'Delivered'");
    if (d.customer_id !== user.id) throw fail(403, 'You can only submit feedback for your own delivery');
    if (db.feedback.some((f) => f.delivery_id === d.id)) throw fail(400, 'Feedback already submitted for this delivery');
    const rating = Number(body.rating);
    if (!(rating >= 1 && rating <= 5)) throw fail(422, 'Rating must be between 1 and 5');
    const f = { id: hex(), delivery_id: d.id, customer_id: d.customer_id, driver_id: d.driver_id, rating, comment: body.comment || null, timestamp: iso(Date.now()) };
    db.feedback.push(f); save(db);
    return feedbackOut(f);
  }
  if (method === 'get' && (m = path.match(/^\/feedback\/driver\/([^/]+)$/))) return db.feedback.filter((f) => f.driver_id === m[1]).map(feedbackOut);
  if (method === 'get' && (m = path.match(/^\/feedback\/customer\/([^/]+)$/))) return db.feedback.filter((f) => f.customer_id === m[1]).map(feedbackOut);
  if (method === 'get' && (m = path.match(/^\/feedback\/delivery\/([^/]+)$/))) {
    const f = db.feedback.find((x) => x.delivery_id === m[1]);
    if (!f) throw fail(404, 'Feedback not found');
    return feedbackOut(f);
  }

  // ----- per-user stats
  if (method === 'get' && (m = path.match(/^\/driver\/([^/]+)\/average-rating$/))) {
    const list = db.feedback.filter((f) => f.driver_id === m[1]);
    const avg = list.length ? Math.round((list.reduce((s, f) => s + f.rating, 0) / list.length) * 100) / 100 : 0;
    return { driver_id: m[1], average_rating: avg, total_feedbacks: list.length };
  }
  if (method === 'get' && (m = path.match(/^\/driver\/([^/]+)\/completed-deliveries$/))) {
    const mine = db.deliveries.filter((d) => d.driver_id === m[1]);
    return { driver_id: m[1], completed_deliveries: count(mine, (d) => d.status === 'delivered'), pending_deliveries: count(mine, (d) => d.status === 'pending') };
  }
  if (method === 'get' && (m = path.match(/^\/customer\/([^/]+)\/feedback-summary$/))) {
    return { customer_id: m[1], total_feedbacks_given: count(db.feedback, (f) => f.customer_id === m[1]) };
  }
  if (method === 'get' && (m = path.match(/^\/customer\/([^/]+)\/deliveries$/))) {
    const mine = db.deliveries.filter((d) => d.customer_id === m[1]);
    return {
      customer_id: m[1], total_deliveries: mine.length, pending: count(mine, (d) => d.status === 'pending'), accepted: count(mine, (d) => d.status === 'accepted'),
      in_transit: count(mine, (d) => d.status === 'in-transit'), completed: count(mine, (d) => d.status === 'delivered'),
    };
  }

  throw fail(404, `No mock for ${method.toUpperCase()} ${path}`);
};

export const mockAdapter = (config) =>
  new Promise((resolve, reject) => {
    setTimeout(() => {
      try {
        const data = route((config.method || 'get').toLowerCase(), config.url || '', bodyOf(config.data), config);
        resolve({ data, status: 200, statusText: 'OK', headers: {}, config, request: {} });
      } catch (error) {
        reject(error);
      }
    }, 150 + Math.random() * 250); // feels like a real network call
  });
