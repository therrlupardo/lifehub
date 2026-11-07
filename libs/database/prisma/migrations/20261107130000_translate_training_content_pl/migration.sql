-- Polish names and descriptions for the hand-written training seed
-- (20260803062942_seed_training_content), which shipped in English while the
-- app is Polish. That migration is already deployed, so it is not edited —
-- the text is translated here instead.
--
-- Each column is updated only where it still holds the original English text,
-- so a name or description the owner already edited is left alone, and
-- re-running is a no-op. RoutineItem has no user-visible text columns.

-- region Exercises

UPDATE "Exercise" AS e SET "name" = t.pl
FROM (VALUES
  ('10000000-0000-0000-0000-000000000001', 'isometric hang (4, open grip)', 'Zwis izometryczny (4 palce, chwyt otwarty)'),
  ('10000000-0000-0000-0000-000000000002', 'isometric hang (front 3, open grip)', 'Zwis izometryczny (przednia trójka, chwyt otwarty)'),
  ('10000000-0000-0000-0000-000000000003', 'isometric hang (front 2, open grip)', 'Zwis izometryczny (przednia dwójka, chwyt otwarty)'),
  ('10000000-0000-0000-0000-000000000004', 'isometric hang (middle 2, open grip)', 'Zwis izometryczny (środkowa dwójka, chwyt otwarty)'),
  ('10000000-0000-0000-0000-000000000005', 'isometric hang (front 2, half crimp)', 'Zwis izometryczny (przednia dwójka, półzacisk)'),
  ('10000000-0000-0000-0000-000000000006', 'isometric hang (middle 2, half crimp)', 'Zwis izometryczny (środkowa dwójka, półzacisk)'),
  ('10000000-0000-0000-0000-000000000007', 'upward salute', 'Wyciągnięcie ramion w górę'),
  ('10000000-0000-0000-0000-000000000008', 'toe touch', 'Skłon do palców stóp'),
  ('10000000-0000-0000-0000-000000000009', 'lunge', 'Niski wykrok'),
  ('10000000-0000-0000-0000-00000000000a', 'upward dog', 'Pies z głową w górę'),
  ('10000000-0000-0000-0000-00000000000b', 'child''s pose', 'Pozycja dziecka'),
  ('10000000-0000-0000-0000-00000000000c', 'downward dog', 'Pies z głową w dół'),
  ('10000000-0000-0000-0000-00000000000d', 'wide leg bend', 'Skłon w szerokim rozkroku'),
  ('10000000-0000-0000-0000-00000000000e', 'chest opener', 'Otwarcie klatki piersiowej'),
  ('10000000-0000-0000-0000-00000000000f', 'side lunge', 'Wykrok w bok'),
  ('10000000-0000-0000-0000-000000000010', 'thunderbolt', 'Pozycja diamentu'),
  ('10000000-0000-0000-0000-000000000011', 'pigeon', 'Gołąb'),
  ('10000000-0000-0000-0000-000000000012', 'seated twist', 'Skręt w siadzie'),
  ('10000000-0000-0000-0000-000000000013', 'knees-to-chest', 'Kolana do klatki piersiowej'),
  ('10000000-0000-0000-0000-000000000014', 'lying figure four', 'Czwórka w leżeniu'),
  ('10000000-0000-0000-0000-000000000015', 'lying hamstring', 'Rozciąganie tyłu uda w leżeniu'),
  ('10000000-0000-0000-0000-000000000016', 'reclined butterfly', 'Motyl w leżeniu'),
  ('10000000-0000-0000-0000-000000000017', 'spinal twist', 'Skręt kręgosłupa w leżeniu'),
  ('10000000-0000-0000-0000-000000000018', 'quad stretch', 'Rozciąganie czworogłowego uda'),
  ('10000000-0000-0000-0000-000000000019', 'butterfly', 'Motyl'),
  ('10000000-0000-0000-0000-00000000001a', 'seated fold', 'Skłon w siadzie'),
  ('10000000-0000-0000-0000-00000000001b', 'plow', 'Pług')
) AS t (id, en, pl)
WHERE e."id" = t.id AND e."name" = t.en;

