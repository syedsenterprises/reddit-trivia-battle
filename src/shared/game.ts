// Pure game logic — shared by client, server and tests. No Devvit imports.

export type Question = {
  id: string;
  category: string;
  prompt: string;
  options: [string, string, string, string];
  answer: number; // index into options — server only, stripped before send
  fact: string;
};

export type PublicQuestion = Omit<Question, 'answer' | 'fact'>;

export const QUESTIONS_PER_DAY = 5;
export const TIME_LIMIT_SECONDS = 90;
export const POINTS_PER_CORRECT = 100;
export const MAX_SPEED_BONUS = 50;
export const PREDICTION_BONUS = 50;

const q = (
  id: string,
  category: string,
  prompt: string,
  options: [string, string, string, string],
  answer: number,
  fact: string
): Question => ({ id, category, prompt, options, answer, fact });

export const QUESTION_BANK: Question[] = [
  q('sci1','Science','Which planet has the largest ring system?',['Saturn','Jupiter','Uranus','Neptune'],0,'Saturn\'s rings span ~280,000 km yet are only about 10 metres thick in places.'),
  q('sci2','Science','What is H2O more commonly known as?',['Salt','Water','Hydrogen peroxide','Oxygen'],1,'Two hydrogen atoms, one oxygen atom.'),
  q('sci3','Science','Which gas do plants absorb for photosynthesis?',['Oxygen','Nitrogen','Carbon dioxide','Helium'],2,'Plants take in CO2 and release oxygen.'),
  q('sci4','Science','How many bones are in the adult human body?',['186','206','226','256'],1,'Babies start with ~300; many fuse as we grow.'),
  q('sci5','Science','What force keeps planets in orbit around the Sun?',['Magnetism','Friction','Gravity','Inertia'],2,'Gravity bends straight-line motion into orbits.'),
  q('sci6','Science','Which organ pumps blood around the body?',['Liver','Brain','Lung','Heart'],3,'The heart beats about 100,000 times a day.'),
  q('geo1','Geography','What is the capital of Australia?',['Sydney','Canberra','Melbourne','Perth'],1,'Canberra was purpose-built as the capital.'),
  q('geo2','Geography','Which is the longest river in the world?',['Amazon','Yangtze','Nile','Mississippi'],2,'The Nile runs about 6,650 km.'),
  q('geo3','Geography','Mount Everest sits on the border of Nepal and which other region?',['India','Bhutan','Tibet (China)','Pakistan'],2,'Everest straddles Nepal and Tibet.'),
  q('geo4','Geography','Which country has the largest population?',['China','India','USA','Indonesia'],1,'India passed China in 2023.'),
  q('geo5','Geography','The Sahara is the largest hot desert. On which continent?',['Asia','Australia','Africa','South America'],2,'The Sahara covers most of North Africa.'),
  q('geo6','Geography','Which ocean is the smallest?',['Indian','Atlantic','Pacific','Arctic'],3,'The Arctic Ocean is the smallest and shallowest.'),
  q('his1','History','In which year did humans first land on the Moon?',['1959','1969','1979','1989'],1,'Apollo 11 landed on 20 July 1969.'),
  q('his2','History','The Great Wall was built primarily to defend against invasions from which direction?',['South','East','North','West'],2,'It guarded China\'s northern frontier.'),
  q('his3','History','Which ancient civilisation built the pyramids of Giza?',['Romans','Egyptians','Aztecs','Greeks'],1,'Built over 4,500 years ago.'),
  q('his4','History','World War II ended in which year?',['1943','1944','1945','1947'],2,'WWII ended in 1945.'),
  q('his5','History','Who was the first President of the United States?',['Lincoln','Jefferson','Washington','Adams'],2,'George Washington served 1789–1797.'),
  q('his6','History','The printing press with movable type was developed by whom?',['Da Vinci','Gutenberg','Newton','Galileo'],1,'Gutenberg\'s press (~1440) transformed publishing.'),
  q('tec1','Tech','What does "CPU" stand for?',['Central Processing Unit','Computer Personal Unit','Central Program Utility','Core Processing Utility'],0,'The CPU is the computer\'s main processor.'),
  q('tec2','Tech','How many bits are in a byte?',['4','8','16','32'],1,'One byte = 8 bits.'),
  q('tec3','Tech','Which company created the Android operating system originally?',['Google','Samsung','Android Inc.','Nokia'],2,'Google acquired Android Inc. in 2005.'),
  q('tec4','Tech','What does "HTTP" stand for?',['HyperText Transfer Protocol','HighText Transfer Process','HyperText Transmission Program','Host Transfer Text Protocol'],0,'HTTP is the web\'s request/response protocol.'),
  q('tec5','Tech','In computing, what does "RAM" stand for?',['Rapid Access Machine','Random Access Memory','Read And Modify','Remote Access Module'],1,'RAM is volatile working memory.'),
  q('tec6','Tech','Which year was the first iPhone released?',['2005','2006','2007','2008'],2,'The first iPhone launched in June 2007.'),
  q('spo1','Sport','How many players does a football (soccer) team field at once?',['9','10','11','12'],2,'Eleven per side, including the goalkeeper.'),
  q('spo2','Sport','In which sport would you perform a slam dunk?',['Tennis','Basketball','Golf','Cricket'],1,'A slam dunk is a basketball shot.'),
  q('spo3','Sport','How often are the Summer Olympic Games held?',['Every 2 years','Every 3 years','Every 4 years','Every 5 years'],2,'The Summer Olympics run on a 4-year cycle.'),
  q('spo4','Sport','A marathon is approximately how many kilometres?',['26','32','42','52'],2,'A marathon is 42.195 km.'),
  q('spo5','Sport','In cricket, how many balls are in an over?',['4','5','6','8'],2,'Six legal deliveries per over.'),
  q('spo6','Sport','Which country invented table tennis?',['China','Japan','England','USA'],2,'Table tennis began in Victorian England.'),
  q('mov1','Film','Who directed "Jaws", "E.T." and "Jurassic Park"?',['James Cameron','Steven Spielberg','Ridley Scott','Peter Jackson'],1,'Spielberg directed all three.'),
  q('mov2','Film','Which film features the line "May the Force be with you"?',['Star Trek','Star Wars','Dune','Avatar'],1,'The iconic Star Wars blessing.'),
  q('mov3','Film','How many films are in the "Lord of the Rings" trilogy?',['2','3','4','5'],1,'Three films, released 2001–2003.'),
  q('mov4','Film','Which animated film features a snowman named Olaf?',['Tangled','Moana','Frozen','Brave'],2,'Olaf debuts in Frozen (2013).'),
  q('mov5','Film','The Academy Awards are better known as what?',['The Emmys','The Oscars','The Tonys','The Grammys'],1,'Oscars = film, Emmys = TV, Grammys = music.'),
  q('mov6','Film','Which actor played Jack in "Titanic"?',['Brad Pitt','Leonardo DiCaprio','Tom Cruise','Matt Damon'],1,'DiCaprio starred opposite Kate Winslet.'),
  q('ani1','Animals','What is the fastest land animal?',['Lion','Horse','Cheetah','Gazelle'],2,'Cheetahs can hit ~100 km/h in short bursts.'),
  q('ani2','Animals','How many legs does a spider have?',['6','8','10','12'],1,'Spiders are arachnids: eight legs.'),
  q('ani3','Animals','Which bird is a symbol of wisdom and cannot move its eyeballs?',['Eagle','Owl','Parrot','Penguin'],1,'Owls rotate their heads up to 270°.'),
  q('ani4','Animals','What do pandas mainly eat?',['Fish','Bamboo','Grass','Insects'],1,'Bamboo is ~99% of a panda\'s diet.'),
  q('ani5','Animals','Which is the largest mammal in the world?',['Elephant','Blue whale','Giraffe','Hippo'],1,'The blue whale is the largest animal known.'),
  q('ani6','Animals','A group of wolves is called a what?',['Herd','Pack','Flock','Swarm'],1,'Wolves live and hunt in packs.'),
  q('foo1','Food','Sushi originates from which country?',['China','Korea','Japan','Thailand'],2,'Sushi developed in Japan.'),
  q('foo2','Food','Which spice is known as "red gold"?',['Paprika','Saffron','Turmeric','Cinnamon'],1,'Saffron is the world\'s priciest spice by weight.'),
  q('foo3','Food','What is the main ingredient in guacamole?',['Tomato','Avocado','Onion','Pepper'],1,'Guacamole is avocado-based.'),
  q('foo4','Food','Which fruit keeps the doctor away, in the saying?',['Pear','Banana','Apple','Orange'],2,'"An apple a day…"'),
  q('foo5','Food','Tofu is made from which bean?',['Black bean','Soybean','Chickpea','Kidney bean'],1,'Tofu is curdled soy milk.'),
  q('foo6','Food','Which country drinks the most coffee per capita?',['Italy','USA','Finland','Brazil'],2,'Finland leads per-capita coffee consumption.'),
  q('lit1','Books','Who wrote "Romeo and Juliet"?',['Dickens','Shakespeare','Austen','Chaucer'],1,'Shakespeare wrote it in the 1590s.'),
  q('lit2','Books','"Harry Potter" was written by whom?',['J.R.R. Tolkien','C.S. Lewis','J.K. Rowling','Roald Dahl'],2,'Rowling published the first book in 1997.'),
  q('lit3','Books','Which novel opens with "Call me Ishmael"?',['Moby-Dick','Dracula','Frankenstein','Jane Eyre'],0,'Melville\'s Moby-Dick (1851).'),
  q('lit4','Books','Sherlock Holmes was created by which author?',['Agatha Christie','Arthur Conan Doyle','Edgar Allan Poe','Charles Dickens'],1,'Doyle introduced Holmes in 1887.'),
  q('lit5','Books','How many Harry Potter books are in the main series?',['5','6','7','8'],2,'Seven novels, 1997–2007.'),
  q('lit6','Books','"Pride and Prejudice" was written by whom?',['Charlotte Brontë','Jane Austen','Virginia Woolf','Mary Shelley'],1,'Austen published it in 1813.'),
];

