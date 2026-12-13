import type { Category, MenuItem, Settings, Table } from './types';

const rs = (n: number) => n * 100;

export const seedSettings: Settings = {
  name: 'DEMORESTO',
  tagline: { en: 'Momo, Thakali & Newari khaja', ne: 'मःम, थकाली र नेवारी खाजा' },
  address: 'Jhamsikhel, Lalitpur',
  phone: '01-5550123',
  pan: '609876543',
  wifi: { ssid: 'DEMORESTO_Guest', password: 'momo@2026', security: 'WPA' },
  serviceChargePct: 10,
  vatPct: 13,
  vatOnServiceCharge: true,
  payments: [
    { id: 'fonepay', label: 'Fonepay', qrPayload: 'DEMO-FONEPAY-MERCHANT-DEMORESTO', enabled: true },
    { id: 'khalti', label: 'Khalti', qrPayload: 'DEMO-KHALTI-MERCHANT-DEMORESTO', enabled: true },
    { id: 'esewa', label: 'eSewa', qrPayload: 'DEMO-ESEWA-MERCHANT-DEMORESTO', enabled: true },
  ],
};

export const seedTables: Table[] = Array.from({ length: 12 }, (_, i) => ({
  id: `t${i + 1}`,
  number: i + 1,
  token: `demo-table-${i + 1}`,
}));

export const seedCategories: Category[] = [
  { id: 'momo', name: { en: 'Momo', ne: 'मःम' }, sort: 1 },
  { id: 'thakali', name: { en: 'Thakali', ne: 'थकाली' }, sort: 2 },
  { id: 'noodles', name: { en: 'Noodles', ne: 'चाउमिन र थुक्पा' }, sort: 3 },
  { id: 'newari', name: { en: 'Newari khaja', ne: 'नेवारी खाजा' }, sort: 4 },
  { id: 'drinks', name: { en: 'Drinks', ne: 'पेय' }, sort: 5 },
  { id: 'sweets', name: { en: 'Sweets', ne: 'मिठाई' }, sort: 6 },
];

const plate = (half: number, full: number) => [
  { id: 'half', label: { en: 'Half plate (5 pcs)', ne: 'आधा प्लेट (५ वटा)' }, price: rs(half) },
  { id: 'full', label: { en: 'Full plate (10 pcs)', ne: 'पूरा प्लेट (१० वटा)' }, price: rs(full) },
];
const cheese = { id: 'cheese', label: { en: 'Extra cheese', ne: 'थप चिज' }, price: rs(60) };
const achar = { id: 'achar', label: { en: 'Extra achar', ne: 'थप अचार' }, price: rs(30) };
const egg = { id: 'egg', label: { en: 'Add fried egg', ne: 'फ्राइड अण्डा थप्नुहोस्' }, price: rs(50) };

type Seed = Omit<MenuItem, 'photo' | 'soldOut' | 'variants' | 'addons' | 'allowLessSpicy' | 'popular'> &
  Partial<Pick<MenuItem, 'variants' | 'addons' | 'allowLessSpicy' | 'popular' | 'soldOut'>>;

