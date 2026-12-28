// Word list. One word per line, fields separated by "|":
//   level | emoji | Hebrew | English | French | Spanish | Russian | Korean | spoken Arabic | Japanese | romaji
// level: 1 = first words, 2 = medium, 3 = harder.
// In a language field, the first form is shown and read aloud. Forms after "/" are
// also accepted from the microphone (synonyms, same-sounding spellings, kanji).
// A new word, or a new first form, needs its recordings: tools/record.py.
// Arabic: vowel marks where a voice would otherwise read a different word, such as
// مَعلَقة (spoon). They are ignored when listening.
(function (root) {
  var RAW = {
    animals: `
1|🐶|כלב|dog|chien|perro|собака|강아지/개|كلب|いぬ/犬/イヌ/ワンちゃん|inu
1|🐱|חתול|cat|chat|gato|кошка/кот|고양이|بِسّة/قطة|ねこ/猫/ネコ|neko
1|🐟|דג|fish|poisson|pez/pescado|рыба|물고기|سمكة/سمك|さかな/魚|sakana
1|🐦|ציפור|bird|oiseau|pájaro|птица|새|عصفور/طير|とり/鳥|tori
1|🐴|סוס|horse|cheval|caballo|лошадь/конь|말|حصان|うま/馬|uma
1|🐮|פרה|cow|vache|vaca/baca|корова|젖소/소|بقرة|うし/牛|ushi
2|🐘|פיל|elephant|éléphant|elefante|слон|코끼리|فيل|ぞう/象/ゾウ|zō
1|🦁|אריה|lion|lion|león|лев|사자|أسد|ライオン|raion
1|🐸|צפרדע|frog|grenouille|rana|лягушка|개구리|ضفدع|かえる/蛙/カエル/帰る|kaeru
1|🐵|קוף|monkey|singe|mono|обезьяна|원숭이|قِرد/سعدان|さる/猿/サル|saru
1|🐰|ארנב|rabbit/bunny|lapin|conejo|кролик/заяц|토끼|أرنب|うさぎ/兎/ウサギ|usagi
2|🐢|צב|turtle/tortoise|tortue|tortuga|черепаха|거북이|سلحفاة/زلحفة|かめ/亀/カメ|kame
2|🦋|פרפר|butterfly|papillon|mariposa|бабочка|나비|فراشة|ちょうちょ/蝶々/蝶/ちょう|chōcho
1|🐝|דבורה|bee/be/b|abeille|abeja|пчела|꿀벌/벌|نحلة|はち/蜂/ハチ/八/8|hachi
1|🐻|דוב|bear/bare|ours|oso|медведь|곰|دُبّ|くま/熊/クマ|kuma
1|🐷|חזיר|pig|cochon|cerdo|свинья|돼지|خنزير|ぶた/豚/ブタ|buta
2|🐑|כבשה|sheep/ship|mouton|oveja|овца|양|خروف|ひつじ/羊/ヒツジ|hitsuji
2|🐐|עז|goat|chèvre|cabra|коза|염소|عنزة/معزة|やぎ/山羊/ヤギ|yagi
1|🐔|תרנגולת|chicken/hen|poule|gallina|курица|닭/닥|جاجة/دجاجة|にわとり/鶏/ニワトリ|niwatori
1|🦆|ברווז|duck|canard|pato|утка|오리|بَطّة|あひる/アヒル/かも/鴨|ahiru
1|🐭|עכבר|mouse|souris|ratón|мышь/мышка|생쥐/쥐|فار/فأر|ねずみ/鼠/ネズミ|nezumi
2|🐍|נחש|snake|serpent|serpiente|змея|뱀|حية/أفعى|へび/蛇/ヘビ|hebi
2|🐯|טיגריס|tiger|tigre|tigre|тигр|호랑이|نمر|とら/虎/トラ|tora
2|🦒|ג'ירפה|giraffe|girafe|jirafa|жираф|기린|زرافة|きりん/キリン|kirin
2|🐧|פינגווין|penguin|pingouin/manchot|pingüino|пингвин|펭귄|بطريق|ペンギン|pengin
2|🐬|דולפין|dolphin|dauphin|delfín|дельфин|돌고래|دلفين|いるか/イルカ/海豚|iruka
2|🐳|לווייתן|whale/wale/wail|baleine|ballena/vayena|кит|고래|حوت|くじら/鯨/クジラ|kujira
3|🐙|תמנון|octopus|pieuvre/poulpe|pulpo|осьминог|문어|أخطبوط|たこ/蛸/タコ/凧|tako
2|🐜|נמלה|ant/aunt|fourmi|hormiga|муравей|개미|نملة|あり/蟻/アリ|ari
2|🕷️|עכביש|spider|araignée|araña|паук|거미|عنكبوت|くも/蜘蛛/クモ/雲|kumo
3|🐌|חילזון|snail|escargot|caracol|улитка|달팽이|حلزون|かたつむり/カタツムリ|katatsumuri
2|🐺|זאב|wolf|loup|lobo|волк|늑대|ديب/ذئب/ذيب|おおかみ/狼/オオカミ|ōkami
2|🦊|שועל|fox|renard|zorro|лиса/лис|여우|ثعلب|きつね/狐/キツネ|kitsune
3|🐊|תנין|crocodile|crocodile|cocodrilo|крокодил|악어|تمساح|わに/鰐/ワニ|wani
2|🦉|ינשוף|owl|hibou/chouette|búho|сова|부엉이/올빼미|بومة|ふくろう/フクロウ/梟|fukurō
2|🐫|גמל|camel|chameau|camello/cameyo|верблюд|낙타|جَمَل|らくだ/ラクダ/駱駝|rakuda`,
    food: `
1|🍎|תפוח|apple|pomme|manzana|яблоко|사과|تفاحة/تفاح|りんご/リンゴ/林檎|ringo
1|🍌|בננה|banana|banane|plátano/banana|банан|바나나|موزة/موز|バナナ|banana
1|🍇|ענבים|grapes/grape|raisin/raisins|uvas/uva|виноград|포도|عنب|ぶどう/葡萄/ブドウ|budō
1|🍓|תות|strawberry|fraise|fresa|клубника|딸기|فراولة/توت|いちご/苺/イチゴ|ichigo
2|🍉|אבטיח|watermelon|pastèque|sandía|арбуз|수박|بطيخ/بطيخة|すいか/西瓜/スイカ|suika
1|🍞|לחם|bread/bred|pain/pin|pan|хлеб|빵|خُبز/خبزة|パン|pan
1|🥕|גזר|carrot|carotte|zanahoria|морковь/морковка|당근|جزرة/جزر|にんじん/人参/ニンジン|ninjin
1|🍕|פיצה|pizza|pizza|pizza|пицца|피자|بيتزا|ピザ|piza
1|🥛|חלב|milk|lait/les|leche|молоко|우유|حليب|ぎゅうにゅう/牛乳/ミルク|gyūnyū
1|🍦|גלידה|ice cream|glace|helado|мороженое|아이스크림|بوظة/آيس كريم|アイス/アイスクリーム|aisu
1|🎂|עוגה|cake|gâteau|pastel/tarta|торт|케이크/케익|كيكة/كعكة/كيك|ケーキ|kēki
1|🍊|תפוז|orange|orange|naranja|апельсин|오렌지/귤|برتقالة/برتقال|オレンジ/みかん|orenji
2|🍋|לימון|lemon|citron|limón|лимон|레몬|ليمونة/ليمون|レモン/檸檬|remon
2|🍅|עגבנייה|tomato|tomate|tomate|помидор|토마토|بندورة/طماطم|トマト|tomato
2|🥒|מלפפון|cucumber|concombre|pepino|огурец|오이|خيارة/خيار|きゅうり/胡瓜/キュウリ|kyūri
2|🥔|תפוח אדמה|potato|pomme de terre/patate|patata/papa|картошка/картофель|감자|بطاطا|じゃがいも/ジャガイモ|jagaimo
2|🌽|תירס|corn|maïs/mais|maíz/mais|кукуруза|옥수수|دُرة/ذرة|とうもろこし/トウモロコシ/コーン|tōmorokoshi
3|🧅|בצל|onion|oignon|cebolla/ceboya|лук|양파|بصلة/بصل|たまねぎ/玉ねぎ/玉葱|tamanegi
1|🥚|ביצה|egg|œuf/oeuf|huevo|яйцо|계란/달걀|بيضة/بيض|たまご/卵/玉子|tamago
2|🧀|גבינה|cheese|fromage|queso|сыр|치즈|جِبنة/جبن|チーズ|chīzu
2|🍚|אורז|rice|riz/ris|arroz|рис|밥/쌀|رُزّ/أرز|ごはん/ご飯/御飯|gohan
1|💧|מים|water|eau/au/oh/haut/o|agua|вода|물|مَيّ/ماء/مية/ماي|みず/水|mizu
2|🧃|מיץ|juice|jus|zumo/jugo|сок|주스/쥬스|عصير|ジュース|jūsu
1|🍫|שוקולד|chocolate|chocolat|chocolate|шоколад|초콜릿/초콜렛|شوكولاتة/شوكولا|チョコ/チョコレート|choko
1|🍪|עוגייה|cookie|biscuit|galleta/gayeta|печенье|쿠키/과자|بسكوتة/بسكوت/كوكيز|クッキー|kukkī
2|🍬|סוכרייה|candy|bonbon|caramelo|конфета|사탕|سُكّرة/ملبسة/حلوى|あめ/飴/雨/キャンディー|ame
2|🍯|דבש|honey|miel|miel|мёд|꿀|عسل|はちみつ/蜂蜜/ハチミツ|hachimitsu
2|🥩|בשר|meat/meet|viande|carne|мясо|고기|لحمة/لحم|にく/肉/お肉|niku
2|🍲|מרק|soup|soupe|sopa|суп|국/수프|شوربة|スープ|sūpu
2|🥗|סלט|salad|salade|ensalada|салат|샐러드|سَلَطة|サラダ|sarada
2|🍍|אננס|pineapple|ananas|piña|ананас|파인애플|أناناس|パイナップル/パイン|painappuru
2|🍒|דובדבן|cherry|cerise|cereza|вишня|체리/버찌|كرزة/كرز|さくらんぼ/サクランボ|sakuranbo
2|🍑|אפרסק|peach|pêche|melocotón/durazno|персик|복숭아|دُرّاقة/خوخة/دراق|もも/桃/モモ|momo
3|🍄|פטרייה|mushroom|champignon|seta/champiñón|гриб|버섯|فطر|きのこ/キノコ|kinoko`,
    nature: `
1|☀️|שמש|sun/son|soleil|sol|солнце|해/태양|شمس|たいよう/太陽/お日様/おひさま|taiyō
1|🌙|ירח|moon|lune|luna|луна|달|قمر|つき/月/お月様|tsuki
1|⭐|כוכב|star|étoile|estrella/estreya|звезда|별|نجمة|ほし/星|hoshi
1|🌳|עץ|tree/three|arbre|árbol|дерево|나무|شجرة|き/木/樹|ki
1|🌸|פרח|flower/flour|fleur|flor|цветок|꽃|وردة/زهرة|はな/花/鼻|hana
2|🌈|קשת בענן|rainbow|arc-en-ciel|arcoíris|радуга|무지개|قوس قزح|にじ/虹/二時/2時|niji
2|☁️|ענן|cloud|nuage|nube|облако/туча|구름|غيمة|くも/雲/蜘蛛|kumo
1|🌧️|גשם|rain|pluie|lluvia/yuvia|дождь|비|مطر/شتا|あめ/雨/飴|ame
2|❄️|שלג|snow|neige|nieve|снег|눈|ثلج|ゆき/雪|yuki
2|🔥|אש|fire|feu|fuego|огонь|불|نار|ひ/火/日|hi
2|🌊|ים|sea/see/c|mer/mère/maire|mar|море|바다|بحر|うみ/海|umi
2|⛰️|הר|mountain|montagne|montaña|гора|산|جبل|やま/山|yama
2|🍃|עלה|leaf/leave/leaves|feuille|hoja|лист|나뭇잎/잎|ورقة|はっぱ/葉っぱ/葉|happa`,
    home: `
1|🏠|בית|house/home|maison|casa|дом|집|بيت|いえ/家/おうち|ie
1|📖|ספר|book|livre|libro|книга|책|كتاب|ほん/本|hon
1|⚽|כדור|ball|ballon/balle|pelota/balón|мяч/мячик|공|طابة/كرة|ボール|bōru
1|🔑|מפתח|key|clé/clef|llave/yave|ключ|열쇠|مفتاح|かぎ/鍵/カギ|kagi
2|⏰|שעון|clock|horloge/réveil|reloj|часы|시계|ساعة|とけい/時計|tokei
2|☂️|מטרייה|umbrella|parapluie|paraguas|зонт/зонтик|우산|شمسية|かさ/傘/カサ|kasa
1|🚪|דלת|door|porte|puerta|дверь|문|باب|ドア/とびら/扉|doa
1|🛏️|מיטה|bed/bad|lit/lis|cama|кровать|침대|تخت/سرير|ベッド|beddo
1|🪑|כיסא|chair|chaise|silla/siya|стул|의자|كرسي|いす/椅子/イス|isu
2|💡|מנורה|lamp/light|lampe/lumière|lámpara/luz|лампа|전등/램프|لمبة/ضو|でんき/電気/ランプ|denki
2|📱|טלפון|phone/telephone|téléphone|teléfono|телефон|전화/전화기|تلفون/هاتف|でんわ/電話|denwa
2|✏️|עיפרון|pencil|crayon|lápiz|карандаш|연필|قلم|えんぴつ/鉛筆|enpitsu
2|✂️|מספריים|scissors|ciseaux|tijeras|ножницы|가위|مقص|はさみ/ハサミ/鋏|hasami
1|🎁|מתנה|present/gift|cadeau|regalo|подарок|선물|هدية|プレゼント|purezento
1|🎈|בלון|balloon|ballon|globo|шарик/шар|풍선|بالون|ふうせん/風船|fūsen
2|🥄|כף|spoon|cuillère|cuchara|ложка|숟가락|مَعلَقة/ملعقة|スプーン|supūn
2|🍽️|צלחת|plate|assiette|plato|тарелка|접시|صحن|おさら/お皿/皿|osara
2|🧸|דובי|teddy bear/teddy|nounours|osito/oso de peluche|мишка|곰인형/곰 인형|دبدوب|ぬいぐるみ|nuigurumi
2|🧼|סבון|soap|savon|jabón|мыло|비누|صابونة/صابون|せっけん/石鹸/石けん|sekken`,
    transport: `
1|🚗|מכונית|car|voiture|coche/carro|машина|자동차/차|سيارة|くるま/車|kuruma
1|🚌|אוטובוס|bus|bus|autobús|автобус|버스|باص|バス|basu
1|✈️|מטוס|airplane/plane/plain|avion|avión|самолёт|비행기|طيارة/طائرة|ひこうき/飛行機|hikōki
1|🚲|אופניים|bicycle/bike|vélo|bicicleta/bici|велосипед|자전거|بسكليت/دراجة|じてんしゃ/自転車|jitensha
1|🚂|רכבת|train|train|tren|поезд|기차|قطار|でんしゃ/電車|densha
2|⛵|סירה|boat|bateau|barco|лодка|보트/배|قارب/شختورة|ふね/船/舟|fune
2|🚀|חללית|rocket|fusée|cohete|ракета|로켓|صاروخ|ロケット|roketto
2|🚚|משאית|truck|camion|camión|грузовик|트럭|شاحنة/تراك|トラック|torakku
2|🚁|מסוק|helicopter|hélicoptère|helicóptero|вертолёт|헬리콥터|هليكوبتر/مروحية|ヘリコプター|herikoputā
2|🚑|אמבולנס|ambulance|ambulance|ambulancia|скорая помощь/скорая|구급차|إسعاف|きゅうきゅうしゃ/救急車|kyūkyūsha
2|🚜|טרקטור|tractor|tracteur|tractor|трактор|트랙터|تراكتور|トラクター|torakutā`,
    body: `
1|👁️|עין|eye/i|œil/oeil|ojo|глаз|눈|عين|め/目|me
1|👃|אף|nose/knows|nez/né|nariz|нос|코|أنف/منخار|はな/鼻/花|hana
1|👄|פה|mouth|bouche|boca|рот|입|تُمّ/فم|くち/口/お口|kuchi
1|👂|אוזן|ear|oreille|oreja|ухо|귀|أُذُن/دان|みみ/耳/お耳|mimi
1|✋|יד|hand|main|mano|рука|손|إيد/يد/ايد|て/手/お手|te
1|🦶|כף רגל|foot|pied|pie|нога/стопа|발|إِجر/قدم|あし/足/脚|ashi
2|🦷|שן|tooth|dent/dans|diente|зуб|이빨/이/치아|سِنّ|は/歯/葉|ha
2|👅|לשון|tongue|langue|lengua|язык|혀|لسان|した/舌/下|shita
2|💪|זרוע|arm|bras|brazo|мышцы/рука|팔|ذراع|うで/腕|ude
1|❤️|לב|heart|cœur/coeur|corazón|сердце|하트/심장|قَلب|ハート/心|hāto`,
    colors: `
1|🔴|אדום|red/read|rouge|rojo|красный|빨간색/빨강|أحمر|あか/赤|aka
1|🔵|כחול|blue/blew|bleu|azul|синий|파란색/파랑|أزرق|あお/青|ao
1|🟢|ירוק|green|vert/verre/ver|verde|зелёный|초록색/초록/녹색|أخضر|みどり/緑|midori
1|🟡|צהוב|yellow|jaune|amarillo/amariyo|жёлтый|노란색/노랑|أصفر|きいろ/黄色|kīro
2|🟣|סגול|purple|violet|morado/violeta|фиолетовый|보라색/보라|بنفسجي/ليلكي|むらさき/紫|murasaki
2|🟤|חום|brown|marron|marrón/café|коричневый|갈색|بُنّي|ちゃいろ/茶色|chairo
1|⚫|שחור|black|noir|negro|чёрный|검은색/검정/검정색|أسود|くろ/黒|kuro
1|⚪|לבן|white|blanc|blanco|белый|흰색/하얀색/하양|أبيض|しろ/白/城|shiro`,
    family: `
1|👩|אמא|mom/mommy/mother/mum|maman|mamá|мама|엄마|ماما/إم|ママ/おかあさん/お母さん|mama
1|👨|אבא|dad/daddy/father|papa|papá|папа|아빠|بابا/أب|パパ/おとうさん/お父さん|papa
1|👶|תינוק|baby|bébé|bebé|малыш/ребёнок|아기|بيبي/طفل|あかちゃん/赤ちゃん|akachan
2|👵|סבתא|grandma/grandmother|mamie/grand-mère|abuela|бабушка|할머니|سِتّي/تيتا/جدة|おばあさん/おばあちゃん/お婆さん|obāsan
2|👴|סבא|grandpa/grandfather|papi/grand-père|abuelo|дедушка|할아버지|سِيدي/جدو/جد|おじいさん/おじいちゃん/お爺さん|ojīsan
1|👦|ילד|boy|garçon|niño|мальчик|남자아이/남자 아이|وَلَد|おとこのこ/男の子|otoko no ko
1|👧|ילדה|girl|fille|niña|девочка|여자아이/여자 아이|بِنت|おんなのこ/女の子|onna no ko`,
    clothes: `
1|👕|חולצה|shirt/t-shirt|chemise/tee-shirt|camisa/camiseta|рубашка/футболка|셔츠/티셔츠|بلوزة/قميص|シャツ|shatsu
2|👖|מכנסיים|pants/jeans|pantalon|pantalón/pantalones|штаны/брюки|바지|بنطلون|ズボン/パンツ|zubon
2|👗|שמלה|dress|robe|vestido|платье|원피스/드레스|فستان|ドレス/ワンピース|doresu
1|👟|נעל|shoe/shoes|chaussure|zapato/zapatilla|ботинок/кроссовок|신발/운동화|بوط/حذاء/كندرة|くつ/靴/クツ|kutsu
1|🧦|גרביים|socks/sock|chaussettes/chaussette|calcetines/calcetín|носки/носок|양말|جرابات/كلسات|くつした/靴下|kutsushita
1|🎩|כובע|hat|chapeau|sombrero|шляпа/шапка|모자|طاقية/قبعة/برنيطة|ぼうし/帽子|bōshi
2|🧥|מעיל|coat|manteau|abrigo|пальто/куртка|코트/외투|كَبّوت/معطف/جاكيت|コート|kōto
2|🧤|כפפות|gloves/glove|gants/gant|guantes/guante|перчатки|장갑|كفوف/قفازات|てぶくろ/手袋|tebukuro
2|🧣|צעיף|scarf|écharpe|bufanda|шарф|목도리|لفحة/شال|マフラー|mafurā
2|👓|משקפיים|glasses|lunettes|gafas/lentes|очки|안경|نظارات/نظارة|めがね/眼鏡/メガネ|megane
2|👑|כתר|crown|couronne|corona|корона|왕관|تاج|おうかん/王冠|ōkan
2|🎒|תיק גב|backpack/bag|sac à dos/sac|mochila|рюкзак|가방/책가방|شنطة/حقيبة|リュック/かばん/鞄|ryukku`
  };
  var ORDER = ["he", "en", "fr", "es", "ru", "ko", "ar", "ja"];
  var WORDS = [];
  Object.keys(RAW).forEach(function (topic) {
    RAW[topic].trim().split("\n").forEach(function (line) {
      var p = line.split("|");
      var w = { level: +p[0], emoji: p[1], topic: topic, romaji: p[10], forms: {} };
      ORDER.forEach(function (k, i) { w.forms[k] = p[2 + i].split("/"); });
      w.id = w.forms.en[0];
      WORDS.push(w);
    });
  });
  root.WORDS = WORDS;
})(typeof window === "undefined" ? globalThis : window);
