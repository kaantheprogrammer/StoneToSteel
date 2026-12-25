// Oyunun bütün kuralları ve denge sayıları burada. Hem sunucu hem istemci bu dosyayı kullanır.

export const TICK = 0.1; // saniye
export const MAX_AGE = 6;
export const MAX_POP = 160;
export const ACH_NEEDED = 3; // çağ atlamak için gereken başarım sayısı

export const RES = ['gold', 'food', 'wood', 'stone', 'metal'];
export const RES_NAMES = { gold: 'Para', food: 'Yemek', wood: 'Odun', stone: 'Taş', metal: 'Metal' };

export const TEAM_NAMES = ['Kırmızı Takım', 'Mavi Takım', 'Yeşil Takım', 'Sarı Takım'];
// Her takımın tonları birbirine yakın: kim kiminle bir bakışta belli olsun.
export const TEAM_COLORS = [
  ['#d8412f', '#f0795a', '#a82448', '#ff9f8a'],
  ['#2f6fd8', '#45b3e8', '#4a48c4', '#9cc4ff'],
  ['#2f9e52', '#86c440', '#12806f', '#a9e6a0'],
  ['#e0a91b', '#f2d14e', '#c47a12', '#fff0a0'],
];

export const START_RES = {
  az: { label: 'Az', res: { gold: 150, food: 250, wood: 320, stone: 150, metal: 80 } },
  normal: { label: 'Normal', res: { gold: 300, food: 450, wood: 520, stone: 300, metal: 150 } },
  bol: { label: 'Bol', res: { gold: 1200, food: 1600, wood: 1800, stone: 1300, metal: 900 } },
};

