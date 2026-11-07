// Polish names and descriptions of the Free Exercise DB stretches seeded by
// mapping.mjs. The app is Polish, so the dataset's English text never reaches
// the database: every selected entry MUST have a translation here, and the
// generator fails loudly when one is missing (or when one is left over after a
// dataset/rule change).
//
// The source text is Unlicense / public domain; these are free translations —
// condensed where the original rambles, distances converted to centimetres.
// Each `steps` item becomes one line of `Exercise.description`.

/** @type {Readonly<Record<string, { name: string, steps: readonly string[] }>>} */
export const TRANSLATIONS_PL = {
  '90_90_Hamstring': {
    name: 'Tył uda 90/90',
    steps: [
      'Połóż się na plecach, jedna noga wyprostowana na podłodze.',
      'Drugą nogę zegnij w biodrze i kolanie do 90°, w razie potrzeby podtrzymaj ją dłońmi. To pozycja wyjściowa.',
      'Wyprostuj nogę w górę, zatrzymaj się na chwilę na górze i wróć do pozycji wyjściowej.',
      'Zrób 10–20 powtórzeń i zmień nogę.',
    ],
  },
  Adductor: {
    name: 'Rolowanie przywodzicieli',
    steps: [
      'Połóż się przodem do podłogi, jedna noga na wałku.',
      'Obróć nogę tak, żeby wałek dotykał wewnętrznej strony uda, i przenieś na niego tyle ciężaru, ile wytrzymasz.',
      'Rozluźnij wewnętrzną stronę uda i roluj ją od biodra do kolana, zatrzymując się w napiętych miejscach na 10–30 s. Powtórz drugą nogą.',
    ],
  },
  All_Fours_Quad_Stretch: {
    name: 'Rozciąganie czworogłowego uda w klęku podpartym',
    steps: [
      'Uklęknij w podporze na dłoniach i kolanach, unieś jedną nogę i złap stopę dłonią.',
      'Trzymaj stopę lub kostkę, kolano mocno zgięte — czujesz rozciąganie przodu uda i zginacza biodra.',
      'Wypychaj biodra w stronę podłogi. Wytrzymaj 10–20 s i zmień stronę.',
    ],
  },
  Ankle_Circles: {
    name: 'Krążenia stóp',
    steps: [
      'Stań przy stabilnym oparciu i przytrzymaj się go.',
      'Unieś prawą stopę kilka centymetrów nad podłogę i rysuj dużym palcem duże koła. Jedno koło to jedno powtórzenie; oddychaj swobodnie.',
      'Powtórz lewą nogą.',
    ],
  },
  'Anterior_Tibialis-SMR': {
    name: 'Rolowanie przedniej strony goleni',
    steps: [
      'Usiądź na podłodze z ugiętymi nogami, stopy na ziemi.',
      'Rollerem do masażu lub wałkiem do ciasta dociskaj mięśnie po zewnętrznej stronie goleni, od kolana do kostki, zatrzymując się w napiętych miejscach na 10–30 s. Powtórz drugą nogą.',
    ],
  },
  Arm_Circles: {
    name: 'Krążenia ramion',
    steps: [
      'Stań i wyprostuj ręce w bok, równolegle do podłogi. To pozycja wyjściowa.',
      'Powoli rysuj wyprostowanymi rękami koła o średnicy ok. 30 cm, oddychając swobodnie.',
      'Krąż przez ok. 10 s, potem zmień kierunek.',
    ],
  },
  'Brachialis-SMR': {
    name: 'Rolowanie mięśnia ramiennego',
    steps: [
      'Połóż się na boku, ramię na wałku, mniej więcej w linii z tułowiem — wałek dociska zewnętrzną stronę bicepsa.',
      'Unieś biodra, opierając ciężar na ramieniu i stopach. Wytrzymaj 10–30 s i zmień stronę.',
    ],
  },
  Calf_Stretch_Elbows_Against_Wall: {
    name: 'Rozciąganie łydek z przedramionami na ścianie',
    steps: [
      'Stań przodem do ściany, ok. 60 cm od niej.',
      'Oprzyj się o ścianę przedramionami.',
      'Trzymaj pięty na podłodze i wytrzymaj 10–20 s. Im dalej od ściany, tym mocniej.',
    ],
  },
  Calf_Stretch_Hands_Against_Wall: {
    name: 'Rozciąganie łydki z dłońmi na ścianie',
    steps: [
      'Stań przodem do ściany, ok. 1 m od niej, jedna stopa wysunięta do przodu.',
      'Pochyl się i oprzyj dłonie o ścianę; pięta, biodro i głowa w jednej linii.',
      'Trzymaj tylną piętę na podłodze. Wytrzymaj 10–20 s i zmień stronę.',
    ],
  },
  'Calves-SMR': {
    name: 'Rolowanie łydek',
    steps: [
      'Usiądź na podłodze z wałkiem pod łydką. Drugą nogę połóż na pierwszej albo oprzyj na podłodze. To pozycja wyjściowa.',
      'Oprzyj dłonie obok lub za sobą i unieś biodra, przenosząc ciężar na łydkę. Roluj od kolana do kostki, zatrzymując się w napiętych miejscach na 10–30 s. Powtórz drugą nogą.',
    ],
  },
  Cat_Stretch: {
    name: 'Koci grzbiet',
    steps: [
      'Uklęknij w podporze na dłoniach i kolanach.',
      'Wciągnij brzuch i zaokrąglij kręgosłup, lędźwie, barki i szyję, opuszczając głowę.',
      'Wytrzymaj 15 s.',
    ],
  },
  Chair_Leg_Extended_Stretch: {
    name: 'Wyprost nogi na krześle',
    steps: [
      'Usiądź prosto na krześle i złap siedzisko po bokach.',
      'Unieś jedną nogę, prostując kolano i przyciągając palce stopy do siebie.',
      'Powoli odprowadź nogę jak najdalej w bok, potem wróć do środka i opuść.',
      'Powtórz drugą nogą.',
    ],
  },
  Chair_Lower_Back_Stretch: {
    name: 'Skłon w bok na krześle',
    steps: [
      'Usiądź prosto na krześle.',
      'Pochyl się w bok z ręką nad głową; drugą ręką możesz trzymać się krzesła.',
      'Wytrzymaj 10 s i zmień stronę.',
    ],
  },
  Chair_Upper_Body_Stretch: {
    name: 'Rozciąganie górnej części ciała na krześle',
    steps: [
      'Usiądź na brzegu krzesła i złap za oparcie za sobą.',
      'Wyprostuj ręce, trzymaj plecy prosto i wypchnij tułów do przodu, aż poczujesz rozciąganie. Wytrzymaj 20–30 s.',
    ],
  },
  Chest_And_Front_Of_Shoulder_Stretch: {
    name: 'Rozciąganie klatki i przodu barków z kijem',
    steps: [
      'Stań ze złączonymi nogami, trzymając drążek lub kij od szczotki.',
      'Złap kij nachwytem, nieco szerzej niż na szerokość barków, przed sobą.',
      'Ostrożnie przenieś kij w górę i za głowę.',
    ],
  },
  Chest_Stretch_on_Stability_Ball: {
    name: 'Rozciąganie klatki na piłce',
    steps: [
      'Uklęknij w podporze obok piłki gimnastycznej.',
      'Połóż łokieć na piłce, ręka odwiedziona w bok. To pozycja wyjściowa.',
      'Opuść tułów w stronę podłogi, łokieć zostaje na piłce. Wytrzymaj 20–30 s i zmień rękę.',
    ],
  },
  Chin_To_Chest_Stretch: {
    name: 'Broda do klatki piersiowej',
    steps: [
      'Usiądź na podłodze.',
      'Spleć dłonie z tyłu głowy, kciuki w dół, łokcie do przodu. Powoli przyciągnij głowę do klatki piersiowej i wytrzymaj 20–30 s.',
    ],
  },
  Crossover_Reverse_Lunge: {
    name: 'Zakrok ze skrętem tułowia',
    steps: [
      'Stań w lekkim rozkroku, stopy na szerokość barków. To pozycja wyjściowa.',
      'Zrób zakrok jedną nogą, uginając biodra i przednie kolano, i jednocześnie skręć tułów nad przednią nogę.',
      'Po krótkiej pauzie wróć do pozycji wyjściowej i powtórz na drugą stronę, naprzemiennie.',
    ],
  },
  Dancers_Stretch: {
    name: 'Skręt tancerza',
    steps: [
      'Usiądź na podłodze.',
      'Przełóż ugiętą prawą nogę nad lewą; lewa noga wyprostowana na podłodze.',
      'Lewą rękę oprzyj o prawą nogę, prawą dłoń połóż na podłodze.',
      'Skręć tułów w prawo i wytrzymaj 10–20 s. Zmień stronę.',
    ],
  },
  Dynamic_Back_Stretch: {
    name: 'Dynamiczne wymachy ramion w górę',
    steps: [
      'Stań w lekkim rozkroku, stopy na szerokość barków. To pozycja wyjściowa.',
      'Wyprostowanymi rękami zrób 5–10 wymachów w przód i w górę, za każdym razem zwiększając zakres, aż ręce znajdą się nad głową.',
    ],
  },
  Dynamic_Chest_Stretch: {
    name: 'Dynamiczne rozciąganie klatki',
    steps: [
      'Stań ze złączonymi dłońmi, ręce wyprostowane przed sobą. To pozycja wyjściowa.',
      'Nie zginając rąk, szybko odprowadź je jak najdalej do tyłu i z powrotem — jak przesadne klaśnięcie. Zrób 5–10 powtórzeń, przyspieszając.',
    ],
  },
  Elbow_Circles: {
    name: 'Krążenia łokci',
    steps: [
      'Usiądź albo stań w lekkim rozkroku.',
      'Połóż dłonie na barkach, łokcie na wysokości barków, skierowane w bok.',
      'Powoli rysuj łokciami koła: wydech na początku koła, wdech na końcu.',
    ],
  },
  Elbows_Back: {
    name: 'Łokcie do tyłu',
    steps: [
      'Stań prosto.',
      'Połóż dłonie na dolnej części pleców, palce w dół, łokcie na boki.',
      'Delikatnie ściągaj łokcie do tyłu, jakbyś chciał je złączyć.',
    ],
  },
  'Foot-SMR': {
    name: 'Rolowanie stopy',
    steps: [
      'Usiądź bez butów i połóż stopę łukiem na rollerze (lub kawałku rurki, piłeczce). To pozycja wyjściowa — rozluźniasz powięź podeszwy.',
      'Mocno dociśnij i roluj łuk stopy. Wytrzymaj 10–30 s i zmień stopę.',
    ],
  },
  Frog_Hops: {
    name: 'Żabie skoki',
    steps: [
      'Stań z dłońmi za głową i zejdź do przysiadu, tułów i głowa wyprostowane. To pozycja wyjściowa.',
      'Skocz daleko do przodu, ale nie wysoko. Wyląduj miękko, amortyzując nogami, i od razu skocz znowu. Zrób 5–10 skoków.',
    ],
  },
  Front_Leg_Raises: {
    name: 'Wymachy nogi w przód',
    steps: [
      'Stań bokiem do krzesła lub innego oparcia i przytrzymaj się jedną ręką.',
      'Zrób wymach wyprostowaną nogą w przód, a potem w dół i jak najdalej w tył. Powtórz 5–10 razy i zmień nogę.',
    ],
  },
  Groin_and_Back_Stretch: {
    name: 'Rozciąganie pachwin i pleców',
    steps: [
      'Usiądź na podłodze z ugiętymi kolanami i złączonymi stopami.',
      'Spleć dłonie za głową. To pozycja wyjściowa.',
      'Zwiń się w dół, prowadząc łokcie do wewnętrznej strony ud. Po krótkiej pauzie wróć z uniesioną głową i prostymi plecami. Zrób 10–20 powtórzeń.',
    ],
  },
  Groiners: {
    name: 'Przeskoki stóp do dłoni',
    steps: [
      'Ustaw się w podporze jak do pompki. To pozycja wyjściowa.',
      'Przeskocz obunóż do przodu, lądując stopami obok dłoni; głowa uniesiona.',
      'Wróć do podporu i od razu powtórz. Zrób 10–20 powtórzeń.',
    ],
  },
  'Hamstring-SMR': {
    name: 'Rolowanie tyłu uda',
    steps: [
      'Usiądź z nogami wyprostowanymi na wałku pod tylną stroną ud. Dłonie oprzyj obok lub za sobą. To pozycja wyjściowa.',
      'Unieś biodra na dłoniach i przenieś ciężar na jedną nogę; rozluźnij jej tył uda.',
      'Roluj od pośladka do dołu kolanowego, zatrzymując się w napiętych miejscach na 10–30 s. Powtórz drugą nogą.',
    ],
  },
  Hip_Circles_prone: {
    name: 'Krążenia bioder w klęku podpartym',
    steps: [
      'Uklęknij w podporze na dłoniach i kolanach. Z dobrą postawą unieś jedno ugięte kolano. To pozycja wyjściowa.',
      'Nie prostując nogi, rysuj kolanem jak największe koło.',
      'Zrób powoli kilka powtórzeń i zmień stronę.',
    ],
  },
  Hug_A_Ball: {
    name: 'Przysiad z piłką w objęciach',
    steps: [
      'Ustaw piłkę gimnastyczną między szeroko rozstawionymi nogami.',
      'Opuść biodra w stronę podłogi i obejmij piłkę rękami, żeby się na niej podeprzeć.',
      'Stopy całe na podłodze, kolana nad kostkami. Trzymaj piłkę pewnie, żeby nie odjechała.',
    ],
  },
  'Iliotibial_Tract-SMR': {
    name: 'Rolowanie pasma biodrowo-piszczelowego',
    steps: [
      'Połóż się na boku, dolna noga na wałku między biodrem a kolanem; górną nogę możesz postawić przed sobą.',
      'Przenieś na dolną nogę tyle ciężaru, ile wytrzymasz, i rozluźnij jej mięśnie.',
      'Roluj od biodra do kolana, zatrzymując się w napiętych miejscach na 10–30 s. Powtórz drugą nogą.',
    ],
  },
  Inchworm: {
    name: 'Gąsienica',
    steps: [
      'Stań ze złączonymi stopami. Z prostymi nogami pochyl się i połóż dłonie na podłodze przed sobą. To pozycja wyjściowa.',
      'Powoli przechodź dłońmi do przodu, naprzemiennie, zginając się tylko w biodrach.',
      'Idź tak, aż znajdziesz się w podporze jak do pompki.',
      'Teraz dłonie zostają, a ty drobnymi krokami podchodzisz stopami do dłoni, nogi cały czas proste.',
    ],
  },
  Intermediate_Groin_Stretch: {
    name: 'Rozciąganie pachwiny z paskiem',
    steps: [
      'Połóż się na plecach z wyprostowanymi nogami. Załóż pasek, linkę lub gumę na jedną stopę i odprowadź tę nogę jak najdalej w bok. To pozycja wyjściowa.',
      'Delikatnie ciągnij pasek, aż poczujesz napięcie w pachwinie i tyłu uda. Wytrzymaj 10–20 s i zmień stronę.',
    ],
  },
  Intermediate_Hip_Flexor_and_Quad_Stretch: {
    name: 'Rozciąganie zginacza biodra i czworogłowego z paskiem',
    steps: [
      'Połóż się przodem do podłogi, pasek, linka lub guma założona na jedną stopę.',
      'Zegnij kolano i ciągnij pasek obiema rękami, aż kolano i biodro uniosą się nad podłogę — czujesz rozciąganie zginacza biodra i przodu uda. Wytrzymaj 10–20 s i zmień nogę.',
    ],
  },
  Iron_Crosses_stretch: {
    name: 'Skorpion w leżeniu przodem',
    steps: [
      'Połóż się przodem do podłogi, ręce rozłożone w bok, dłonie przyciśnięte do podłogi. To pozycja wyjściowa.',
      'Zegnij jedno kolano i przełóż nogę za plecami na drugą stronę, próbując dotknąć podłogi przy przeciwnej dłoni.',
      'Szybko wróć i powtórz drugą nogą. Zrób naprzemiennie 10–20 powtórzeń.',
    ],
  },
  IT_Band_and_Glute_Stretch: {
    name: 'Rozciąganie pasma biodrowo-piszczelowego i pośladka z paskiem',
    steps: [
      'Leżąc na plecach, załóż pasek, linkę lub gumę na jedną stopę i przełóż wyprostowaną nogę w poprzek ciała na drugą stronę. To pozycja wyjściowa.',
      'Nie kładąc stopy na podłodze, ciągnij pasek, przyciągając palce stopy do siebie. Wytrzymaj 10–20 s i zmień stronę.',
    ],
  },
  Knee_Across_The_Body: {
    name: 'Skręt z kolanem w poprzek ciała',
    steps: [
      'Połóż się na plecach z wyprostowaną prawą nogą. Ugiętą lewą nogę przełóż w poprzek ciała i dociśnij kolano prawą dłonią w stronę podłogi (nie musi jej dotykać).',
      'Lewą rękę połóż swobodnie obok, głowę obróć w lewo. Kość ogonowa opada w stronę podłogi, a klatka sięga w przeciwną stronę — rozciągasz lędźwie. Zmień stronę.',
    ],
  },
  Knee_Circles: {
    name: 'Krążenia kolan',
    steps: [
      'Stań ze złączonymi nogami, dłonie na biodrach.',
      'Krąż kolanami, oddychając swobodnie.',
      'Zrób zaplanowaną liczbę powtórzeń.',
    ],
  },
  Kneeling_Forearm_Stretch: {
    name: 'Rozciąganie przedramion w klęku',
    steps: [
      'Uklęknij na macie, dłonie płasko na podłodze, palce skierowane do kolan.',
      'Powoli odchylaj się do tyłu, nie odrywając dłoni, aż poczujesz rozciąganie nadgarstków i przedramion. Wytrzymaj 20–30 s.',
    ],
  },
  'Latissimus_Dorsi-SMR': {
    name: 'Rolowanie najszerszego grzbietu',
    steps: [
      'Połóż się z wałkiem pod bokiem pleców, tuż za pachą. To pozycja wyjściowa.',
      'Rękę po rolowanej stronie wyciągnij za głowę, przenieś ciężar na najszerszy grzbietu, górna część ciała nad podłogą. Wytrzymaj 10–30 s i zmień stronę.',
    ],
  },
  'Leg-Up_Hamstring_Stretch': {
    name: 'Rozciąganie tyłu uda z nogą w górze',
    steps: [
      'Połóż się na plecach, zegnij jedno kolano i postaw stopę na podłodze, żeby ustabilizować kręgosłup.',
      'Drugą nogę unieś w górę — jeśli jesteś spięty, nie wyprostujesz jej do końca i to nic. Podeszwa stopy skierowana do sufitu (na ile się da).',
      'Powoli prostuj nogę jak najbardziej i przyciągaj ją w stronę nosa. Zmień stronę.',
    ],
  },
  Looking_At_Ceiling: {
    name: 'Wielbłąd',
    steps: [
      'Uklęknij na podłodze i złap pięty obiema dłońmi.',
      'Wypchnij biodra w górę i do przodu, odchyl głowę i spójrz w sufit, wyginając plecy w łuk.',
    ],
  },
  Lower_Back_Curl: {
    name: 'Unoszenie klatki w leżeniu przodem',
    steps: [
      'Połóż się na brzuchu, ręce rozłożone w bok. To pozycja wyjściowa.',
      'Siłą mięśni lędźwi unieś klatkę piersiową nad podłogę, bez pomagania sobie rękami; głowa uniesiona. Zrób 10–20 powtórzeń.',
    ],
  },
  'Lower_Back-SMR': {
    name: 'Rolowanie lędźwi',
    steps: [
      'Usiądź z wałkiem pod dolną częścią pleców. Skrzyżuj ręce przed sobą i wysuń barki do przodu. To pozycja wyjściowa.',
      'Unieś biodra i odchyl się, ciężar na lędźwiach. Przesuń ciężar lekko w bok — na mięśnie obok kręgosłupa, nie na sam kręgosłup. Roluj, zatrzymując się w napiętych miejscach na 10–30 s. Powtórz po drugiej stronie.',
    ],
  },
  Middle_Back_Stretch: {
    name: 'Skręt tułowia w staniu',
    steps: [
      'Stań w rozkroku na szerokość barków, dłonie na biodrach.',
      'Skręć tułów w pasie, aż poczujesz rozciąganie. Wytrzymaj 10–15 s i skręć w drugą stronę.',
    ],
  },
  'Neck-SMR': {
    name: 'Rolowanie karku',
    steps: [
      'Przyłóż roller do masażu lub wałek do ciasta z tyłu szyi — nie na kręgosłup, tylko lekko z boku, na mięśnie obok niego. To pozycja wyjściowa.',
      'Od góry karku powoli roluj w dół, zatrzymując się w napiętych miejscach na 10–30 s.',
    ],
  },
  On_Your_Side_Quad_Stretch: {
    name: 'Rozciąganie czworogłowego uda w leżeniu na boku',
    steps: [
      'Połóż się na prawym boku, prawe kolano zgięte pod kątem 90° przed sobą — stabilizuje tułów.',
      'Zegnij lewe kolano i złap lewą stopę lewą dłonią. Wypchnij lewe biodro do przodu, a stopą naciskaj na dłoń — rozciągasz też zginacz biodra. Zmień stronę.',
    ],
  },
  'On-Your-Back_Quad_Stretch': {
    name: 'Rozciąganie czworogłowego uda na ławce',
    steps: [
      'Połóż się na płaskiej ławce lub stopniu, jedna noga i ręka zwisają z boku.',
      'Zegnij kolano i złap grzbiet stopy, nie wyginając lędźwi.',
      'Wciągnij pępek, trzymaj neutralny kręgosłup i naciskaj stopą na dłoń. Żeby dołożyć rozciąganie biodra, unieś biodro trzymanej nogi w stronę sufitu.',
      'Zmień stronę.',
    ],
  },
  One_Arm_Against_Wall: {
    name: 'Rozciąganie najszerszego grzbietu przy ścianie',
    steps: [
      'Stań i oprzyj ugiętą rękę o ścianę lub framugę.',
      'Powoli pochylaj się w stronę ręki, aż poczujesz rozciąganie najszerszego grzbietu.',
    ],
  },
  One_Half_Locust: {
    name: 'Pół szarańczy',
    steps: [
      'Połóż się przodem do podłogi.',
      'Lewą dłoń wsuń pod lewe biodro, żeby osłonić kość biodrową i łonową.',
      'Zegnij prawe kolano i złap stopę prawą dłonią.',
      'Unieś stopę i jednocześnie barki nad podłogę — rozciągasz też prawy zginacz biodra, klatkę i barki. Zmień stronę. Jeśli plecy pozwalają, spróbuj obiema rękami i nogami naraz.',
    ],
  },
  One_Handed_Hang: {
    name: 'Zwis na jednej ręce z podparciem',
    steps: [
      'Złap drążek jedną ręką nachwytem, stopy zostają na podłodze lub stopniu.',
      'Przenieś na rękę większość ciężaru ciała, nie odrywając stóp. Wytrzymaj 10–20 s i zmień rękę.',
    ],
  },
  One_Knee_To_Chest: {
    name: 'Kolano do klatki piersiowej',
    steps: [
      'Połóż się na plecach.',
      'Jedną nogę wyprostuj, drugie kolano przyciągnij do klatki, trzymając pod kolanem, żeby nie obciążać rzepki.',
      'Delikatnie przyciągaj kolano w stronę nosa.',
      'Zmień stronę. Rozciągasz pośladek i lędźwie ugiętej nogi oraz zginacz biodra prostej.',
    ],
  },
  Overhead_Stretch: {
    name: 'Wyciągnięcie z dłońmi nad głową',
    steps: [
      'Stań prosto, spleć palce i odwróć dłonie do sufitu. Barki w dół, ręce prostuj w górę.',
      'Ściągnij kość ogonową w dół i ustabilizuj tułów, żeby rozciągnąć cały tułów z przodu i z tyłu.',
    ],
  },
  Pelvic_Tilt_Into_Bridge: {
    name: 'Podwinięcie miednicy do mostka',
    steps: [
      'Połóż się na plecach, stopy na podłodze, pięty pod kolanami.',
      'Unieś tylko kość ogonową w stronę sufitu, rozciągając lędźwie (jeszcze nie cały kręgosłup). Wciągnij brzuch.',
      'Żeby przejść do mostka, unieś cały kręgosłup oprócz szyi.',
    ],
  },
  Peroneals_Stretch: {
    name: 'Rozciąganie mięśni strzałkowych z paskiem',
    steps: [
      'Usiądź i załóż pasek, linkę lub gumę na jedną stopę. To pozycja wyjściowa.',
      'Z wyprostowaną nogą i piętą nad podłogą ciągnij pasek tak, żeby wewnętrzna krawędź stopy szła do ciebie. Wytrzymaj 10–20 s i zmień stronę.',
    ],
  },
  'Peroneals-SMR': {
    name: 'Rolowanie mięśni strzałkowych',
    steps: [
      'Połóż się na boku, oparty na przedramieniu i na wałku pod zewnętrzną stroną goleni. Górną nogę połóż na dolnej albo postaw przed sobą. To pozycja wyjściowa.',
      'Unieś biodra i roluj boczną stronę goleni od kolana do kostki, zatrzymując się w napiętych miejscach na 10–30 s. Powtórz drugą nogą.',
    ],
  },
  'Piriformis-SMR': {
    name: 'Rolowanie mięśnia gruszkowatego',
    steps: [
      'Usiądź pośladkami na wałku, kolana ugięte, kostka jednej nogi założona na kolano drugiej. To pozycja wyjściowa.',
      'Przenieś ciężar na stronę założonej nogi i roluj pośladek, aż poczujesz napięcie w górnej części. Możesz przyciągać ugięte kolano ręką do klatki. Wytrzymaj 10–30 s i zmień stronę.',
    ],
  },
  Posterior_Tibialis_Stretch: {
    name: 'Rozciąganie mięśnia piszczelowego tylnego z paskiem',
    steps: [
      'Usiądź i załóż pasek, linkę lub gumę na jedną stopę. To pozycja wyjściowa.',
      'Z wyprostowaną nogą i piętą nad podłogą ciągnij pasek tak, żeby zewnętrzna krawędź stopy szła do ciebie. Wytrzymaj 10–20 s i zmień stronę.',
    ],
  },
  Pyramid: {
    name: 'Piramida na piłce',
    steps: [
      'Przetocz się tułowiem do przodu na piłkę gimnastyczną, aż biodra znajdą się na jej szczycie — to najwyższy punkt ciała.',
      'Oprzyj dłonie i stopy na podłodze. Ręce i nogi mogą być lekko ugięte albo proste, zależnie od rozmiaru piłki i twojej gibkości. Przy okazji wzmacniasz stabilizację tułowia i barków.',
    ],
  },
  'Quadriceps-SMR': {
    name: 'Rolowanie czworogłowego uda',
    steps: [
      'Połóż się przodem, oparty na dłoniach lub przedramionach, wałek pod przodem jednego uda, stopa nad podłogą. Rozluźnij nogę. To pozycja wyjściowa.',
      'Przenieś na rolowaną nogę tyle ciężaru, ile wytrzymasz, i roluj od kolana do biodra, zatrzymując się w napiętych miejscach na 10–30 s. Zmień stronę.',
    ],
  },
  Rear_Leg_Raises: {
    name: 'Wznosy nogi w tył w klęku podpartym',
    steps: [
      'Uklęknij w podporze na macie, wzrok w przód, kolana zgięte pod kątem 90°. To pozycja wyjściowa.',
      'Wyprostuj jedną nogę w górę i w tył, prostując kolano i biodro. Zrób 5–10 powtórzeń i zmień stronę.',
    ],
  },
  'Rhomboids-SMR': {
    name: 'Rolowanie górnej części pleców',
    steps: [
      'Połóż się na plecach z wałkiem pod górną częścią pleców. Skrzyżuj ręce przed sobą, wysuwając barki do przodu. To pozycja wyjściowa.',
      'Unieś biodra, ciężar na wałku. Przenoś ciężar raz na jedną, raz na drugą stronę, rolując środek i górę pleców. Zatrzymuj się w napiętych miejscach na 10–30 s.',
    ],
  },
  Round_The_World_Shoulder_Stretch: {
    name: 'Przeprost barków z kijem',
    steps: [
      'Stań prosto ze złączonymi nogami, trzymając drążek lub kij od szczotki.',
      'Trzymaj kij za biodrami nachwytem, szerzej niż na szerokość barków, kciuki na zewnątrz.',
      'Powoli unoś ręce za plecami w górę. Nie forsuj, kiedy robi się ciężko.',
    ],
  },
  Runners_Stretch: {
    name: 'Rozciąganie biegacza',
    steps: [
      'Najłatwiej wejść w pozycję ze stania: cofnij jedną nogę i powoli opuść tułów w stronę podłogi.',
      'Przednia pięta zostaje na podłodze (jeśli się unosi, cofnij tylną nogę dalej).',
      'Połóż dłonie po obu stronach przedniej stopy. Żeby pogłębić, unieś pośladki w stronę sufitu i powoli je opuść. Rozciągasz zginacz biodra tylnej nogi oraz tył uda i pośladek przedniej.',
    ],
  },
  Scissor_Kick: {
    name: 'Nożyce pionowe',
    steps: [
      'Połóż się na plecach na macie, ręce wyprostowane wzdłuż boków, dłonie w dół — ręce przez cały czas się nie ruszają.',
      'Z lekko ugiętymi kolanami unieś nogi tak, żeby pięty były ok. 15 cm nad podłogą. To pozycja wyjściowa.',
      'Unieś lewą nogę do ok. 45°, a prawą opuść, aż pięta będzie kilka centymetrów nad podłogą.',
      'Zamień nogi. Pamiętaj o oddychaniu.',
      'Zrób zaplanowaną liczbę powtórzeń.',
    ],
  },
  Seated_Calf_Stretch: {
    name: 'Rozciąganie łydki w siadzie',
    steps: [
      'Usiądź prosto na macie.',
      'Zegnij jedno kolano i postaw stopę na podłodze, żeby ustabilizować tułów.',
      'Drugą nogę wyprostuj i przyciągnij palce stopy do siebie.',
      'Gumą, ręcznikiem lub dłonią (jeśli sięgasz) przyciągaj palce do siebie. Wytrzymaj 10–20 s i zmień stronę.',
    ],
  },
  Seated_Floor_Hamstring_Stretch: {
    name: 'Skłon do jednej nogi w siadzie',
    steps: [
      'Usiądź na macie, prawa noga wyprostowana przed sobą, lewa ugięta, stopa przy wewnętrznej stronie prawego uda.',
      'Pochyl się z bioder i sięgaj do kostki, aż poczujesz rozciąganie tyłu uda. Wytrzymaj 15 s i zmień stronę.',
    ],
  },
  Seated_Hamstring_and_Calf_Stretch: {
    name: 'Rozciąganie tyłu uda i łydki w siadzie z paskiem',
    steps: [
      'Załóż pasek, linkę lub gumę na jedną stopę i usiądź z wyprostowanymi nogami. To pozycja wyjściowa.',
      'Lekko pochyl się do przodu i ciągnij pasek, przyciągając palce stopy do siebie. Wytrzymaj 10–20 s i zmień nogę.',
    ],
  },
  Seated_Overhead_Stretch: {
    name: 'Skłon w bok w siadzie motyla',
    steps: [
      'Usiądź prosto na macie.',
      'Złącz podeszwy stóp ok. 15–20 cm przed biodrami.',
      'Jedną dłoń połóż na podłodze obok siebie, drugą za głową.',
      'Unoś łokieć do sufitu, przechylając tułów w drugą stronę. Wytrzymaj 10–20 s i zmień stronę.',
    ],
  },
  Shoulder_Circles: {
    name: 'Krążenia barków',
    steps: [
      'Z rozluźnionymi barkami i rękami luźno wzdłuż tułowia (albo na kolanach, jeśli siedzisz) krąż barkami: do przodu, w górę, do tyłu i w dół.',
      'Zmień kierunek. Możesz krążyć barkami naprzemiennie albo oboma naraz.',
    ],
  },
  Shoulder_Raise: {
    name: 'Unoszenie barków',
    steps: ['Z rękami luźno wzdłuż tułowia unieś barki do uszu i opuść je.'],
  },
  Shoulder_Stretch: {
    name: 'Rozciąganie barku',
    steps: ['Przełóż wyprostowaną lewą rękę w poprzek ciała i przytrzymaj ją.'],
  },
  Side_Leg_Raises: {
    name: 'Wymachy nogi w bok',
    steps: [
      'Stań na jednej nodze przy krześle, możesz się go przytrzymać. To pozycja wyjściowa.',
      'Wyprostowaną nogą zrób wymach jak najdalej w bok, a potem w dół i przed nogę podporową.',
      'Powtórz 5–10 razy, zwiększając zakres ruchu.',
    ],
  },
  Side_Lying_Groin_Stretch: {
    name: 'Rozciąganie pachwiny w leżeniu na boku',
    steps: [
      'Połóż się na prawym boku i zegnij prawe kolano przed sobą, żeby ustabilizować tułów.',
      'Oprzyj głowę na prawej dłoni lub barku. Unieś lewą nogę i złap ją pod kolanem (łatwiej) albo za stopę (trudniej).',
      'Przyciągaj lewe kolano do lewego barku. Żeby pogłębić, wyprostuj lewą nogę. Zmień stronę.',
    ],
  },
  Side_Neck_Stretch: {
    name: 'Rozciąganie boku szyi',
    steps: [
      'Rozluźnij barki i delikatnie przechyl głowę w stronę barku.',
      'Pomóż sobie, lekko dociągając głowę dłonią.',
    ],
  },
  Side_Wrist_Pull: {
    name: 'Rozciąganie z ciągnięciem nadgarstka',
    steps: [
      'Najlepiej na stojąco. Przełóż lewą rękę przed sobą przez środek ciała i złap lewy nadgarstek prawą dłonią na wysokości bioder. Zacznij z ugiętą lewą ręką.',
      'Powoli prostuj ją, ciągnij i unoś do wysokości barku. Rozciąganie ma iść z pleców, nie z barku — nie ciągnij za mocno. Zmień stronę.',
    ],
  },
  'Side-Lying_Floor_Stretch': {
    name: 'Rozciąganie boku w leżeniu na boku',
    steps: [
      'Połóż się na lewym boku, lewe kolano ugięte przed sobą — stabilizuje tułów (pomóż sobie mięśniami brzucha).',
      'Wyprostuj prawą nogę i oprzyj stopę na podłodze za lewą. Prawą rękę wyprostuj za głowę i delikatnie ciągnij za prawy nadgarstek, rozciągając cały prawy bok. Zmień stronę.',
    ],
  },
  Sit_Squats: {
    name: 'Półprzysiady',
    steps: [
      'Stań w rozkroku na szerokość barków. To pozycja wyjściowa.',
      'Zegnij kolana i biodra, siadając biodrami do tyłu.',
      'Zejdź tylko część drogi, powyżej równoległej, i szybko wróć do pozycji wyjściowej. Zrób 5–10 powtórzeń.',
    ],
  },
  Spinal_Stretch: {
    name: 'Skręt kręgosłupa na krześle',
    steps: [
      'Usiądź na krześle z prostymi plecami, stopy na podłodze.',
      'Spleć dłonie za głową, łokcie na boki, broda w dół.',
      'Skręć tułów w jedną stronę jak najdalej, ok. 3 razy. Potem pochyl się i skręć tak, żeby sięgnąć łokciem do podłogi po wewnętrznej stronie kolana.',
      'Wróć do siadu prostego i powtórz w drugą stronę.',
    ],
  },
  Split_Squats: {
    name: 'Wykroki z przeskokiem',
    steps: [
      'Ze stania przeskocz do wykroku — jedna noga z przodu, druga z tyłu — uginając kolana i lekko opuszczając biodra.',
      'Na dole od razu się odbij, w skoku zamień nogi. Zrób 5–10 powtórzeń na nogę.',
    ],
  },
  Standing_Biceps_Stretch: {
    name: 'Rozciąganie bicepsów w staniu',
    steps: [
      'Spleć dłonie za plecami, wyprostuj ręce i obróć je tak, żeby dłonie były skierowane w dół.',
      'Unoś ręce, aż poczujesz rozciąganie bicepsów, i wytrzymaj.',
    ],
  },
  Standing_Elevated_Quad_Stretch: {
    name: 'Rozciąganie czworogłowego uda z nogą na ławce',
    steps: [
      'Stań tyłem do ławki lub stopnia, ok. 60–90 cm od niej.',
      'Unieś jedną nogę do tyłu i oprzyj stopę na ławce — grzbietem albo palcami, jak ci wygodniej.',
      'Kolano nogi podporowej lekko ugięte, nie wysuwaj go przed palce. Zmień stronę.',
    ],
  },
  Standing_Gastrocnemius_Calf_Stretch: {
    name: 'Rozciąganie łydki z piętą na stopniu',
    steps: [
      'Postaw prawą piętę na stopniu z wyprostowanym kolanem i pochyl się, łapiąc prawą dłonią palce prawej stopy. Lewe kolano lekko ugięte, plecy proste.',
      'Ciężar ciała na lewej nodze, lewa dłoń na lewym udzie.',
      'Przyciągaj palce prawej stopy w stronę kolana, aż poczujesz rozciąganie łydki.',
    ],
  },
  Standing_Hamstring_and_Calf_Stretch: {
    name: 'Rozciąganie tyłu uda i łydki w staniu z paskiem',
    steps: [
      'Załóż pasek, gumę lub linkę na jedną stopę i wysuń ją do przodu.',
      'Ugnij tylną nogę, przednia zostaje prosta. Unieś palce przedniej stopy i pochyl się do przodu.',
      'Ciągnij pasek za grzbiet stopy, żeby pogłębić rozciąganie łydki. Wytrzymaj 10–20 s i zmień nogę.',
    ],
  },
  Standing_Hip_Circles: {
    name: 'Krążenia bioder w staniu',
    steps: [
      'Stań na jednej nodze, trzymając się pionowego oparcia.',
      'Unieś wolne kolano do 90°. To pozycja wyjściowa.',
      'Otwórz biodro jak najszerzej, rysując kolanem duże koło.',
      'Zrób powoli kilka powtórzeń i zmień stronę.',
    ],
  },
  Standing_Hip_Flexors: {
    name: 'Rozciąganie zginaczy biodra w staniu',
    steps: [
      'Stań prosto, kręgosłup pionowo, lewa stopa lekko przed prawą.',
      'Zegnij oba kolana i unieś tylną piętę, wypychając prawe biodro do przodu. To lekkie rozciąganie — trudno rozluźnić zginacz biodra, stojąc na nim. Zmień stronę.',
    ],
  },
  Standing_Lateral_Stretch: {
    name: 'Skłon w bok w staniu',
    steps: [
      'Stań w rozkroku nieco szerszym niż biodra, kolana lekko ugięte.',
      'Prawą dłoń połóż na prawym biodrze, żeby podeprzeć kręgosłup.',
      'Unieś lewą rękę pionowo i połóż lewą dłoń za głową. Trzymając ją tam, przechyl tułów w prawo.',
      'Ciężar równo na obu nogach (nie wypychaj lewego biodra). Zmień stronę.',
    ],
  },
  Standing_Pelvic_Tilt: {
    name: 'Podwinięcie miednicy w staniu',
    steps: [
      'Stań w rozkroku na szerokość bioder.',
      'Lekko ugnij kolana, żeby były miękkie i sprężyste.',
      'Kilka razy przechyl miednicę do przodu i do tyłu, potem przytrzymaj kość ogonową podwiniętą do przodu.',
    ],
  },
  Standing_Soleus_And_Achilles_Stretch: {
    name: 'Rozciąganie płaszczkowatego i ścięgna Achillesa w staniu',
    steps: [
      'Stań w rozkroku na szerokość bioder, jedna stopa lekko przed drugą.',
      'Ugnij oba kolana, tylna pięta zostaje na podłodze. Zmień stronę.',
    ],
  },
  Stomach_Vacuum: {
    name: 'Próżnia brzuszna',
    steps: [
      'Stań prosto w rozkroku na szerokość barków, dłonie na biodrach. To pozycja wyjściowa.',
      'Powoli nabierz jak najwięcej powietrza, a potem zrób pełny wydech, wciągając brzuch jak najmocniej — jakby pępek miał dotknąć kręgosłupa. Przytrzymaj.',
      'Jedno napięcie trwa ok. 20 s; w trakcie oddychaj spokojnie. Potem zrób wdech i rozluźnij brzuch.',
      'Z czasem wydłużaj napięcie do 40–60 s.',
      'Zrób zaplanowaną liczbę serii.',
    ],
  },
  Superman: {
    name: 'Superman',
    steps: [
      'Połóż się przodem na macie, ręce wyprostowane przed sobą. To pozycja wyjściowa.',
      'Jednocześnie unieś ręce, nogi i klatkę nad podłogę i wytrzymaj 2 s, napinając lędźwie. Wydech przy unoszeniu.',
      'Powoli opuść ręce, nogi i klatkę, robiąc wdech.',
      'Zrób zaplanowaną liczbę powtórzeń.',
    ],
  },
  The_Straddle: {
    name: 'Skłon w siadzie rozkrocznym',
    steps: [
      'Usiądź prosto z nogami rozłożonymi w szerokie V.',
      'Z dłońmi na podłodze pochyl się jak najdalej do przodu. Wytrzymaj 10–20 s.',
    ],
  },
  Toe_Touchers: {
    name: 'Sięganie do stóp w leżeniu',
    steps: [
      'Połóż się na plecach na macie, ręce wzdłuż boków, dłonie w dół.',
      'Ze złączonymi nogami powoli unieś je prawie pionowo, kolana lekko ugięte, podeszwy równolegle do podłogi.',
      'Unieś wyprostowane ręce pod kątem ok. 45° do podłogi. To pozycja wyjściowa.',
      'Z lędźwiami przyciśniętymi do podłogi powoli unieś tułów i sięgnij dłońmi do palców stóp, robiąc wydech.',
      'Powoli wróć do pozycji wyjściowej z wdechem, ręce wciąż wyprostowane w stronę stóp.',
      'Zrób zaplanowaną liczbę powtórzeń.',
    ],
  },
  Torso_Rotation: {
    name: 'Skręty tułowia z piłką',
    steps: [
      'Stań prosto, trzymając piłkę gimnastyczną w wyprostowanych rękach przed sobą. To pozycja wyjściowa.',
      'Skręć tułów w jedną stronę, wzrokiem podążając za piłką, potem w drugą. Zrób 10–20 powtórzeń.',
    ],
  },
  Tricep_Side_Stretch: {
    name: 'Rozciąganie tricepsa w poprzek ciała',
    steps: [
      'Przełóż prawą rękę w poprzek ciała nad lewy bark i przytrzymaj łokieć lewą dłonią, aż poczujesz rozciąganie tricepsa. Zmień rękę.',
    ],
  },
  Triceps_Stretch: {
    name: 'Rozciąganie tricepsa za głową',
    steps: [
      'Sięgnij dłonią za głowę, złap łokieć drugą ręką i delikatnie ciągnij. Wytrzymaj 10–20 s i zmień stronę.',
    ],
  },
  Upper_Back_Stretch: {
    name: 'Rozciąganie górnej części pleców',
    steps: [
      'Spleć palce, kciuki w dół, i wyciągnij dłonie przed siebie, zaokrąglając barki.',
    ],
  },
  'Upper_Back-Leg_Grab': {
    name: 'Skłon z obejmowaniem ud',
    steps: [
      'W siadzie pochyl się i obejmij uda od spodu obiema rękami.',
      'Kolana razem, nogi wyprostowane — opuszczaj klatkę do kolan. Odpychając plecy od kolan, rozciągniesz też środek pleców.',
    ],
  },
  Windmills: {
    name: 'Wiatraki w leżeniu',
    steps: [
      'Połóż się na plecach, ręce rozłożone w bok, nogi proste. To pozycja wyjściowa.',
      'Unieś jedną nogę i szybko przełóż ją w poprzek ciała, próbując dotknąć podłogi przy przeciwnej dłoni.',
      'Wróć i powtórz drugą nogą. Zrób naprzemiennie 10–20 powtórzeń.',
    ],
  },
  Worlds_Greatest_Stretch: {
    name: 'Najlepsze rozciąganie świata',
    steps: [
      'Ćwiczenie w trzech częściach. Zrób wykrok: przednia stopa cała na podłodze, tylna na palcach. Zejdź nisko, aż tylne kolano prawie dotknie podłogi; tułów wyprostowany. Wytrzymaj 10–20 s.',
      'Połóż na podłodze rękę po stronie przedniej nogi, łokieć przy stopie. Drugą dłoń oprzyj o podłogę równolegle do przedniej nogi.',
      'Po 10–20 s połóż dłonie po obu stronach przedniej stopy, unieś jej palce i wyprostuj przednią nogę (w razie potrzeby przestaw tylną). Wytrzymaj 10–20 s i powtórz całość na drugą stronę.',
    ],
  },
  Wrist_Circles: {
    name: 'Krążenia nadgarstków',
    steps: [
      'Stań prosto w rozkroku na szerokość barków. Unieś ręce w bok do wysokości barków — ciało tworzy literę T, dłonie w dół. To pozycja wyjściowa.',
      'Nie ruszając niczym poza nadgarstkami, krąż nimi do przodu, jakbyś rysował dłońmi koła. Oddychaj swobodnie.',
      'Zrób zaplanowaną liczbę powtórzeń.',
    ],
  },
};
