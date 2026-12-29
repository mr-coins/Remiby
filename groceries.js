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
    'филе|грудк|fillet|breast'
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
  ['🥤', 'Газировка', 'Soda', 'газиров|кола|лимонад|soda'],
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
function foodInfo(s) {
  const q = norm(s)
  if (productIndex.has(q)) return productIndex.get(q)
  const hint = goodsHints.find(([, , re]) => re.test(q))
  if (hint) return [hint[1], q, q, '', hint[0]]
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
 ['📞',/звон|набрать номер|набрать мам|call|phone/],
 ['✉️',/написа|отправ.*(?:сообщ|письм)|ответить|поздрав|email|message|text /],
 ['💸',/оплат|заплат|(?:^| )плат[ие]|деньг|денег|долг|перевести|перечисл|счет|аренд|кредит|банк|грив|pay|money|rent|debt/],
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
 const text=norm(name)
 const action=actionIcons.find(([,pattern])=>pattern.test(text))
 if(action)return action[0]
 return productIndex.get(text)?.[0] || '🔔'
}