// ---------------------------------------------------------------- Çağlar
// achievements: BU çağdan çıkmak için tamamlanabilecek başarımlar.
// cost/time: BU çağa geçmenin bedeli.
export const AGES = [
  null,
  {
    name: 'Taş Çağı', blurb: 'Kulübeler, sopalar ve ilk ateş.',
    achievements: [
      { id: 'a1_food', name: 'İlk Hasat', desc: '350 yemek üret', stat: 'gathered.food', target: 350 },
      { id: 'a1_house', name: 'Köy Kuruluyor', desc: '3 ev inşa et', stat: 'count.house', target: 3 },
      { id: 'a1_stone', name: 'Taş Ustası', desc: '150 taş çıkar', stat: 'gathered.stone', target: 150 },
      { id: 'a1_army', name: 'Savaşçı Ruhu', desc: '6 asker eğit', stat: 'trained', target: 6 },
      { id: 'a1_kill', name: 'Avcı', desc: '3 düşman askeri yen', stat: 'kills', target: 3 },
    ],
  },
  {
    name: 'Tunç Çağı', to: 'Tunç Çağına', blurb: 'Metal işlenir; yay, mızrak, atlar ve ilk mancınık gelir.',
    cost: { food: 400, wood: 300, stone: 150 }, time: 35,
    achievements: [
      { id: 'a2_metal', name: 'Metalin Çağrısı', desc: '250 metal çıkar', stat: 'gathered.metal', target: 250 },
      { id: 'a2_gold', name: 'Tüccar', desc: '400 para kazan', stat: 'gathered.gold', target: 400 },
      { id: 'a2_up', name: 'Ustalık', desc: '4 yapı yükseltmesi yap', stat: 'upgrades', target: 4 },
      { id: 'a2_cav', name: 'Atlı Birlik', desc: '5 atlı eğit', stat: 'trained.mounted', target: 5 },
      { id: 'a2_kill', name: 'İlk Zafer', desc: '10 düşman askeri yen', stat: 'kills', target: 10 },
    ],
  },
  {
    name: 'Demir Çağı', to: 'Demir Çağına', blurb: 'Demirci ocağı yanar, ağır mancınıklar kurulur.',
    cost: { food: 700, wood: 500, stone: 400, metal: 250, gold: 200 }, time: 45,
    achievements: [
      { id: 'a3_army', name: 'Demir Ordu', desc: '25 askerlik orduya ulaş', stat: 'army', target: 25 },
      { id: 'a3_tech', name: 'Silah Ustası', desc: 'Demircide 3 geliştirme yap', stat: 'techs', target: 3 },
      { id: 'a3_tower', name: 'Sınır Bekçisi', desc: '3 kuleye sahip ol', stat: 'count.tower', target: 3 },
      { id: 'a3_pop', name: 'Kalabalık Şehir', desc: '60 nüfusa ulaş', stat: 'pop', target: 60 },
      { id: 'a3_raze', name: 'Yıkıcı', desc: '4 düşman yapısı yık', stat: 'razed', target: 4 },
    ],
  },
  {
    name: 'Orta Çağ', to: 'Orta Çağa', blurb: 'Kaleler, şövalyeler, akıncılar ve ilk toplar.',
    cost: { food: 1100, wood: 450, stone: 800, metal: 600, gold: 600 }, time: 55,
    achievements: [
      { id: 'a4_castle', name: 'Kale Beyi', desc: 'Bir kale inşa et', stat: 'count.castle', target: 1 },
      { id: 'a4_gold', name: 'Dolu Hazine', desc: 'Toplam 3.000 para kazan', stat: 'gathered.gold', target: 3000 },
      { id: 'a4_siege', name: 'Kuşatma Ustası', desc: '5 kuşatma silahı üret', stat: 'trained.heavy', target: 5 },
      { id: 'a4_kill', name: 'Fatih', desc: '50 düşman askeri yen', stat: 'kills', target: 50 },
      { id: 'a4_send', name: 'Dayanışma', desc: 'Müttefiklere 800 kaynak gönder', stat: 'sent', target: 800 },
    ],
  },
  {
    name: 'Barut Çağı', to: 'Barut Çağına', blurb: 'Şahi topları, roket arabaları ve tüfekler.',
    cost: { food: 1600, wood: 600, stone: 1200, metal: 1100, gold: 1400 }, time: 65,
    achievements: [
      { id: 'a5_bank', name: 'Banker', desc: 'Bir banka kur', stat: 'count.bank', target: 1 },
      { id: 'a5_metal', name: 'Sanayi Hamlesi', desc: 'Toplam 5.000 metal çıkar', stat: 'gathered.metal', target: 5000 },
      { id: 'a5_ranged', name: 'Barut Dumanı', desc: 'Toplam 40 menzilli asker eğit', stat: 'trained.ranged', target: 40 },
      { id: 'a5_army', name: 'Büyük Ordu', desc: '60 askerlik orduya ulaş', stat: 'army', target: 60 },
      { id: 'a5_raze', name: 'Fetih', desc: '15 düşman yapısı yık', stat: 'razed', target: 15 },
    ],
  },
  {
    name: 'Sanayi Çağı', to: 'Sanayi Çağına', blurb: 'Fabrikalar, tanklar ve güdümlü füzeler.',
    cost: { food: 2300, wood: 800, stone: 1700, metal: 1900, gold: 2400 }, time: 80,
    achievements: [],
  },
];

