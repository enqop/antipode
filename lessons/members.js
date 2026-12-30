// The members of the observatory, for the lessons that need a login. Their passwords
// are kept the way passwords should be: with salt, and stirred 100,000 times. The
// passwords stand here in the open only because these people do not exist.

const LIST = [
  ['Carla', 'carla@mail.example', 'saturn1979', '3d94efb7913d48c75157e9f9d4fdcb11', '5d0ec189c48a6dee625ffd900366c081665e492bc1e2da42754c7c543f393400', true],
  ['Omar', 'omar@mail.example', 'comet!', '6fe6e1115a3ad506bf8ade2be2b82320', '456beb3b8b079c075b69f22201f1adbb6db40d7740a90073f8c545ab9e7efd41', true],
  ['Greta', 'greta@mail.example', 'polarstern', 'd0c04c85222389242f631302318b16a0', '2dad9128804c685b87184445bd4d0a77b2df86be8bb8fc8a669fcefecde49a47', true],
  ['Kenji', 'kenji@mail.example', 'a violin in the rain, again', '56f2b88fa329a759c464f9bc2c92bf4e', 'df9092008f2e45837b2a4398fca3616f090530dfa1925a1ad1acd2ebfcd1925b', false],
  ['Lucía', 'lucia@mail.example', 'manzanilla-27', '9f3f21ceee3bd7860ccfb490a245136a', 'f00b20f07056316bdc17a69ad3fab89530c8ebff7594af922589ed03f1f534fb', false],
  ['Rui', 'rui@mail.example', 'bemvindo', '79a5faf6af7e242b9dcf284272e323a9', '4d2c975fa70f403a7467c260ec27db8aa50ef6372e3f19f93b52b357e00adf8c', true],
  ['Ada', 'ada@mail.example', 'ninth planet from the left', '6a87204f467aadd0095e01789647010b', 'f790f47cf317d34b3bb37c488632aeb20a3ff4bcbd807fc711a67cc9ed272b2f', false],
  ['Mia', 'mia@mail.example', 'sunshine8', '9bebae8981c248fcd09c0712be4a1443', '3721903ba593ef8c2db422029914cda05c6034d7705d200a0d2a1d3fcce160cf', true],
  ['Priya', 'priya@mail.example', 'monsoon-window-ladder', '0b0bae9d671f4df57f8239d53d286c33', '0ac790ef3d0728f30467a6df640133abcd5fe807a205e2dc30b5701764bdae2b', false],
  ['Sofia', 'sofia@mail.example', 'letmein22', '507320b261be5b00d183864a1997436a', '55eaae2ec6e4f1ddce1dc7cdadb4489abf226cc7a9c173a8dd0a5b9745c7d7d0', true],
  ['Bruno', 'bruno@mail.example', 'gol-do-brasil', '52dd1f54a4bbd6c7fa55351e64a609e5', '204fcb106075cc191ba6e48c8415bc9ad0feccf7b0f8bf05bebc648be4203111', false],
  ['Ana', 'ana@mail.example', 'atacama atacama atacama', '3ccfcf06920f1b0bcce19a9fe8805a13', '73142b3bdc0c085010a0b7d0341a9817e368eaae282783b8e12e49c372e6d122', false],
  ['Elif', 'elif@mail.example', 'four cats and a lamp', '6acb4349aed66db333bfe3085fb6b198', '123060144f6a844275c76cd7ab94ee263519a8761c0d8c53b640835acd55534c', false],
  ['Jonas', 'jonas@mail.example', 'fussball1', '81a5c5f3a39b36025c61ebd90647c529', '4616e18eed3730f0f7560d88387e1fd82a438546c626fc2c8a698ee3973c8e5e', true],
  ['Hana', 'hana@mail.example', 'quiet-river-stone', '9f428f229a3759c9394950b9af8e594b', 'b31a205b530c12c19c79861449efffb5a61b2697458161c1f9d05b8ffd30e9d9', false],
  ['Tariq', 'tariq@mail.example', 'blue door number nine', 'b7924ba8dd688e39553b3444d7681ab9', 'cb6cd2a6f4cb36b1017261004e2ed8be91bd987e466c54907bc21bbd4481532b', false],
  ['Leila', 'leila@mail.example', 'jasmine-07', '03e4170dc63508fbbf79e2e2a2feba12', 'd14ee70180cb2ac3ef19d48ecc0f2cde101c30a82b48d9cf4354e03e9d083112', false],
  ['Mateo', 'mateo@mail.example', 'futbol10', '86628c05b81491a32d723e034ac2124d', 'a436a0c72249d14885629d792ec10a81967e42cc88bf107908f68937e52a08f7', true],
  ['Nadia', 'nadia@mail.example', 'the bus is late today', '62e264bde13302ac3618822e69514858', '97919dad8afa86c5272c82d06af8dce56f9ccfd2757ec5edd9a24057f94b4d55', false],
  ['Paul', 'paul@mail.example', 'paul1988', '9b9b8dde77f92887fbb56d111d1ed432', 'a8f88e2ee0d15834e3b835ee8f330981949389169516606223cbd3c22a9ec1a4', true],
  ['Rosa', 'rosa@mail.example', 'tomatoes in september', '9754f725a13ea39872d6f3771bc57b07', 'c74de6158f286af20a5c2f1ad2bd6826df3d7534e513b6e64e83dd019bb3d991', false],
  ['Samir', 'samir@mail.example', 'velvet-orbit-spoon', '2289b4a93dd41c7a28f930b3b2799564', '65c24596b539128814d99e648af94a321e2c375a8b7594b41a523df17e6f2c75', false],
  ['Yuki', 'yuki@mail.example', 'yuki0214', 'ba962e8374b4276ec534533ff6e9ec14', '495da16b4d7f3b0f29d9540005b7eb4fbdb8da095c9394d96b6f8446cb7c7fa3', true],
  ['Zoe', 'zoe@mail.example', 'an owl reads the news', '832c632d695264474a7716742cac1e65', '5026adb383c9406cb9f72943e2e09d87f5d1af93eb6f027035b8ee0677bee37b', false],
];
export const MEMBERS = LIST.map(([name, email, password, salt, hash, leaked]) => ({ name, email, password, salt, hash, leaked }));

