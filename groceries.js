const foods = [
  ['🥔', 'Картошка', 'Potatoes', 'картоф|картош|potato'],
  ['🥛', 'Молоко', 'Milk', 'молок|milk'],
  ['🍞', 'Хлеб', 'Bread', 'хлеб|батон|bread'],
  ['🥚', 'Яйца', 'Eggs', 'яйц|egg'],
  ['🧀', 'Сыр', 'Cheese', 'сыр|cheese'],
  [
    '<svg width="28" height="26" viewBox="0 0 32 30"><path fill="#f5a49a" stroke="#bd6254" d="M3 22Q4 3 18 3C31 2 33 15 24 19L9 26Q2 29 3 22Z"/><path stroke="#ffe2cf" fill="none" stroke-width="2" d="M7 19Q10 6 21 7M11 21L22 15"/></svg>',
    'Куриное филе',
    'Chicken fillet',
    'филе|філе|грудк|fillet|breast'
  ],
  ['🐓', 'Целая курица', 'Whole chicken', 'куриц|курин|chicken'],
  ['🍅', 'Помидоры', 'Tomatoes', 'томат|помид|tomato'],
  ['🥒', 'Огурцы', 'Cucumbers', 'огур|cucumber'],
  ['🥕', 'Морковь', 'Carrots', 'морков|carrot'],
  ['🧅', 'Лук', 'Onion', 'лук|onion'],
  ['🍏', 'Яблоки', 'Apples', 'яблок|apple'],
  ['🍌', 'Бананы', 'Bananas', 'банан|banana'],
  ['🧈', 'Масло', 'Butter', 'масл|butter'],
  ['🥩', 'Мясо', 'Meat', 'мяс|говяд|свинин|beef|meat'],
  ['🐟', 'Рыба', 'Fish', 'рыб|лосос|fish'],
  ['☕', 'Кофе', 'Coffee', 'коф|coffee'],
  ['🍵', 'Чай', 'Tea', 'чай|tea'],
  ['💧', 'Вода', 'Water', 'вод[ау]|water'],
  ['🍚', 'Рис', 'Rice', 'рис|rice'],
  ['🧻', 'Бумага', 'Paper towels', 'бумаг|paper'],
  ['🧼', 'Мыло', 'Soap', 'мыло|soap'],
  ['🍝', 'Макароны', 'Pasta', 'макарон|паста|pasta'],
  ['🍗', 'Куриные ножки', 'Chicken legs', 'голен|legs']
]
foods.push(['🥩', 'Свинина', 'Pork', 'свинин|pork'])
foods.push(
  ['🥣', 'Каша', 'Porridge', 'каш[аиу]|porridge'],
  ['🌾', 'Овсянка', 'Oats', 'овся|геркулес|oat'],
  ['🌰', 'Гречка', 'Buckwheat', 'греч|buckwheat'],
  ['🌾', 'Пшено', 'Millet', 'пшен|millet'],
  ['🥣', 'Хлопья', 'Cereal', 'хлопь|cereal'],
  ['🥛', 'Кефир', 'Kefir', 'кефир|kefir'],
  ['🥣', 'Творог', 'Cottage cheese', 'творог|cottage'],
  ['🥣', 'Сметана', 'Sour cream', 'сметан|sour cream'],
  ['🥛', 'Йогурт', 'Yogurt', 'йогур|yogurt'],
  ['🥬', 'Капуста', 'Cabbage', 'капуст|cabbage'],
  ['🥬', 'Зелень', 'Greens', 'зелень|укроп|greens'],
  ['🧄', 'Чеснок', 'Garlic', 'чеснок|garlic'],
  ['🫘', 'Фасоль', 'Beans', 'фасол|bean'],
  ['🥫', 'Горошек', 'Peas', 'горош|peas'],
  ['🧂', 'Соль', 'Salt', 'соль|salt'],
  ['🧊', 'Сахар', 'Sugar', 'сахар|sugar'],
  ['🌾', 'Мука', 'Flour', 'мука|flour'],
  ['🍊', 'Апельсины', 'Oranges', 'апельс|orange'],
  ['🫗', 'Растительное масло', 'Cooking oil', 'растительн|cooking oil'],
  ['🧃', 'Сок', 'Juice', 'сок|juice'],
  ['🧴', 'Шампунь', 'Shampoo', 'шампун|shampoo'],
  ['🧽', 'Губки', 'Sponges', 'губк|sponge']
)
foods.push(['🫙', 'Майонез', 'Mayonnaise', 'майонез|mayo'], ['🍅', 'Кетчуп', 'Ketchup', 'кетчуп|ketchup'])
const extraFoods = [
  ['🍋', 'Лимон', 'Lemon', 'лимон|lemon'],
  ['🍊', 'Мандарины', 'Tangerines', 'мандарин|tangerine'],
  ['🍐', 'Груши', 'Pears', 'груш|pear'],
  ['🍇', 'Виноград', 'Grapes', 'виноград|grapes'],
  ['🍓', 'Клубника', 'Strawberries', 'клубник|strawberr'],
  ['🫐', 'Голубика', 'Blueberries', 'голубик|черник|blueberr'],
  ['🥑', 'Авокадо', 'Avocado', 'авокад|avocado'],
  ['🥦', 'Брокколи', 'Broccoli', 'броккол|broccoli'],
  ['🫑', 'Сладкий перец', 'Bell pepper', 'перец|перц|pepper'],
  ['🍄', 'Грибы', 'Mushrooms', 'гриб|шампиньон|mushroom'],
  ['🍆', 'Баклажаны', 'Eggplant', 'баклажан|eggplant'],
  ['🌽', 'Кукуруза', 'Corn', 'кукуруз|corn'],
  ['🥬', 'Салат', 'Lettuce', 'салат|шпинат|lettuce|spinach'],
  ['🍠', 'Свёкла', 'Beetroot', 'свекл|beet'],
  ['🥒', 'Кабачки', 'Zucchini', 'кабач|zucchini'],
  ['🥓', 'Бекон', 'Bacon', 'бекон|bacon'],
  ['🌭', 'Сосиски', 'Sausages', 'сосис|колбас|сардель|sausage'],
  ['🥩', 'Фарш', 'Minced meat', 'фарш|mince'],
  ['🦃', 'Индейка', 'Turkey', 'индей|индюш|turkey'],
  ['🍤', 'Креветки', 'Shrimp', 'кревет|shrimp'],
  ['🥟', 'Пельмени', 'Dumplings', 'пельмен|вареник|dumpling'],
  ['🥫', 'Тунец', 'Tuna', 'тунец|тунца|tuna'],
  ['🥛', 'Сливки', 'Cream', 'сливки|cream$'],
  ['🥯', 'Булочки', 'Rolls', 'булоч|булк|rolls'],
  ['🥖', 'Багет', 'Baguette', 'багет|baguette'],
  ['🫓', 'Лаваш', 'Flatbread', 'лаваш|flatbread'],
  ['🥜', 'Орехи', 'Nuts', 'орех|миндал|арахис|nuts'],
  ['🍯', 'Мёд', 'Honey', 'мед$|honey'],
  ['🍪', 'Печенье', 'Cookies', 'печень[ея]|cookies'],
  ['🍫', 'Шоколад', 'Chocolate', 'шоколад|chocolate'],
  ['🍬', 'Конфеты', 'Candy', 'конфет|candy'],
  ['🍦', 'Мороженое', 'Ice cream', 'морожен|ice cream'],
  ['🥤', 'Газировка', 'Soda', 'газиров|(?:^| )кола(?: |$)|лимонад|soda'],
  ['🧊', 'Лёд', 'Ice', 'лед$|^ice$'],
  ['🪥', 'Зубная паста', 'Toothpaste', 'зубн|tooth'],
  ['🧴', 'Гель для душа', 'Shower gel', 'гель для душа|shower gel'],
  ['🧻', 'Туалетная бумага', 'Toilet paper', 'туалетн|toilet paper'],
  ['🧻', 'Салфетки', 'Wipes', 'салфет|wipes'],
  ['🗑️', 'Мусорные пакеты', 'Trash bags', 'мусор|trash bag'],
  ['🫧', 'Стиральный порошок', 'Laundry detergent', 'стиральн|стирки|порошок|laundry'],
  ['🧽', 'Средство для посуды', 'Dish soap', 'посуд|dish soap'],
  ['🔋', 'Батарейки', 'Batteries', 'батарей|batteries'],
  ['💡', 'Лампочки', 'Light bulbs', 'лампоч|light bulb'],
  ['🐈', 'Корм для кошки', 'Cat food', 'кош[ке]|кота|cat food'],
  ['🐕', 'Корм для собаки', 'Dog food', 'собак|dog food'],
  ['🍼', 'Детская смесь', 'Baby formula', 'смесь|formula'],
  ['👶', 'Подгузники', 'Diapers', 'подгуз|памперс|diaper']
]
foods.push(...extraFoods)
const pantry = [
  [
    'Молочное',
    'Dairy',
    '🥛 Ряженка/Ryazhenka|🧈 Сливочное масло/Butter|🧀 Моцарелла/Mozzarella|🧀 Фета/Feta|🧀 Пармезан/Parmesan|🥛 Сгущёнка/Condensed milk|🥛 Овсяное молоко/Oat milk|🧀 Сырки/Curd bars|🥚 Перепелиные яйца/Quail eggs'
  ],
  [
    'Овощи и фрукты',
    'Produce',
    '🥬 Шпинат/Spinach|🥦 Зелень/Herbs|🍄 Шампиньоны/Champignons|🌿 Укроп/Dill|🌿 Петрушка/Parsley|🥬 Пекинская капуста/Chinese cabbage|🥦 Цветная капуста/Cauliflower|🫚 Имбирь/Ginger|🍠 Батат/Sweet potato|🥝 Киви/Kiwi|🍑 Персики/Peaches|🍉 Арбуз/Watermelon|🫐 Ягоды/Berries|🍍 Ананас/Pineapple|🥭 Манго/Mango|🍒 Вишня/Cherries|🫒 Оливки/Olives|🌶️ Чили/Chili'
  ],
  [
    'Мясо и рыба',
    'Meat & fish',
    '🥩 Говядина/Beef|🍖 Рёбра/Ribs|🍗 Крылья/Wings|🥩 Стейки/Steaks|🥓 Ветчина/Ham|🌭 Колбаса/Sausage|🐟 Лосось/Salmon|🐟 Сельдь/Herring|🦑 Кальмары/Squid|🍣 Крабовые палочки/Crab sticks|🥟 Вареники/Dumplings|🥩 Котлеты/Patties|🦞 Лобстер/Lobster|🥩 Свиной ошеек/Pork neck|🐟 Лосось/Salmon|🍤 Морепродукты/Seafood|🥩 Говядина/Beef'
  ],
  [
    'Бакалея',
    'Pantry',
    '🌻 Семечки/Sunflower seeds|🥣 Манка/Semolina|🥣 Булгур/Bulgur|🥣 Перловка/Barley|🥣 Кускус/Couscous|🫘 Чечевица/Lentils|🫘 Нут/Chickpeas|🍝 Спагетти/Spaghetti|🍜 Лапша/Noodles|🥫 Томатная паста/Tomato paste|🧂 Перец чёрный/Black pepper|🧂 Специи/Spices|🥫 Горчица/Mustard|🥫 Соевый соус/Soy sauce|🫙 Уксус/Vinegar|🥖 Дрожжи/Yeast|🫙 Варенье/Jam|🥜 Арахис/Peanuts|🥨 Сухарики/Croutons|🍟 Чипсы/Chips|🍫 Какао/Cocoa|🥤 Минералка/Sparkling water'
  ],
  [
    'Для дома',
    'Home',
    '🧻 Полотенца/Paper towels|🧽 Тряпки/Cloths|🧴 Кондиционер для белья/Fabric softener|🧼 Капсулы для стирки/Laundry pods|🧴 Чистящее средство/Cleaner|🧴 Жидкое мыло/Liquid soap|🪥 Зубная щётка/Toothbrush|🧴 Дезодорант/Deodorant|🪒 Бритва/Razor|🧻 Влажные салфетки/Wet wipes|🩹 Пластыри/Bandages|🧻 Прокладки/Pads|🧴 Крем/Cream lotion|🧻 Фольга/Foil|🧤 Перчатки/Gloves|🐈 Наполнитель для кота/Cat litter|🧼 Таблетки для посудомойки/Dishwasher tablets'
  ]
]
pantry.push(
  ['Авто','Car','🔋 Аккумулятор/Car battery|🛢️ Моторное масло/Engine oil|⚙️ Запчасти/Spare parts|🛞 Шины/Tires|🛞 Диски/Wheels|🔧 Свечи зажигания/Spark plugs|🧰 Домкрат/Car jack|🧯 Огнетушитель/Fire extinguisher|🚘 Дворники/Wiper blades|💧 Омыватель/Washer fluid|🛢️ Антифриз/Antifreeze|⛽ Бензин/Gasoline|🔧 Фильтр масляный/Oil filter|🛞 Тормозные колодки/Brake pads|🚗 Чехлы для авто/Seat covers'],
  ['Техника','Tech','🔌 Зарядка/Charger|🔌 Кабель USB/USB cable|🔋 Пауэрбанк/Power bank|🎧 Наушники/Headphones|📱 Телефон/Phone|📱 Чехол для телефона/Phone case|💻 Ноутбук/Laptop|🖥️ Монитор/Monitor|🖱️ Мышка/Mouse|⌨️ Клавиатура/Keyboard|💾 Оперативная память/RAM|💾 SSD/SSD|💾 Флешка/USB stick|🖨️ Картридж/Ink cartridge|📶 Роутер/Router|🎮 Геймпад/Gamepad|🔌 Удлинитель/Extension cord|🔊 Колонка/Speaker|🎙️ Микрофон/Microphone|📷 Камера/Camera|⌚ Смарт-часы/Smartwatch'],
  ['Ремонт','DIY','🔨 Молоток/Hammer|🪛 Отвёртка/Screwdriver|🔧 Гаечный ключ/Wrench|🔩 Саморезы/Screws|🔩 Гайки/Nuts and bolts|🪚 Пила/Saw|🧰 Дрель/Drill|🧰 Инструменты/Tools|📏 Рулетка/Tape measure|🪜 Стремянка/Ladder|🪣 Краска/Paint|🖌️ Кисть/Paintbrush|🧴 Клей/Glue|🧱 Цемент/Cement|🪵 Доски/Planks|💡 Светильник/Lamp|🔐 Замок/Lock|🚿 Смеситель/Faucet|🪴 Грунт/Potting soil|🌱 Семена/Seeds'],
  ['Одежда','Clothing','👕 Футболка/T-shirt|👔 Рубашка/Shirt|👖 Джинсы/Jeans|👗 Платье/Dress|🧥 Куртка/Jacket|🧦 Носки/Socks|👟 Кроссовки/Sneakers|🥾 Ботинки/Boots|🧢 Кепка/Cap|🧣 Шарф/Scarf|🧤 Перчатки/Gloves|🩳 Шорты/Shorts|👜 Сумка/Bag|🎒 Рюкзак/Backpack|☂️ Зонт/Umbrella|🕶️ Солнцезащитные очки/Sunglasses'],
  ['Аптека','Pharmacy','💊 Лекарства/Medicine|🌡️ Термометр/Thermometer|🩹 Бинт/Bandage|🧴 Антисептик/Antiseptic|💊 Витамины/Vitamins|🩺 Тонометр/Blood pressure monitor|😷 Маска/Face mask|💧 Капли/Drops|🧴 Сироп/Syrup|🩹 Вата/Cotton wool'],
  ['Дети и досуг','Kids & leisure','🧸 Игрушка/Toy|🧩 Пазл/Puzzle|🧱 Конструктор/Building blocks|🍼 Бутылочка/Baby bottle|🧸 Мишка/Teddy bear|📚 Книги/Books|📓 Тетрадь/Notebook|✏️ Карандаши/Pencils|🖊️ Ручки/Pens|✂️ Ножницы/Scissors|🎨 Фломастеры/Markers|📎 Скрепки/Paper clips|⚽ Мяч/Ball|🚲 Велосипед/Bicycle|🏊 Очки для плавания/Swim goggles|🏸 Ракетка/Racket|🎁 Подарок/Gift|💐 Цветы/Flowers|🎈 Шарики/Balloons|🎂 Торт на заказ/Birthday cake']
)
const groups = [
  /молоко|сыр|йогурт|сметан|творог|яйца|сливк|кефир|^масло$/,
  /картош|морков|помидор|огур|капуст|лук|банан|яблок|зелень|чеснок|апельс|лимон|мандари|груш|виноград|клубник|голубик|авокад|брокк|перец|гриб|баклаж|кукуруз|салат|свекл|кабач/,
  /кури|мясо|рыба|свин|бекон|сосиск|фарш|индей|кревет|пельмен|тунец/,
  null,
  /бумаг|мыл|шампун|губк|зубн|душ|салфет|пакет|стиральн|посуд|батарей|лампоч|корм|детск|подгуз/
]
for (const f of foods) {
  const i = groups.findIndex(re => re?.test(norm(f[1])))
  f[4] = i < 0 ? 3 : i
}
pantry.forEach(([, , list], i) =>
  list.split('|').forEach(line => {
    const [title, english] = line.split('/'),
      space = title.indexOf(' '),
      name = title.slice(space + 1)
    foods.push([title.slice(0, space), name, english, norm(name) + '|' + norm(english), i])
  })
)