// ---------------------------------------------------------------- Yapılar
// prod: dakikadaki üretim (1. seviye, Taş Çağı, verim %100)
export const BUILDINGS = {
  center: {
    name: 'Köy Merkezi', cat: null, age: 1, size: 4, hp: 3200, fort: 0.4, // fort: ağır silah hasarının geçen oranı
    time: 1, cost: {}, unique: true,
    names: ['', 'Kabile Ocağı', 'Tunç Sarayı', 'Forum', 'Hisar', 'Saray', 'Belediye'],
    prod: { food: 40, wood: 40, stone: 18, metal: 8, gold: 25 }, pop: 14, popPerLevel: 3,
    atk: 10, range: 8, rate: 1.1, sight: 14, territory: 14, territoryPerAge: 1.5,
    upCost: { wood: 220, stone: 220 }, upTime: 26,
    desc: 'Köyün kalbi. Yıkılırsa oyundan elenirsin. Çağ atlama burada yapılır. Kalın duvarları ağır silahlara dirençlidir.',
  },
  house: {
    name: 'Ev', cat: 'eko', age: 1, size: 2, hp: 420, time: 11, cost: { wood: 60 },
    names: ['', 'Kulübe', 'Kerpiç Ev', 'Taş Ev', 'Ahşap Karkas Ev', 'Konak', 'Apartman'],
    pop: 8, popPerLevel: 3, prod: { gold: 6 }, desc: 'Nüfus sınırını artırır ve vergi getirir.',
  },
  farm: {
    name: 'Tarla', cat: 'eko', age: 1, size: 3, hp: 320, time: 12, cost: { wood: 70 }, workers: 2, walkable: true,
    prod: { food: 62 }, desc: 'Yemek üretir. Üzerinden yürünebilir.',
  },
  lumber: {
    name: 'Oduncu', cat: 'eko', age: 1, size: 2, hp: 360, time: 12, cost: { wood: 50, stone: 10 }, workers: 2,
    names: ['', 'Oduncu', 'Oduncu', 'Kereste Atölyesi', 'Hızarhane', 'Hızarhane', 'Kereste Fabrikası'],
    prod: { wood: 62 }, deposit: 'forest', perTile: 0.065, desc: 'Odun üretir. Ormana ne kadar yakınsa o kadar verimli.',
  },
  quarry: {
    name: 'Taş Ocağı', cat: 'eko', age: 1, size: 2, hp: 420, time: 14, cost: { wood: 80 }, workers: 2,
    prod: { stone: 50 }, deposit: 'stone', perTile: 0.11, desc: 'Taş çıkarır. Kayalıkların yanına kur.',
  },
  mine: {
    name: 'Maden', cat: 'eko', age: 2, size: 2, hp: 460, time: 16, cost: { wood: 90, stone: 50 }, workers: 2,
    prod: { metal: 52 }, deposit: 'ore', perTile: 0.11, desc: 'Metal çıkarır. Cevher damarının yanına kur.',
  },
  market: {
    name: 'Pazar', cat: 'eko', age: 2, size: 3, hp: 600, time: 18, cost: { wood: 130, stone: 60 }, workers: 2,
    names: ['', '', 'Takas Yeri', 'Agora', 'Çarşı', 'Kapalıçarşı', 'Ticaret Merkezi'],
    prod: { gold: 58 }, desc: 'Para kazandırır ve kaynak takası yapmanı sağlar.',
  },
  bank: {
    name: 'Banka', cat: 'eko', age: 5, size: 3, hp: 1100, time: 30, cost: { stone: 300, metal: 180, gold: 350 }, workers: 3, limit: 2,
    prod: { gold: 170 }, desc: 'Yüksek para geliri. En fazla 2 tane kurulabilir.',
  },
  barracks: {
    name: 'Kışla', cat: 'ordu', age: 1, size: 3, hp: 950, time: 18, cost: { wood: 130, stone: 30 },
    names: ['', 'Savaşçı Çadırı', 'Kışla', 'Lejyon Kışlası', 'Muhafız Kışlası', 'Yeniçeri Ocağı', 'Piyade Kışlası'],
    desc: 'Yaya askerler yetiştirir.',
  },
  range: {
    name: 'Okçu Meydanı', cat: 'ordu', age: 2, size: 3, hp: 850, time: 18, cost: { wood: 140, stone: 40, metal: 20 },
    names: ['', '', 'Okçu Meydanı', 'Okçu Meydanı', 'Arbalet Meydanı', 'Tüfek Talimgâhı', 'Atış Poligonu'],
    desc: 'Menzilli askerler yetiştirir.',
  },
  stable: {
    name: 'Ahır', cat: 'ordu', age: 2, size: 3, hp: 900, time: 20, cost: { wood: 160, stone: 50, metal: 40 },
    names: ['', '', 'Ahır', 'Süvari Ahırı', 'Şövalye Ahırı', 'Süvari Kışlası', 'Motorlu Birlik Garajı'],
    desc: 'Atlı birlikler yetiştirir.',
  },
  blacksmith: {
    name: 'Demirci', cat: 'ordu', age: 3, size: 2, hp: 800, time: 20, cost: { wood: 120, stone: 120, metal: 100 }, limit: 1,
    names: ['', '', '', 'Demirci', 'Silah Ustası', 'Tophane', 'Silah Laboratuvarı'],
    desc: 'Silah, zırh, menzil, hız ve alet geliştirmeleri.',
  },
  siege: {
    name: 'Kuşatma Atölyesi', cat: 'ordu', age: 2, size: 3, hp: 1000, time: 22, cost: { wood: 180, stone: 90, metal: 40 },
    names: ['', '', 'Mancınık Atölyesi', 'Kuşatma Atölyesi', 'Kuşatma Atölyesi', 'Top Dökümhanesi', 'Füze Üssü'],
    desc: 'Yapıları uzaktan yıkan mancınık, top ve füzeleri üretir.',
  },
  factory: {
    name: 'Fabrika', cat: 'ordu', age: 6, size: 4, hp: 2200, time: 40, cost: { stone: 400, metal: 600, gold: 400 },
    desc: 'Tank üretir.',
  },
  wall: {
    name: 'Sur', cat: 'savunma', age: 1, size: 1, hp: 620, time: 4, cost: { wood: 3, stone: 6 }, free: true, line: true,
    names: ['', 'Kazık Çit', 'Kerpiç Sur', 'Taş Sur', 'Mazgallı Sur', 'Tabya Duvarı', 'Beton Duvar'],
    desc: 'Düşmanı yavaşlatır. Sürükleyerek çizebilirsin.',
  },
  gate: {
    name: 'Kapı', cat: 'savunma', age: 1, size: 1, hp: 820, time: 6, cost: { wood: 25, stone: 20 }, free: true,
    desc: 'Yalnızca senin takımın geçebilir.',
  },
  tower: {
    name: 'Kule', cat: 'savunma', age: 2, size: 2, hp: 1100, time: 20, cost: { wood: 60, stone: 130 },
    names: ['', '', 'Gözcü Kulesi', 'Taş Kule', 'Burç', 'Top Kulesi', 'Makineli Tüfek Yuvası'],
    atk: 13, range: 8.5, rate: 1.1, sight: 13, territory: 7, desc: 'Menzile giren düşmana ateş eder, toprağını genişletir.',
  },
  hospital: {
    name: 'Şifahane', cat: 'savunma', age: 4, size: 3, hp: 900, time: 24, cost: { wood: 150, stone: 150, gold: 200 },
    names: ['', '', '', '', 'Şifahane', 'Darüşşifa', 'Hastane'],
    heal: 9, desc: 'Çevresindeki dost askerleri iyileştirir.',
  },
  castle: {
    name: 'Kale', cat: 'savunma', age: 4, size: 4, hp: 5200, fort: 0.5, time: 50, cost: { wood: 200, stone: 650, metal: 220, gold: 250 }, limit: 3,
    names: ['', '', '', '', 'Kale', 'Yıldız Tabya', 'Müstahkem Mevki'],
    atk: 15, range: 8.5, rate: 0.8, sight: 15, territory: 13, desc: 'Ağır silahlara bile dayanır, hızlı ateş eder ve toprağını çok genişletir.',
  },
};
export const BUILDING_KEYS = Object.keys(BUILDINGS);