/** The table, with the first `n` of them. */
export const table = (n = MEMBERS.length, more = '') => `
CREATE TABLE members (email TEXT PRIMARY KEY, name TEXT, salt TEXT, hash TEXT, role TEXT DEFAULT 'member');
INSERT INTO members (email, name, salt, hash) VALUES
${MEMBERS.slice(0, n).map((m) => `  ('${m.email}', '${m.name}', '${m.salt}', '${m.hash}')`).join(',\n')};
CREATE TABLE sessions (id TEXT PRIMARY KEY, email TEXT, name TEXT, role TEXT);
INSERT INTO sessions VALUES ('s-ines-51c2', 'ines@quieto.example', 'Inés', 'staff'), ('s-lucia-7f3e', 'lucia@quieto.example', 'Lucía', 'staff');
${more}`;

const NIGHTS = ['2027-01-04', '2027-01-05', '2027-01-08', '2027-01-09'];
/** What they have booked. All of it lies in the future. */
export const bookings = (who = MEMBERS) => `
CREATE TABLE bookings (id INTEGER PRIMARY KEY, email TEXT, night TEXT, seats INTEGER);
INSERT INTO bookings (email, night, seats) VALUES
${who.map((m, i) => `  ('${m.email}', '${NIGHTS[i % 4]}', ${1 + (i % 3)})`).join(',\n')};`;

const FIRST = ['anna', 'ben', 'chiara', 'david', 'eva', 'farid', 'gita', 'hugo', 'ida', 'joao', 'karin', 'luis', 'maria', 'noah', 'olga', 'pedro', 'quinn', 'ravi', 'sara', 'tom', 'ursula', 'victor', 'wen', 'xenia', 'yara', 'zeno', 'alma', 'bela', 'cora', 'dilan', 'emil', 'freya', 'goran', 'hala', 'ivan', 'jun', 'kaya', 'lena', 'milo', 'nora'];
const LAST = ['abel', 'brandt', 'costa', 'diaz', 'eriksen', 'fontaine', 'garcia', 'haddad', 'ivanova', 'jensen', 'kaplan', 'lopez', 'moreau', 'novak', 'okafor', 'petrov', 'quiroga', 'rossi', 'sato', 'tanaka', 'ueda', 'vidal', 'weber', 'xu', 'yilmaz', 'zhou', 'almeida', 'becker', 'cruz', 'dahl'];
/** Up to 1,200 people who have been here once. */
export const visitors = (n) => Array.from({ length: n }, (_, i) => ({ name: FIRST[i % 40], email: `${FIRST[i % 40]}.${LAST[(i + Math.floor(i / 40)) % 30]}@mail.example` }));