UPDATE "Exercise" AS e SET "description" = t.pl
FROM (VALUES
  ('10000000-0000-0000-0000-000000000001', 'Hang from a hangboard edge using all four fingers in an open-hand (open grip) position, holding a static, motionless position for the set duration.',
   'Zwis na listwie chwytotablicy na czterech palcach w chwycie otwartym.' || E'\n' || 'Trzymaj nieruchomo przez zadany czas.'),
  ('10000000-0000-0000-0000-000000000002', 'Hang using the front three fingers (index, middle, ring) in an open-hand grip, keeping the pinky off the edge for the set duration.',
   'Zwis na przedniej trójce (wskazujący, środkowy, serdeczny) w chwycie otwartym.' || E'\n' || 'Mały palec poza listwą, trzymaj przez zadany czas.'),
  ('10000000-0000-0000-0000-000000000003', 'Hang using only the front two fingers (index and middle) in an open-hand grip, a demanding two-finger static hold.',
   'Zwis tylko na przedniej dwójce (wskazujący i środkowy) w chwycie otwartym.' || E'\n' || 'Wymagający statyczny zwis na dwóch palcach — trzymaj przez zadany czas.'),
  ('10000000-0000-0000-0000-000000000004', 'Hang using the middle two fingers (middle and ring) in an open-hand grip, keeping the index and pinky off the edge.',
   'Zwis na środkowej dwójce (środkowy i serdeczny) w chwycie otwartym.' || E'\n' || 'Palec wskazujący i mały poza listwą, trzymaj przez zadany czas.'),
  ('10000000-0000-0000-0000-000000000005', 'Hang using the front two fingers (index and middle) in a half-crimp grip, first knuckle bent and thumb resting alongside.',
   'Zwis na przedniej dwójce (wskazujący i środkowy) w półzacisku.' || E'\n' || 'Pierwszy staw zgięty, kciuk luźno obok, trzymaj przez zadany czas.'),
  ('10000000-0000-0000-0000-000000000006', 'Hang using the middle two fingers (middle and ring) in a half-crimp grip, first knuckle bent for the set duration.',
   'Zwis na środkowej dwójce (środkowy i serdeczny) w półzacisku.' || E'\n' || 'Pierwszy staw zgięty, trzymaj przez zadany czas.'),
  ('10000000-0000-0000-0000-000000000007', 'Stand tall and reach both arms straight overhead, lengthening the spine and gently arching back.',
   'Stań prosto i wyciągnij obie ręce nad głowę.' || E'\n' || 'Wydłuż kręgosłup i delikatnie odchyl się do tyłu.'),
  ('10000000-0000-0000-0000-000000000008', 'From standing, hinge forward at the hips and reach toward the toes, letting the head and neck relax.',
   'Ze stania pochyl się z bioder i sięgnij do palców stóp.' || E'\n' || 'Rozluźnij głowę i szyję.'),
  ('10000000-0000-0000-0000-000000000009', 'Step one leg forward into a deep lunge, back knee low, stretching the hip flexor of the trailing leg.',
   'Zrób głęboki wykrok jedną nogą do przodu, tylne kolano nisko.' || E'\n' || 'Czujesz rozciąganie zginacza biodra tylnej nogi.'),
  ('10000000-0000-0000-0000-00000000000a', 'Lying face down, press through the hands to lift the chest and thighs off the floor, opening the front of the body.',
   'Połóż się przodem do podłogi.' || E'\n' || 'Odepchnij się dłońmi, unosząc klatkę i uda nad podłogę, i otwórz przód ciała.'),
  ('10000000-0000-0000-0000-00000000000b', 'Kneel and sit back onto the heels, reaching the arms forward and resting the forehead on the floor.',
   'Uklęknij i usiądź na piętach.' || E'\n' || 'Wyciągnij ręce przed siebie i oprzyj czoło o podłogę.'),
  ('10000000-0000-0000-0000-00000000000c', 'From hands and knees, lift the hips up and back into an inverted V, pressing the heels toward the floor.',
   'Z klęku podpartego unieś biodra w górę i do tyłu w odwrócone V.' || E'\n' || 'Dociskaj pięty w stronę podłogi.'),
  ('10000000-0000-0000-0000-00000000000d', 'Stand with feet wide apart and fold forward at the hips, letting the head hang toward the floor.',
   'Stań w szerokim rozkroku.' || E'\n' || 'Pochyl się z bioder do przodu, głowa swobodnie zwisa w stronę podłogi.'),
  ('10000000-0000-0000-0000-00000000000e', 'Clasp the hands behind the back and gently lift the arms while opening the chest and shoulders.',
   'Spleć dłonie za plecami.' || E'\n' || 'Delikatnie unieś ręce, otwierając klatkę i barki.'),
  ('10000000-0000-0000-0000-00000000000f', 'Step one leg out wide and bend that knee while keeping the other leg straight, stretching the inner thigh.',
   'Zrób szeroki krok w bok i ugnij to kolano, druga noga prosta.' || E'\n' || 'Czujesz rozciąganie wewnętrznej strony uda.'),
  ('10000000-0000-0000-0000-000000000010', 'Kneel and sit back onto the heels with the spine tall, stretching the ankles and quadriceps.',
   'Uklęknij i usiądź na piętach z wyprostowanym kręgosłupem.' || E'\n' || 'Rozciągasz kostki i przód ud.'),
  ('10000000-0000-0000-0000-000000000011', 'From a lunge, bring the front shin across the body and lower the hips to stretch the outer hip and glute.',
   'Z wykroku przełóż przednią goleń w poprzek ciała.' || E'\n' || 'Opuść biodra, rozciągając zewnętrzną stronę biodra i pośladek.'),
  ('10000000-0000-0000-0000-000000000012', 'Sit with legs extended, cross one foot over the opposite knee, and rotate the torso toward the bent leg.',
   'Usiądź z wyprostowanymi nogami i przełóż jedną stopę za kolano drugiej nogi.' || E'\n' || 'Skręć tułów w stronę ugiętej nogi.'),
  ('10000000-0000-0000-0000-000000000013', 'Lying on the back, pull both knees toward the chest to release tension in the lower back.',
   'Połóż się na plecach.' || E'\n' || 'Przyciągnij oba kolana do klatki, rozluźniając dolną część pleców.'),
  ('10000000-0000-0000-0000-000000000014', 'Lying on the back, cross one ankle over the opposite knee and pull the far thigh toward the chest.',
   'Połóż się na plecach i załóż kostkę jednej nogi na kolano drugiej.' || E'\n' || 'Przyciągnij udo dolnej nogi do klatki.'),
  ('10000000-0000-0000-0000-000000000015', 'Lying on the back, hold behind one thigh and straighten the leg toward the ceiling to stretch the hamstring.',
   'Połóż się na plecach i złap jedną nogę pod udem.' || E'\n' || 'Prostuj ją w stronę sufitu, rozciągając tył uda.'),
  ('10000000-0000-0000-0000-000000000016', 'Lying on the back, bring the soles of the feet together and let the knees fall open to the sides.',
   'Połóż się na plecach i złącz podeszwy stóp.' || E'\n' || 'Pozwól kolanom swobodnie opaść na boki.'),
  ('10000000-0000-0000-0000-000000000017', 'Lying on the back, drop both knees to one side while keeping the shoulders flat on the floor.',
   'Połóż się na plecach.' || E'\n' || 'Opuść oba kolana na jedną stronę, barki zostają na podłodze.'),
  ('10000000-0000-0000-0000-000000000018', 'Standing or side-lying, pull one heel toward the glute to stretch the front of the thigh.',
   'Na stojąco albo w leżeniu na boku przyciągnij piętę do pośladka.' || E'\n' || 'Czujesz rozciąganie przodu uda.'),
  ('10000000-0000-0000-0000-000000000019', 'Sit with the soles of the feet together and gently press the knees toward the floor.',
   'Usiądź i złącz podeszwy stóp.' || E'\n' || 'Delikatnie dociskaj kolana w stronę podłogi.'),
  ('10000000-0000-0000-0000-00000000001a', 'Sit with both legs extended forward and fold at the hips, reaching toward the toes.',
   'Usiądź z obiema nogami wyprostowanymi przed sobą.' || E'\n' || 'Pochyl się z bioder, sięgając do palców stóp.'),
  ('10000000-0000-0000-0000-00000000001b', 'Lying on the back, lift the legs overhead and lower the toes toward the floor behind the head.',
   'Połóż się na plecach i przenieś nogi za głowę.' || E'\n' || 'Opuść palce stóp w stronę podłogi za głową.')
) AS t (id, en, pl)
WHERE e."id" = t.id AND e."description" = t.en;

-- endregion

-- region Routines

UPDATE "Routine" SET "name" = 'Codzienny submaksymalny trening Emila na chwytotablicy'
WHERE "id" = '20000000-0000-0000-0000-000000000001'
  AND "name" = 'Emil''s Sub-max daily fingerboard routine';

UPDATE "Routine" SET "name" = 'Rozciąganie na pobudkę'
WHERE "id" = '20000000-0000-0000-0000-000000000002'
  AND "name" = 'Wake Up stretching';

UPDATE "Routine" SET "name" = 'Rozciąganie całego ciała'
WHERE "id" = '20000000-0000-0000-0000-000000000003'
  AND "name" = 'Full body stretching';

-- endregion