// ---------------------------------------------------------------- Birlikler
// hp/atk değerleri "Taş Çağı eşdeğeri"dir, çağ çarpanı aşağıda uygulanır.
export const UNITS = {
  infantry: {
    name: 'Piyade', at: 'barracks', age: 1, cls: 'yaya', hp: 68, atk: 8.5, rate: 1.2, range: 0, speed: 2.4, armor: 1, pop: 1, time: 8,
    cost: { food: 45, gold: 8 }, metal: 6, vsB: 0.6, bonus: { mizrak: 1.5 },
    names: ['', 'Sopalı Savaşçı', 'Tunç Baltalı', 'Demir Kılıçlı', 'Zırhlı Muhafız', 'Yeniçeri', 'Hücum Piyadesi'],
    weapons: ['', 'Taş sopa', 'Tunç balta', 'Demir kılıç', 'Çelik uzun kılıç', 'Yatağan', 'Süngülü tüfek'],
    desc: 'Dengeli yakın dövüşçü. Mızraklılara karşı güçlü.',
  },
  spear: {
    name: 'Mızraklı', at: 'barracks', age: 2, cls: 'mizrak', hp: 58, atk: 6.5, rate: 1.2, range: 0, speed: 2.4, armor: 0.6, pop: 1, time: 8,
    cost: { food: 35, wood: 25 }, metal: 4, vsB: 0.4, bonus: { atli: 2.7 }, ranges: { 6: 6 }, atkMul: { 6: 0.42 }, rateAt: { 6: 0.4 },
    names: ['', '', 'Mızraklı', 'Falanks', 'Teberli', 'Pikeci', 'Makineli Tüfekçi'],
    weapons: ['', '', 'Tunç uçlu mızrak', 'Uzun sarissa', 'Teber', 'Çelik pike', 'Ağır makineli tüfek'],
    desc: 'Atlı birliklerin korkulu rüyası.',
  },
  ranged: {
    name: 'Menzilli', at: 'range', age: 2, cls: 'menzilli', hp: 42, atk: 6.5, rate: 1.4, range: 6, speed: 2.4, armor: 0, pop: 1, time: 9,
    cost: { food: 32, wood: 24, gold: 12 }, metal: 5, vsB: 0.2, bonus: { yaya: 1.35, mizrak: 1.4 },
    ranges: { 3: 6.5, 4: 7, 5: 7.5, 6: 8.5 }, atkMul: { 5: 1.35, 6: 1.3 }, rateAt: { 5: 1.9, 6: 1.5 },
    names: ['', '', 'Okçu', 'Kompozit Yaycı', 'Arbaletçi', 'Tüfekçi', 'Keskin Nişancı'],
    weapons: ['', '', 'Kısa yay', 'Kompozit yay', 'Arbalet', 'Misket tüfeği', 'Sürgülü tüfek'],
    desc: 'Uzaktan vurur, yakın dövüşte zayıftır.',
  },
  cavalry: {
    name: 'Süvari', at: 'stable', age: 2, cls: 'atli', hp: 105, atk: 11, rate: 1.25, range: 0, speed: 4.1, armor: 1, pop: 2, time: 13,
    cost: { food: 80, gold: 25 }, metal: 12, vsB: 0.45, bonus: { menzilli: 1.7, kusatma: 2.2 }, ranges: { 6: 5 }, atkMul: { 6: 0.55 }, rateAt: { 6: 0.5 },
    names: ['', '', 'Atlı Savaşçı', 'Ağır Süvari', 'Şövalye', 'Sipahi', 'Zırhlı Araç'],
    weapons: ['', '', 'Tunç kılıç', 'Demir kargı', 'Şövalye mızrağı', 'Süvari kılıcı', 'Taret makinelisi'],
    desc: 'Hızlı vurucu güç. Menzillileri ve kuşatma silahlarını ezer.',
  },
  raider: {
    name: 'Akıncı', at: 'stable', age: 4, cls: 'atli', hp: 70, atk: 7, rate: 1.3, range: 5.5, speed: 4.3, armor: 0.4, pop: 2, time: 13,
    cost: { food: 60, wood: 40, gold: 30 }, metal: 8, vsB: 0.2, bonus: { yaya: 1.35, kusatma: 1.5 }, atkMul: { 5: 1.15, 6: 0.55 }, rateAt: { 6: 0.55 },
    names: ['', '', '', '', 'Akıncı', 'Karabinalı Süvari', 'Motosikletli'],
    weapons: ['', '', '', '', 'Atlı yayı', 'Karabina', 'Sepetli makineli tüfek'],
    desc: 'Vur-kaç yapan atlı menzilli birlik.',
  },
  siege: {
    name: 'Mancınık', at: 'siege', age: 2, cls: 'kusatma', hp: 85, atk: 27, rate: 4, range: 9.5, speed: 1.6, armor: 0, pop: 3, time: 18,
    cost: { wood: 90, stone: 60, gold: 30 }, metal: 14, vsB: 4.4, bonus: { zirhli: 2 }, splash: 1.5, vsU: 0.75,
    ranges: { 3: 10, 4: 12, 5: 12.5, 6: 14 },
    names: ['', '', 'Hafif Mancınık', 'Mancınık', 'Trebüşe', 'Havan Topu', 'Obüs'],
    weapons: ['', '', 'Sapan taşı', 'Taş gülle', 'Dev kaya', 'Patlayan havan mermisi', 'Ağır patlayıcı mermi'],
    desc: 'Sur ve kulelerin menzili dışından yapıları döver. Yanında asker olmadan bırakma.',
  },
  cannon: {
    name: 'Top', at: 'siege', age: 4, cls: 'kusatma', hp: 120, atk: 46, rate: 4.6, range: 10, speed: 1.5, armor: 0.5, pop: 3, time: 22,
    cost: { wood: 60, stone: 30, gold: 80 }, metal: 34, vsB: 3.8, bonus: { zirhli: 2.6, atli: 1.4 }, splash: 0.9, vsU: 1,
    ranges: { 5: 11, 6: 12 }, atkMul: { 6: 0.62 }, rateAt: { 6: 2.6 },
    names: ['', '', '', '', 'Bombarda', 'Şahi Topu', 'Ağır Sahra Topu'],
    weapons: ['', '', '', '', 'Taş gülle atan bombarda', 'Dökme demir gülle', '105 mm mermi'],
    desc: 'Tek atışta en ağır hasar. Sur, kule ve kaleleri delip geçer.',
  },
  rocket: {
    name: 'Füze', at: 'siege', age: 5, cls: 'kusatma', hp: 80, atk: 15, rate: 8, range: 14, speed: 1.7, armor: 0, pop: 4, time: 28,
    cost: { wood: 80, gold: 140 }, metal: 40, vsB: 3.2, bonus: { yaya: 1.3, mizrak: 1.3, menzilli: 1.3 }, splash: 1.5, vsU: 0.8,
    ranges: { 6: 22 }, atkMul: { 6: 2.8 }, rateAt: { 6: 10 }, splashAt: { 6: 3 }, salvo: { 5: 8, 6: 3 },
    names: ['', '', '', '', '', 'Roket Arabası', 'Füze Rampası'],
    weapons: ['', '', '', '', '', 'Sekizli barut roketi salvosu', 'Üçlü güdümlü füze'],
    desc: 'En uzun menzil ve geniş patlama alanı. Bir salvoda mahalle yıkar, ama yakın dövüşte savunmasızdır.',
  },
  grenadier: {
    name: 'Humbaracı', at: 'barracks', age: 5, cls: 'yaya', hp: 70, atk: 12, rate: 2.4, range: 4, speed: 2.4, armor: 0.6, pop: 1, time: 11,
    cost: { food: 50, gold: 35 }, metal: 9, vsB: 1.6, bonus: { zirhli: 2.4 }, splash: 1.3,
    names: ['', '', '', '', '', 'Humbaracı', 'El Bombacı'],
    weapons: ['', '', '', '', '', 'Fitilli humbara', 'Parçalı el bombası'],
    desc: 'Alan hasarı verir. Yapılara ve tanklara karşı etkili.',
  },
  tank: {
    name: 'Tank', at: 'factory', age: 6, cls: 'zirhli', hp: 330, atk: 22, rate: 2.2, range: 7.5, speed: 2.2, armor: 3.5, pop: 5, time: 26,
    cost: { gold: 160 }, metal: 45, vsB: 1.8, bonus: { yaya: 1.2, atli: 1.3 }, splash: 1,
    names: ['', '', '', '', '', '', 'Tank'],
    weapons: ['', '', '', '', '', '', '57 mm top'],
    desc: 'Ağır zırh ve top. Humbaracılara ve obüslere dikkat.',
  },
};
export const UNIT_KEYS = Object.keys(UNITS);
export const CLASS_NAMES = { yaya: 'yaya', mizrak: 'mızraklı', menzilli: 'menzilli', atli: 'atlı', kusatma: 'kuşatma', zirhli: 'zırhlı' };