// Index once. A specific cut of meat takes precedence over a generic match.
const productIndex = new Map()
for (const f of foods)
  for (const label of f.slice(1, 3)) if (!productIndex.has(norm(label))) productIndex.set(norm(label), f)
const foodPatterns = [...new Set([...extraFoods, ...foods])].map(f => [new RegExp(f[3]), f])
// Specific phrases take priority over single words such as oil and cream.
const goodsHints = [
  [5,'🔧',/фильтр.*масл|маслян.*фильтр|oil filter/],
  [5,'🛢️',/масл.*(?:авто|машин|мотор|двигател)|(?:мотор|авто|двигател).*масл|(?:motor|engine|car) oil/],
  [5,'🛞',/(?:^| )шин[аыуе]|покрыш|резин.*(?:зим|лет|машин)|колодк|brake pad|tires?/],
  [5,'⚙️',/запчаст|подшипник|ремень грм|автозап|spare parts?/],
  [5,'🔋',/аккумулятор|car battery/],
  [4,'🔋',/батаре[йек]|batter(?:ies|y)/],
  [4,'👶',/памперс|подгуз|diapers?/],
  [6,'🔌',/кабел|зарядн|переходник|блок питан|usb[- ]?c|charger|cable/],
  [6,'💾',/оперативн.*памят|оперативк|флешк|накопител|карт[ау] памяти|ssd/],
  [6,'🎧',/наушник|гарнитур|earbuds/],
  [6,'📱',/смартфон|телефон|айфон|iphone/],
  [7,'🔩',/саморез|шуруп[аыов ]|болт[ыаов ]|дюбел|гвозд/],
  [7,'🧰',/инструмент|дрел|перфоратор|шуруповерт/],
  [8,'👟',/кроссов|обув|кед[ыа]|sneaker/],
  [8,'🧦',/носк[иао]|socks?/],
  [9,'💊',/лекарств|витамин|таблетк(?!.*(?:стир|посуд))|ибупрофен|парацетамол|пилюл|medicin/],
  [10,'🧸',/игруш|кукл|toys?/],
  [10,'🎁',/подар|сувенир|gift/],
  [10,'💐',/цвет[ыо]|букет|flowers?/],
  [10,'📚',/книг|учебник|books?/]
]
// Match complete words, with longer product phrases winning over brand names.
const productKey = value => norm(value).replace(/['’]/g,'').replace(/[^\p{L}\p{N}]+/gu,' ').trim()
const aliases = new Map()
const suggestions = [{key:"куряче філе",name:"Куряче філе",brandMatch:true}]
let phraseLength = 1
for (const line of `3 💧 Минеральная вода/Mineral water/Поляна Квасова|Поляна Квасовая|Поляна Квасова 8|Моршинська|Моршинская|Миргородська|Миргородская|Карпатська Джерельна|Свалява|Лужанська|Боржоми|Боржомі|Borjomi|Perrier|San Pellegrino|Evian|Vittel|Volvic|Aqua Minerale|мінералка|минералка|газована вода|газированная вода|sparkling water
3 🥤 Газировка/Soda/Coca-Cola|Кока-Кола|КокаКола|CocaCola|Coke|Pepsi|Пепси|Пепсі|Фанта|Fanta|Sprite|Спрайт|7Up|Schweppes|Швепс|Dr Pepper|Mirinda|Живчик|Mountain Dew|Лимонад|газована солодка вода
3 🧃 Сок/Juice/Sandora|Сандора|Садочок|Rich juice|Наш Сік|Tropicana|сік
3 ⚡ Энергетик/Energy drink/Red Bull|Ред Булл|Monster Energy|Burn Energy|Non Stop|Revo Energy
3 ☕ Кофе/Coffee/Lavazza|Лавацца|Якобс|Jacobs|Nescafé|Nescafe|Нескафе|Кофе в зернах|кава|Nespresso|Illy|Dallmayr
3 🍵 Чай/Tea/Lipton|Липтон|Greenfield|Ahmad Tea|Twinings|Basilur|матча
3 🥣 Хлопья/Cereal/Nesquik хлопья|Kellogg's|Fitness хлопья|гранола|мюсли|вівсянка|овсянка
3 🍫 Шоколад/Chocolate/Milka|Милка|Рошен|Roshen|Ritter Sport|Сникерс|Snickers|Twix|Mars|Bounty|KitKat|Kinder Bueno|Lindt|Корона шоколад
3 🍪 Печенье/Cookies/Oreo|Орео|Белвита|Belvita|печиво|Tuc|крекер
3 🍯 Шоколадная паста/Chocolate spread/Nutella|Нутелла|Нутела
3 🍿 Чипсы/Chips/Lay's|Lays|Лейс|Pringles|Принглс|Doritos|Люкс чипсы|Cheetos|чипси
3 🍝 Макароны/Pasta/Barilla|Барилла|De Cecco|спагетті|спагетти|макарони
3 🍜 Лапша/Noodles/Мивина|Мівіна|Роллтон|Доширак|рамен|локшина
3 🍚 Крупы/Grains/гречка|гречку|булгур|кіноа|киноа|кус кус|пшено|пшоно|перловка|басмати|жасминовый рис
3 🫙 Соус/Sauce/Heinz|Хайнц|Торчин|Чумак|Kikkoman|Tabasco|кетчуп|майонез|гірчиця|горчица
3 🫒 Растительное масло/Cooking oil/Олейна|Олійна|олія|оливкова олія|Borges|Monini
0 🥛 Молоко/Milk/Яготинське молоко|Галичина молоко|Простоквашино молоко|Alpro|Oatly|молоко без лактози
0 🥣 Йогурт/Yogurt/Activia|Активиа|Активія|Danone|Данон|Actimel|Актимель|Даниссимо
0 🧀 Сыр/Cheese/Філадельфія|Philadelphia cheese|Hochland|Хохланд|Президент сыр|моцарела|моцарелла|пармезан|сир|сиру|бринза
1 🥔 Картошка/Potatoes/картопля|картоплю|картоплі
1 🥒 Огурцы/Cucumbers/огірки|огірків
1 🍅 Помидоры/Tomatoes/помідори|помідорів
1 🧅 Лук/Onions/цибуля|цибулю
1 🍎 Яблоки/Apples/яблука|яблук
2 🍗 Куриные ножки/Drumsticks/курячі ніжки|гомілки|курячі стегна
2 🥩 Свинина/Pork/ошийок|свинячий ошийок|свинина|ошеек
2 🐟 Рыба/Fish/сьомга|лосось|скумбрія|хек|скумбрия|оселедець|форель
4 🫧 Стиральный порошок/Laundry detergent/Ariel|Ариэль|Аріель|Persil|Персил|Персіл|Tide|Тайд|Losk|Лоск|Гала для стирки|пральний порошок|порошок для прання|порошок стиральный|гель для прання|капсулы для стирки|laundry pods
4 🧴 Кондиционер для белья/Fabric softener/Lenor|Ленор|Silan|Силан|ополіскувач для білизни
4 🧻 Туалетная бумага/Toilet paper/Zewa|Зева|Обухов 65|Обухів 65|туалетний папір|папір туалетний|бумага туалетная|Charmin|Andrex|Kleenex toilet paper
4 🧽 Средство для посуды/Dish soap/Fairy|Фейри|Фейрі|Gala для посуды|Palmolive dish soap|засіб для миття посуду|Dawn dish soap
4 🍽️ Таблетки для посудомойки/Dishwasher tablets/Finish Quantum|Finish таблетки|Финиш для посуды|Somat|Сомат|таблетки для посудомийки
4 🧹 Чистящее средство/Cleaner/Domestos|Доместос|Cif|Сиф|Mr Proper|Мистер Пропер|Mister Muscle|Ваниш|Vanish|Bref|Бреф|Clorox|Lysol|засіб для прибирання
4 🪥 Зубная паста/Toothpaste/Colgate|Колгейт|Sensodyne|Сенсодин|Oral B|Blend a med|Lacalut|зубна паста
4 🧴 Шампунь/Shampoo/Head and Shoulders|Head & Shoulders|Pantene|Пантин|Elseve|Эльсев|Gliss Kur|Syoss|Schauma
4 🧼 Мыло/Soap/Dove мыло|Safeguard|мило|рідке мило|жидкое мыло
4 🪒 Бритва/Razor/Gillette|Жиллет|Venus бритва|лезвия|станки для бритья
4 👶 Подгузники/Diapers/Pampers|Huggies|Хаггис|Хаггіс|Libero|Merries|підгузки|памперси
4 🐈 Корм для кошек/Cat food/Whiskas|Вискас|Felix корм|Sheba|Шеба|Gourmet Gold|Клуб 4 лапи для котів|корм для кота
4 🐕 Корм для собак/Dog food/Pedigree|Педигри|Chappi|Brit Care Dog|корм для собаки
4 🔋 Батарейки/Batteries/Duracell|Дюрасел|Energizer|батарейки АА|батарейки ААА|батарейок|CR2032
4 🗑️ Пакеты для мусора/Trash bags/сміттєві пакети|пакети для сміття|мешки для мусора
5 🛢️ Моторное масло/Engine oil/Castrol|Mobil 1|Shell Helix|Liqui Moly|моторна олива|5w30|5w40
5 🛞 Шины/Tires/Michelin|Bridgestone|Goodyear|шини|авторезина
5 🧊 Антифриз/Coolant/тосол|охлаждающая жидкость|охолоджувальна рідина
5 🚘 Омыватель/Screen wash/омывайка|незамерзайка|омивач скла|дворники
6 🔌 Зарядка/Charger/зарядний пристрій|зарядка для телефона|USB C|Type C|Lightning кабель
6 🎧 Наушники/Headphones/AirPods|аирподсы|навушники|Galaxy Buds
6 🖨️ Картридж/Ink cartridge/тонер|чернила для принтера|картридж для принтера
7 🪛 Шуруповёрт/Power screwdriver/шурупокрут|аккумуляторная отвертка
7 🖌️ Краска/Paint/фарба|эмаль для стен|грунтовка|валик для краски
7 🧰 Герметик/Sealant/монтажная пена|монтажна піна|силиконовый герметик
7 🧷 Клей/Glue/суперклей|клей момент|клей пва|Loctite
8 👕 Футболка/T-shirt/футболку|футболки|майку
8 👟 Кроссовки/Sneakers/кросівки|кроссовок|кроссы
9 🩹 Пластырь/Plasters/лейкопластырь|пластир|Band Aid
9 🌡️ Термометр/Thermometer/градусник|термометр електронний
10 🎨 Краски для рисования/Art supplies/акварель|гуашь|гуаш|фломастеры|олівці
10 📓 Тетрадь/Notebook/зошит|зошити|тетради|блокнот`.split('\n')) {
  const [group,icon,...parts] = line.split(' ')
  const [title,english,variants] = parts.join(' ').split('/')
  const item = [icon,title,english,'(?!)',Number(group)]
  if (!productIndex.has(norm(title))) foods.push(item)
  for (const name of [title,english,...variants.split('|')]) {
    const key = productKey(name)
    if (!key || aliases.has(key)) continue
    aliases.set(key,item)
    phraseLength = Math.max(phraseLength,key.split(' ').length)
    if (!productIndex.has(norm(name))) suggestions.push({key,name,brandMatch:true})
  }
}
function brandSuggestions(query) {
  const prefix = productKey(query)
  return prefix ? suggestions.filter(entry=>entry.key.startsWith(prefix)) : []
}
function lookupProduct(text) {
  const words = productKey(text).split(' ')
  for(let size=Math.min(words.length,phraseLength);size>0;size--)
    for(let start=0;start<=words.length-size;start++){
      const match=aliases.get(words.slice(start,start+size).join(' '))
      if(match)return match
    }
}
function foodInfo(s) {
  const q = norm(s)
  if (productIndex.has(q)) return productIndex.get(q)
  if (/куряч.*філе|філе куряч/.test(q)) return productIndex.get('куриное филе')
  const hint = goodsHints.find(([, , re]) => re.test(q))
  if (hint) return [hint[1], q, q, '', hint[0]]
  const match = lookupProduct(q)
  if(match)return match
  const product = q.split(/\s+(?:для|for)\s+/, 1)[0]
  if (product !== q) return foodInfo(product)
  if (/ножк|окороч|голен|бедр|legs|drumstick|thigh/.test(q)) return ['🍗', '', '', '', 2]
  if (/ошеек|ошейк|свин.*ше[яю]|pork neck/.test(q)) return ['🥩', '', '', '', 2]
  if (/лобстер|омар|lobster/.test(q)) return ['🦞', '', '', '', 2]
  if (/семеч/.test(q)) return ['🌻', '', '', '', 3]
  return foodPatterns.find(([pattern]) => pattern.test(q))?.[1] || ['🛍️', '', '', '', pantry.length]
}
const food = name => foodInfo(name)[0]

const actionIcons = [
 ['📞',/дзвон|зателефон|подзвон|звон|набрать номер|набрать мам|call|phone/],
 ['✉️',/написати|відповісти|написа|отправ.*(?:сообщ|письм)|ответить|поздрав|email|message|text /],
 ['💸',/сплат|переказати|повернути борг|оплат|заплат|(?:^| )плат[ие]|деньг|денег|долг|перевести|перечисл|счет|аренд|кредит|банк|грив|pay|money|rent|debt/],
 ['🧾',/показан.*счетчик|показник.*лічильник|meter reading|сдать отчет/],
 ['📦',/забрат.*заказ|забрати.*посил|нова пошта|новая почта|pick up.*parcel/],
 ['🗓️',/перенести встреч|записаться на прием|записатися на прийом|reschedule/],
 ['💇',/парикмах|стриж|пострич|подстрич|перукар|haircut|барбер/],
 ['💅',/маникюр|педикюр|манікюр|manicure/],
 ['🧘',/медитац|йог[ауи]|растяжк|розтяжк|yoga|stretching/],
 ['🚲',/велосипед|велопрогул|велотренаж|bike ride|cycling/],
 ['⚽',/футбол(?!к)|soccer|football/],
 ['🎾',/теннис|теніс|теннису|tennis/],
 ['🧗',/скалодром|скеледром|climbing/],
 ['🏕️',/поход в горы|кемпинг|на природу|camping/],
 ['🍢',/шашлык|шашлик|мангал|barbecue|bbq/],
 ['🎬',/кино|кіно|сериал|фильм|фільм|movie|cinema/],
 ['🎭',/театр|спектакл|виставу|theatre/],
 ['🎵',/концерт|репетиц|музык|музик|гитар|гитару|concert|guitar/],
 ['📸',/сфотограф|фотосесс|фотосес|фотографир|take photos/],
 ['🎉',/годовщин|річниц|вечеринк|праздник|anniversary|party/],
 ['🧳',/собрать вещ|чемодан|валіз|багаж|pack bags|luggage/],
 ['🏨',/отель|готель|гостиниц|hotel/],
 ['🚕',/такси|таксі|uber|taxi/],
 ['🚌',/автобус|маршрутк|bus stop/],
 ['🛞',/переобуть|шиномонтаж|поменять шин|change tires/],
 ['🧯',/огнетушител|вогнегасник|fire extinguisher/],
 ['🧼',/помыть посуд|вымыть посуд|помити посуд|посудомо|wash dishes/],
 ['🧹',/прибрати|пропилосос|витерти пил|вымыть пол|протереть|вытереть пыль/],
 ['🧺',/прання|випрати|развесить вещ|снять бель|сушилк/],
 ['🗑️',/сміття|recycling|вынести пакет/],
 ['🪴',/полити|пересадить|посадить цвет|пересадити|рассад/],
 ['🌱',/газон|покосить|скосить|пропол|городину|mow lawn/],
 ['🐕',/вигуляти|прогуляться с собак/],
 ['🐾',/нагодувати|ветклиник|ветклінік/],
 ['🍼',/покормить малыш|сменить подгуз|змінити підгуз|feed baby/],
 ['🎒',/забрать.*(?:школ|садик)|забрати.*(?:школ|садоч)|собрать рюкзак|pick up.*school/],
 ['📖',/домашн.*задан|домашку|домашнє завдання|homework/],
 ['📝',/конспект|доклад|презентац|реферат|presentation/],
 ['🧑‍💻',/бэкап|резервн.*копи|оновити|обновить сайт|задеплоить|backup|deploy/],
 ['🪪',/права водител|водительск|посвідчен|визу|візу|visa application/],
 ['💉',/привив|вакцин|щеплен|укол|vaccin/],
 ['🩺',/лікар|обстежен|обследован|кардиолог|терапевт|узи |мрт|измерить пульс/],
 ['👓',/зрение|зір |офтальмолог|линзы|лінзи|eye exam/],
 ['🔔',/проверить список покупок|перевірити список покупок/],
 ['🛒',/купити|замовити|закупит|супермаркет/],
 ['🍳',/приготувати|розмороз|запечь|замариновать|обжарить/],
 ['🚿',/(?:^| )душ(?:$|[ аеу])|искупа|помыться|помыть голов|shower|bath/],
 ['🪥',/чистить зуб|почистить зуб|brush teeth/],
 ['🦷',/стоматолог|зубно|dentist/],
 ['💊',/таблет|лекарств|витамин|капл[иью]|pill|medicin/],
 ['🩺',/врач|поликлиник|анализы|больниц|доктор|давлени|doctor|clinic/],
 ['⏰',/просну|разбуд|подъем|встать|wake up/],
 ['🌙',/спать|отбой|sleep/],
 ['🧹',/пылесос|пыль|убор|убрать|подмест|мыть пол|vacuum|clean/],
 ['🧺',/стир|постира|белье|погладить|laundry/],
 ['🗑️',/мусор|trash|garbage/],
 ['🪴',/полить|полив|рассад|растени|water.*plant/],
 ['🐕',/погулять с|выгул|собак|walk.*dog/],
 ['🐾',/кормить|покорм|ветеринар|feed|vet appointment/],
 ['🏊',/плаван|плавань|бассейн|swim/],
 ['🏋️',/трениров|спортзал|фитнес|gym|workout/],
 ['🏃',/пробеж|бегать|побегать|jogging|go running/],
 ['🚶',/прогул|пройтись|walk/],
 ['🍳',/приготов|размороз|готовить|сварить|испечь|cook|defrost/],
 ['🍽️',/завтрака|обед|ужин|поесть|breakfast|lunch|dinner/],
 ['💧',/выпить вод|пить вод|drink water/],
 ['🛒',/купить|покуп|заказат|магазин|shopping|buy /],
 ['📦',/посылк|доставк|почт[ау]|parcel|delivery/],
 ['⛽',/заправ|refuel/],
 ['🚗',/машин|авто|(?:^| )сто(?: |$)|шиномонтаж|парков|drive|car service/],
 ['✈️',/самолет|рейс|аэропорт|flight|airport/],
 ['🚆',/поезд[а ]|вокзал|train station/],
 ['🎂',/день рожден|днем рожден|birthday/],
 ['🎁',/подар|gift/],
 ['🤝',/встреч|совещан|собеседован|митинг|meeting|interview/],
 ['🎓',/школ|учеб|урок|заняти|экзамен|school|exam/],
 ['🧸',/садик|детсад|ребенк|дочк|детей|kindergarten/],
 ['🎮',/игр[уаы]|гейм|gaming/],
 ['💻',/проект|работ|сайт|сервер|программ|project|work /],
 ['📄',/документ|паспорт|заявлен|договор|распечат|document|passport/],
 ['🔧',/почин|отремонт|ремонт|замен|исправ|repair|fix /],
 ['🔌',/заряд|отключ|выключ|включ|charge|turn off/],
 ['🔑',/ключи|закрыть дверь|keys|lock door/],
 ['📚',/читать|книг|read /]
]
function reminderIcon(name){
 if(typeof L10N !== 'undefined'){
   const match=L10N.site.indexOf(name)
   if(match===18)return '🏊'
   if(match===19)return '📦'
   if(match===21)return '📞'
 }
 const text=norm(name)
 const action=actionIcons.find(([,pattern])=>pattern.test(text))
 if(action)return action[0]
 return productIndex.get(text)?.[0] || lookupProduct(text)?.[0] || '🔔'
}

if (typeof L10N !== 'undefined' && !['en','ru'].includes(L10N.lang)) {
  for (const item of foods) {
    item[2] = L10N.tr(item[2])
    if (!productIndex.has(norm(item[2]))) productIndex.set(norm(item[2]), item)
  }
  for (const row of [...pantry,...measures]) row[1] = L10N.tr(row[1])
}
