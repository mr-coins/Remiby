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
function foodInfo(s) {
  const q = norm(s)
  if (productIndex.has(q)) return productIndex.get(q)
  const product = q.split(/\s+(?:для|for)\s+/, 1)[0]
  if (product !== q) return foodInfo(product)
  if (/ножк|окороч|голен|бедр|legs|drumstick|thigh/.test(q)) return ['🍗', '', '', '', 2]
  if (/ошеек|ошейк|свин.*ше[яю]|pork neck/.test(q)) return ['🥩', '', '', '', 2]
  if (/лобстер|омар|lobster/.test(q)) return ['🦞', '', '', '', 2]
  if (/семеч/.test(q)) return ['🌻', '', '', '', 3]
  return foodPatterns.find(([pattern]) => pattern.test(q))?.[1] || ['🛍️', '', '', '', 5]
}
const food = name => foodInfo(name)[0]