// ---------------------------------------------------------------- Demirci geliştirmeleri
export const TECHS = {
  attack: { name: 'Keskin Silahlar', desc: 'Bütün birliklerin saldırısı +%10', cost: { metal: 120, gold: 80 } },
  armor: { name: 'Dayanıklı Zırh', desc: 'Bütün birliklerin canı +%10', cost: { metal: 140, food: 80 } },
  range: { name: 'Uzun Menzil', desc: 'Menzilli birliklerin menzili +0,4', cost: { wood: 140, metal: 80 } },
  speed: { name: 'Lojistik', desc: 'Yürüyüş ve eğitim hızı +%6', cost: { food: 160, gold: 80 } },
  tools: { name: 'Gelişmiş Aletler', desc: 'Bütün üretim +%8', cost: { wood: 160, stone: 120 } },
};
export const TECH_KEYS = Object.keys(TECHS);
export const techCap = (age) => Math.max(0, age - 1);
export const techTime = (level, smithLevel) => (22 + level * 7) / (1 + 0.15 * (smithLevel - 1));
export function techCost(tech, level) {
  return scaleCost(TECHS[tech].cost, 1 + level * 0.75);
}

// ---------------------------------------------------------------- Formüller
export function scaleCost(cost, k) {
  const out = {};
  for (const r in cost) out[r] = Math.round((cost[r] * k) / 5) * 5 || cost[r];
  return out;
}
export const canAfford = (res, cost) => { for (const r in cost) if (res[r] < cost[r]) return false; return true; };