const items: Seed[] = [
  // Momo
  { id: 'buff-steam-momo', categoryId: 'momo', name: { en: 'Buff steam momo', ne: 'बफ स्टिम मःम' }, desc: { en: 'Hand-pleated buffalo momo with sesame-tomato achar.', ne: 'तिल र गोलभेडाको अचारसँग हातले बेरेको बफ मःम।' }, price: 0, variants: plate(180, 320), addons: [cheese, achar], isVeg: false, spiceLevel: 1, allowLessSpicy: true, popular: true, ratingAvg: 4.8, ratingCount: 312 },
  { id: 'chicken-steam-momo', categoryId: 'momo', name: { en: 'Chicken steam momo', ne: 'चिकेन स्टिम मःम' }, desc: { en: 'Juicy chicken and spring onion, steamed to order.', ne: 'अर्डरपछि पकाइएको रसिलो चिकेन मःम।' }, price: 0, variants: plate(160, 290), addons: [cheese, achar], isVeg: false, spiceLevel: 1, allowLessSpicy: true, popular: true, ratingAvg: 4.7, ratingCount: 268 },
  { id: 'veg-steam-momo', categoryId: 'momo', name: { en: 'Veg steam momo', ne: 'भेज स्टिम मःम' }, desc: { en: 'Cabbage, carrot and paneer with ginger and coriander.', ne: 'बन्दा, गाजर र पनिर, अदुवा र धनियाँसँग।' }, price: 0, variants: plate(130, 240), addons: [cheese, achar], isVeg: true, spiceLevel: 1, allowLessSpicy: true, ratingAvg: 4.4, ratingCount: 141 },
  { id: 'jhol-momo', categoryId: 'momo', name: { en: 'Jhol momo', ne: 'झोल मःम' }, desc: { en: 'Chicken momo in a warm, tangy sesame-timur broth.', ne: 'तातो, अमिलो तिल-टिमुरको झोलमा चिकेन मःम।' }, price: rs(340), addons: [cheese], isVeg: false, spiceLevel: 2, allowLessSpicy: true, popular: true, ratingAvg: 4.9, ratingCount: 402 },
  { id: 'c-momo', categoryId: 'momo', name: { en: 'C-momo', ne: 'सी-मःम' }, desc: { en: 'Fried momo tossed with chilli, capsicum and onion.', ne: 'खुर्सानी, भेडे खुर्सानी र प्याजसँग भुटेको मःम।' }, price: rs(360), addons: [cheese], isVeg: false, spiceLevel: 3, allowLessSpicy: true, ratingAvg: 4.6, ratingCount: 190 },
  { id: 'kothey-momo', categoryId: 'momo', name: { en: 'Kothey momo', ne: 'कोठे मःम' }, desc: { en: 'Pan-fried on one side: crisp bottom, soft top.', ne: 'एकातिर मात्र तारेको: तल कुरकुरे, माथि नरम।' }, price: rs(340), addons: [achar], isVeg: false, spiceLevel: 1, allowLessSpicy: true, ratingAvg: 4.5, ratingCount: 97 },
  { id: 'paneer-cheese-momo', categoryId: 'momo', name: { en: 'Paneer cheese momo', ne: 'पनिर चिज मःम' }, desc: { en: 'Paneer, mozzarella and green chilli. Melts when you bite.', ne: 'पनिर, मोजारेला र हरियो खुर्सानी।' }, price: rs(300), isVeg: true, spiceLevel: 1, allowLessSpicy: true, ratingAvg: 4.3, ratingCount: 64 },
  { id: 'fried-veg-momo', categoryId: 'momo', name: { en: 'Fried veg momo', ne: 'फ्राइड भेज मःम' }, desc: { en: 'Golden deep-fried veg momo with mayo and achar.', ne: 'मायो र अचारसँग सुनौलो तारेको भेज मःम।' }, price: rs(260), isVeg: true, spiceLevel: 0, ratingAvg: 4.1, ratingCount: 52, soldOut: true },
  // Thakali
  { id: 'veg-thakali', categoryId: 'thakali', name: { en: 'Veg Thakali set', ne: 'भेज थकाली सेट' }, desc: { en: 'Rice, black dal, gundruk, seasonal tarkari, saag and three achars. Refills on dal and rice.', ne: 'भात, कालो दाल, गुन्द्रुक, मौसमी तरकारी, साग र तीन अचार। दाल-भात थप पाइन्छ।' }, price: rs(450), isVeg: true, spiceLevel: 1, allowLessSpicy: true, popular: true, ratingAvg: 4.7, ratingCount: 220 },
  { id: 'chicken-thakali', categoryId: 'thakali', name: { en: 'Chicken Thakali set', ne: 'चिकेन थकाली सेट' }, desc: { en: 'The full Thakali spread with local chicken curry.', ne: 'लोकल कुखुराको मासुसहित पूरा थकाली खाना।' }, price: rs(590), isVeg: false, spiceLevel: 2, allowLessSpicy: true, popular: true, ratingAvg: 4.8, ratingCount: 287 },
  { id: 'mutton-thakali', categoryId: 'thakali', name: { en: 'Mutton Thakali set', ne: 'खसी थकाली सेट' }, desc: { en: 'Slow-cooked khasi curry, bone-in, with the full set.', ne: 'बिस्तारै पकाइएको खसीको मासुसहित पूरा सेट।' }, price: rs(750), isVeg: false, spiceLevel: 2, allowLessSpicy: true, ratingAvg: 4.8, ratingCount: 133 },
  { id: 'dhido-set', categoryId: 'thakali', name: { en: 'Dhido set', ne: 'ढिँडो सेट' }, desc: { en: 'Buckwheat dhido with ghee, gundruk jhol and local chicken.', ne: 'घिउ, गुन्द्रुकको झोल र लोकल कुखुरासँग फापरको ढिँडो।' }, price: rs(620), isVeg: false, spiceLevel: 2, allowLessSpicy: true, ratingAvg: 4.6, ratingCount: 88 },
  // Noodles
  { id: 'chicken-chowmein', categoryId: 'noodles', name: { en: 'Chicken chowmein', ne: 'चिकेन चाउमिन' }, desc: { en: 'Wok-tossed noodles with chicken and crunchy veg.', ne: 'कडाइमा भुटेको चिकेन र तरकारी चाउमिन।' }, price: 0, variants: [ { id: 'half', label: { en: 'Half', ne: 'आधा' }, price: rs(140) }, { id: 'full', label: { en: 'Full', ne: 'पूरा' }, price: rs(220) } ], addons: [egg], isVeg: false, spiceLevel: 1, allowLessSpicy: true, ratingAvg: 4.3, ratingCount: 118 },
  { id: 'veg-thukpa', categoryId: 'noodles', name: { en: 'Veg thukpa', ne: 'भेज थुक्पा' }, desc: { en: 'Hand-pulled noodles in a hot vegetable broth.', ne: 'तातो तरकारी झोलमा हातले तानेको चाउचाउ।' }, price: rs(220), addons: [egg], isVeg: true, spiceLevel: 1, allowLessSpicy: true, ratingAvg: 4.4, ratingCount: 76 },
  { id: 'keema-noodles', categoryId: 'noodles', name: { en: 'Keema noodles', ne: 'किमा नुडल्स' }, desc: { en: 'Noodles with spiced buff mince and spring onion.', ne: 'मसलेदार बफ किमा र हरियो प्याजसँग चाउचाउ।' }, price: rs(260), addons: [egg], isVeg: false, spiceLevel: 2, allowLessSpicy: true, ratingAvg: 4.2, ratingCount: 45 },
  // Newari
  { id: 'samay-baji', categoryId: 'newari', name: { en: 'Samay baji set', ne: 'समय बजी सेट' }, desc: { en: 'Beaten rice, choila, bara, black soybeans, egg and aalu.', ne: 'चिउरा, छोयला, बारा, भटमास, अण्डा र आलु।' }, price: rs(480), isVeg: false, spiceLevel: 2, allowLessSpicy: true, popular: true, ratingAvg: 4.8, ratingCount: 156 },
  { id: 'buff-choila', categoryId: 'newari', name: { en: 'Buff choila', ne: 'बफ छोयला' }, desc: { en: 'Flame-grilled buff, mustard oil, fenugreek and fresh chilli.', ne: 'आगोमा पोलेको बफ, तोरीको तेल, मेथी र खुर्सानी।' }, price: rs(340), isVeg: false, spiceLevel: 3, ratingAvg: 4.7, ratingCount: 99 },
  { id: 'bara', categoryId: 'newari', name: { en: 'Bara with egg', ne: 'अण्डासहितको बारा' }, desc: { en: 'Black lentil patty, cooked on the tawa with an egg.', ne: 'तावामा पकाएको मासको बारा, अण्डासहित।' }, price: rs(180), isVeg: false, spiceLevel: 0, ratingAvg: 4.5, ratingCount: 71 },
  { id: 'aloo-sadeko', categoryId: 'newari', name: { en: 'Aloo sadeko', ne: 'आलु साँधेको' }, desc: { en: 'Boiled potatoes tossed with timur, chilli and lemon.', ne: 'टिमुर, खुर्सानी र कागतीसँग साँधेको आलु।' }, price: rs(150), isVeg: true, spiceLevel: 2, allowLessSpicy: true, ratingAvg: 4.4, ratingCount: 58 },
  { id: 'chicken-sekuwa', categoryId: 'newari', name: { en: 'Chicken sekuwa', ne: 'कुखुराको सेकुवा' }, desc: { en: 'Charcoal-grilled skewers with beaten rice and achar.', ne: 'कोइलामा पोलेको सेकुवा, चिउरा र अचारसँग।' }, price: rs(380), isVeg: false, spiceLevel: 2, allowLessSpicy: true, ratingAvg: 4.6, ratingCount: 84 },
  // Drinks
  { id: 'masala-chiya', categoryId: 'drinks', name: { en: 'Masala chiya', ne: 'मसला चिया' }, desc: { en: 'Milk tea brewed with cardamom, clove and ginger.', ne: 'अलैंची, ल्वाङ र अदुवा हालेको दूध चिया।' }, price: rs(70), isVeg: true, spiceLevel: 0, popular: true, ratingAvg: 4.9, ratingCount: 510 },
  { id: 'sweet-lassi', categoryId: 'drinks', name: { en: 'Sweet lassi', ne: 'मीठो लस्सी' }, desc: { en: 'Thick, chilled curd lassi topped with dry fruit.', ne: 'ड्राई फ्रुट राखेको बाक्लो, चिसो लस्सी।' }, price: rs(160), isVeg: true, spiceLevel: 0, ratingAvg: 4.6, ratingCount: 122 },
  { id: 'lemon-mint-soda', categoryId: 'drinks', name: { en: 'Lemon mint soda', ne: 'लेमन मिन्ट सोडा' }, desc: { en: 'Fresh lemon, crushed mint and soda. Sweet or salted.', ne: 'ताजा कागती, पुदिना र सोडा।' }, price: rs(140), isVeg: true, spiceLevel: 0, ratingAvg: 4.3, ratingCount: 47 },
  { id: 'himalayan-coffee', categoryId: 'drinks', name: { en: 'Himalayan coffee', ne: 'हिमालयन कफी' }, desc: { en: 'Single-origin Gulmi beans, brewed strong.', ne: 'गुल्मीको कफी, कडा बनाइएको।' }, price: rs(180), isVeg: true, spiceLevel: 0, ratingAvg: 4.5, ratingCount: 66 },
  // Sweets
  { id: 'juju-dhau', categoryId: 'sweets', name: { en: 'Juju dhau', ne: 'जुजु धौ' }, desc: { en: 'Bhaktapur "king curd", set in a clay pot.', ne: 'माटोको कटौरामा जमाइएको भक्तपुरको जुजु धौ।' }, price: rs(150), isVeg: true, spiceLevel: 0, popular: true, ratingAvg: 4.9, ratingCount: 201 },
  { id: 'kheer', categoryId: 'sweets', name: { en: 'Kheer', ne: 'खीर' }, desc: { en: 'Slow-cooked rice pudding with cardamom, cashew and raisin.', ne: 'अलैंची, काजु र किसमिससहित बिस्तारै पकाएको खीर।' }, price: rs(140), isVeg: true, spiceLevel: 0, ratingAvg: 4.5, ratingCount: 58 },
  { id: 'gulab-jamun', categoryId: 'sweets', name: { en: 'Gulab jamun', ne: 'गुलाब जामुन' }, desc: { en: 'Two warm milk dumplings in rose-cardamom syrup.', ne: 'गुलाब-अलैंचीको चासनीमा दुईवटा तातो गुलाब जामुन।' }, price: rs(120), isVeg: true, spiceLevel: 0, ratingAvg: 4.2, ratingCount: 33 },
];

export const seedMenu: MenuItem[] = items.map((i) => ({
  variants: [],
  addons: [],
  allowLessSpicy: false,
  popular: false,
  soldOut: false,
  ...i,
  photo: `/menu/${i.id}.jpg`,
}));