export const PREDICTION_OPTIONS = [
  'Under 25% of players',
  '25–49% of players',
  '50–74% of players',
  '75% or more of players',
] as const;

export const PREDICTION_PROMPT =
  'Prediction: what share of today\'s players will answer at least 4 of 5 correctly?';

export function dayKey(date: Date): string {
  return date.toISOString().slice(0, 10); // UTC day — same puzzle worldwide
}

export function previousDayKey(date: Date): string {
  return dayKey(new Date(date.getTime() - 86_400_000));
}

function hashSeed(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function seededRng(seed: string): () => number {
  let a = hashSeed(seed);
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Deterministic daily set: one question per category where possible. */
export function questionsForDay(day: string, bank: Question[] = QUESTION_BANK): Question[] {
  const rng = seededRng(`trivia:${day}`);
  const byCategory = new Map<string, Question[]>();
  for (const item of bank) {
    const list = byCategory.get(item.category) ?? [];
    list.push(item);
    byCategory.set(item.category, list);
  }
  const categories = [...byCategory.keys()];
  // Fisher–Yates with seeded rng
  for (let i = categories.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [categories[i], categories[j]] = [categories[j]!, categories[i]!];
  }
  const picked: Question[] = [];
  for (const cat of categories) {
    if (picked.length >= QUESTIONS_PER_DAY) break;
    const list = byCategory.get(cat)!;
    picked.push(list[Math.floor(rng() * list.length)]!);
  }
  // Shuffle answer positions so correct index isn't patterned; keep mapping.
  return picked.map((item) => {
    const order = [0, 1, 2, 3];
    for (let i = order.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [order[i], order[j]] = [order[j]!, order[i]!];
    }
    return {
      ...item,
      options: order.map((i) => item.options[i]!) as Question['options'],
      answer: order.indexOf(item.answer),
    };
  });
}

export function toPublic(questions: Question[]): PublicQuestion[] {
  return questions.map(({ answer: _a, fact: _f, ...rest }) => rest);
}

export type ScoreBreakdown = {
  correct: number;
  basePoints: number;
  speedBonus: number;
  total: number;
  perQuestion: boolean[];
};

export function scoreAnswers(
  questions: Question[],
  answers: number[],
  secondsUsed: number
): ScoreBreakdown {
  const perQuestion = questions.map((item, i) => answers[i] === item.answer);
  const correct = perQuestion.filter(Boolean).length;
  const basePoints = correct * POINTS_PER_CORRECT;
  const clamped = Math.min(Math.max(secondsUsed, 0), TIME_LIMIT_SECONDS);
  const speedBonus =
    correct === 0
      ? 0
      : Math.round(MAX_SPEED_BONUS * (1 - clamped / TIME_LIMIT_SECONDS) * (correct / questions.length));
  return { correct, basePoints, speedBonus, total: basePoints + speedBonus, perQuestion };
}

export function isValidSubmission(answers: unknown, prediction: unknown): boolean {
  return (
    Array.isArray(answers) &&
    answers.length === QUESTIONS_PER_DAY &&
    answers.every((a) => Number.isInteger(a) && a >= 0 && a <= 3) &&
    Number.isInteger(prediction) &&
    (prediction as number) >= 0 &&
    (prediction as number) < PREDICTION_OPTIONS.length
  );
}

/** Which prediction bucket a correct-share (0..1) falls into. */
export function predictionBucket(shareAtLeastFour: number): number {
  if (shareAtLeastFour < 0.25) return 0;
  if (shareAtLeastFour < 0.5) return 1;
  if (shareAtLeastFour < 0.75) return 2;
  return 3;
}

export function streakBonus(streak: number): number {
  return Math.min(Math.max(streak - 1, 0) * 5, 25);
}

export function nextStreak(lastPlayedDay: string | null, streak: number, today: string): number {
  if (lastPlayedDay === today) return streak;
  const yesterday = previousDayKey(new Date(`${today}T12:00:00Z`));
  return lastPlayedDay === yesterday ? streak + 1 : 1;
}

export function titleForScore(total: number): string {
  if (total >= 500) return 'Trivia Titan';
  if (total >= 400) return 'Quiz Shark';
  if (total >= 300) return 'Sharp Mind';
  if (total >= 200) return 'Warming Up';
  if (total >= 100) return 'Curious Cat';
  return 'Brave Beginner';
}

export function shareText(day: string, correct: number, total: number, streak: number): string {
  const blocks = '🟩'.repeat(correct) + '⬜'.repeat(QUESTIONS_PER_DAY - correct);
  return `Daily Trivia Battle ${day}\n${blocks} ${correct}/${QUESTIONS_PER_DAY} · ${total} pts · 🔥 ${streak}-day streak\nCan you beat me?`;
}

export type PodiumEntry = { username: string; score: number };

export const PODIUM_MEDALS = ['🥇', '🥈', '🥉'] as const;
export const PODIUM_PLACES = ['1st', '2nd', '3rd'] as const;

/** '1st' | '2nd' | '3rd' for podium ranks, null otherwise. */
export function podiumPlace(rank: number | null | undefined): string | null {
  if (!rank || rank < 1 || rank > 3) return null;
  return PODIUM_PLACES[rank - 1]!;
}

/** Copyable comment: paste this under today's battle post to challenge others. */
export function commentResultText(
  day: string,
  correct: number,
  total: number,
  streak: number,
  rank?: number | null
): string {
  const place = podiumPlace(rank);
  const rankLine = place
    ? `\n${PODIUM_MEDALS[rank! - 1]} ${place} place today — can anyone knock me off the podium?`
    : rank
      ? `\nRank #${rank} today — can you beat me?`
      : '\nCan you beat me?';
  return `${shareText(day, correct, total, streak).replace('\nCan you beat me?', '')}${rankLine}\nPaste your result in the comments 👇`;
}

/** Copyable new-post text celebrating today's 1st / 2nd / 3rd. Open slots invite challengers. */
export function podiumPostText(day: string, entries: PodiumEntry[]): string {
  const lines = PODIUM_PLACES.map((place, i) => {
    const entry = entries[i];
    return entry
      ? `${PODIUM_MEDALS[i]} ${place} — u/${entry.username} · ${entry.score} pts`
      : `${PODIUM_MEDALS[i]} ${place} — still open, play today to claim it!`;
  });
  return [
    `🏆 Daily Trivia Battle podium — ${day}`,
    '',
    ...lines,
    '',
    'Think you can take a podium spot? Play today\'s battle and paste your result in the comments 👇',
  ].join('\n');
}