export const builderSlots = (age) => [0, 2, 3, 3, 4, 4, 5][age];
export const buildingName = (type, age) => BUILDINGS[type].names?.[age] || BUILDINGS[type].name;
export const unitName = (line, age) => UNITS[line].names[age] || UNITS[line].name;
export const levelMul = (level) => 1 + 0.5 * (level - 1);
export const ageProdMul = (age) => 1 + 0.15 * (age - 1);
export const buildingMaxHp = (type, level, age) =>
  Math.round(BUILDINGS[type].hp * Math.pow(1.17, age - 1) * (1 + 0.18 * (level - 1)));
export const buildingPop = (type, level) => {
  const d = BUILDINGS[type];
  return d.pop ? d.pop + (d.popPerLevel || 0) * (level - 1) : 0;
};
export const trainSpeed = (level, techs) => (1 + 0.18 * (level - 1)) * (1 + 0.06 * (techs?.speed || 0));
export const territoryRadius = (type, age) => {
  const d = BUILDINGS[type];
  return d.territory ? d.territory + (d.territoryPerAge || 0) * (age - 1) : 0;
};
export const maxLevel = (type, age) => (type === 'wall' || type === 'gate' ? 1 : Math.max(1, age - BUILDINGS[type].age + 1));

export function upgradeCost(type, level) {
  const d = BUILDINGS[type];
  const out = scaleCost(d.upCost || d.cost, 0.75 + 0.55 * level);
  if (level >= 2) out.metal = (out.metal || 0) + 15 * (level - 1) * d.size;
  if (level >= 3) out.gold = (out.gold || 0) + 15 * (level - 2) * d.size;
  return out;
}
export const upgradeTime = (type, level) => (BUILDINGS[type].upTime || BUILDINGS[type].time) * (0.8 + 0.45 * level);

export function unitCost(line, age) {
  const u = UNITS[line];
  const out = scaleCost(u.cost, 1 + 0.12 * (age - 1));
  if (age > 1) out.metal = (out.metal || 0) + u.metal * (age - 1);
  return out;
}

const NO_TECH = { attack: 0, armor: 0, range: 0, speed: 0, tools: 0 };
export function unitStats(line, age, techs = NO_TECH) {
  const u = UNITS[line];
  const range = u.ranges?.[age] ?? u.range;
  return {
    hp: Math.round(u.hp * Math.pow(1.32, age - 1) * (1 + 0.1 * techs.armor)),
    atk: u.atk * Math.pow(1.3, age - 1) * (u.atkMul?.[age] ?? 1) * (1 + 0.1 * techs.attack),
    rate: u.rateAt?.[age] ?? u.rate,
    range: range > 0 ? range + 0.4 * techs.range : 0,
    speed: u.speed * (1 + 0.06 * techs.speed) * (age === 6 && u.cls === 'atli' ? 1.1 : 1),
    armor: u.armor * (1 + 0.5 * (age - 1)),
    splash: u.splashAt?.[age] ?? u.splash ?? 0,
    salvo: u.salvo?.[age] ?? 1,
    vsB: u.vsB, vsU: u.vsU ?? 1, bonus: u.bonus, cls: u.cls,
    radius: u.pop >= 3 ? 0.6 : u.pop === 2 ? 0.45 : 0.3,
    sight: 9 + (u.cls === 'atli' ? 2 : 0),
  };
}

export function buildingAttack(type, level, age) {
  const d = BUILDINGS[type];
  if (!d.atk) return null;
  return {
    atk: d.atk * Math.pow(1.3, age - 1) * (1 + 0.2 * (level - 1)) * (type === 'tower' && age === 6 ? 0.45 : 1),
    range: d.range,
    rate: type === 'tower' && age === 6 ? 0.4 : type === 'tower' && age === 5 ? 2 : d.rate,
    splash: type === 'tower' && age === 5 ? 1.2 : 0,
  };
}

// Mermi hızı (karo/sn) – sunucu isabet gecikmesi ve istemci görseli aynı değeri kullanır.
export function projectileSpeed(kind) {
  return { arrow: 14, bullet: 45, stone: 9, boulder: 9, mortar: 9, ball: 20, shell: 20, bomb: 8, rocket: 13, missile: 12 }[kind] || 14;
}
export function projectileKind(line, age) {
  if (line === 'siege') return age <= 3 ? 'stone' : age === 4 ? 'boulder' : 'mortar';
  if (line === 'cannon') return age <= 5 ? 'ball' : 'shell';
  if (line === 'rocket') return age === 5 ? 'rocket' : 'missile';
  if (line === 'grenadier') return 'bomb';
  if (line === 'tank') return 'shell';
  if (line === 'ranged' || line === 'raider') return age <= 4 ? 'arrow' : 'bullet';
  return age === 6 ? 'bullet' : null;
}
export function buildingProjectile(type, age) {
  if (age <= 4) return 'arrow';
  if (age === 5) return type === 'center' ? 'bullet' : 'ball';
  return type === 'castle' ? 'shell' : 'bullet';
}

export const TRADE_RATE = 0.65; // pazarda takas oranı
export const PEACE_OPTIONS = [0, 3, 5, 10];
export const SPEED_OPTIONS = [1, 1.5, 2];
export const DIFFICULTY = { kolay: 'Kolay', orta: 'Orta', zor: 'Zor' };
