// Story data: items, documents, dialogue, objectives. Original writing.

export interface ItemDef { id: string; name: string; desc: string; glyph: string; kind: 'key' | 'tool' | 'consumable' | 'story' }

export const ITEMS: Record<string, ItemDef> = {
  battery: { id: 'battery', name: 'Battery', desc: 'A heavy D-cell. Enough to keep the flashlight alive a little longer.', glyph: '▮', kind: 'consumable' },
  bandage: { id: 'bandage', name: 'Bandage', desc: 'Clean gauze. Restores some health when used.', glyph: '✚', kind: 'consumable' },
  gateKey: { id: 'gateKey', name: 'Estate Gate Key', desc: 'Black iron, tagged “H. ESTATE – MAIN GATE”. The tag is warm to the touch.', glyph: '🗝', kind: 'key' },
  studyKey: { id: 'studyKey', name: 'Brass Key', desc: 'A small brass key with a child’s sticker of a moon on the bow. Opens the nursery.', glyph: '🗝', kind: 'key' },
  cellarKey: { id: 'cellarKey', name: 'Cellar Key', desc: 'Long, cold, and rusted at the teeth. Whatever it opens was meant to stay shut.', glyph: '🗝', kind: 'key' },
  fuelCan: { id: 'fuelCan', name: 'Fuel Can', desc: 'A dented red jerrycan, mostly full. It sloshes when you move.', glyph: '⛽', kind: 'key' },
  jeepBattery: { id: 'jeepBattery', name: 'Jeep Battery', desc: 'A heavy twelve-volt battery. Someone wrapped the terminals in cloth to keep them dry.', glyph: '▰', kind: 'key' },
  jeepKey: { id: 'jeepKey', name: 'Jeep Key', desc: 'An army-green key tag stamped “J-4”. It was hanging on a nail as if someone expected you.', glyph: '🗝', kind: 'key' },
  cellKey: { id: 'cellKey', name: 'Cell Key', desc: 'A flat steel key tagged “C-7 — SUBJECT V.”. Someone kept it where they could see it, and never used it.', glyph: '🗝', kind: 'key' },
  sealCore: { id: 'sealCore', name: 'Seal Core', desc: 'A humming blue cylinder in a steel cradle. The procedure calls it the Quiet.', glyph: '◉', kind: 'key' },
  maraRing: { id: 'maraRing', name: 'Silver Ring', desc: 'Mara’s. Engraved inside: “E → M”. It is cold, as if it had only just been taken off.', glyph: '◯', kind: 'story' },
  upperKey: { id: 'upperKey', name: 'Back-Stair Key', desc: 'A plain iron key on a loop of string, tagged “SERVANTS”. The back stairs behind the kitchen.', glyph: '🗝', kind: 'key' },
  masterKey: { id: 'masterKey', name: 'Silver Key', desc: 'Small and tarnished, with a tiny engraved I on the bow. For a lady’s room.', glyph: '🗝', kind: 'key' },
  fuse: { id: 'fuse', name: 'Ceramic Fuse', desc: '60 amp. Labelled “SUB-LEVEL – DO NOT REMOVE” in Dr. Hale’s handwriting.', glyph: '⚡', kind: 'tool' },
  photoA: { id: 'photoA', name: 'Torn Photograph (left)', desc: 'The left half of a family photograph. A tall man, a woman, and the edge of a small hand.', glyph: '▤', kind: 'story' },
  photoB: { id: 'photoB', name: 'Torn Photograph (right)', desc: 'The right half of a family photograph. A girl in a pale nightdress. Someone has scratched out her eyes.', glyph: '▤', kind: 'story' },
  photoFull: { id: 'photoFull', name: 'Family Photograph', desc: 'Dr. Augustin Hale, his wife Ines, and Lily. At Lily’s side, a toddler held by the hand: you. On the back: “She stopped when the clock did. — A.H.”', glyph: '▣', kind: 'story' },
};

export const RECIPES: { a: string; b: string; out: string; msg: string }[] = [
  { a: 'photoA', b: 'photoB', out: 'photoFull', msg: 'The halves fit together. You are in the photograph.' },
];

export interface DocDef { id: string; title: string; body: string }

export const DOCS: Record<string, DocDef> = {
  poster: {
    id: 'poster', title: 'MISSING — Mara Vance',
    body: `MISSING\n\nMARA VANCE, 24\nLast seen: Merrow’s End bus shelter, 14 October 2019.\nHeight 5'6". Dark hair. Silver ring on left hand.\n\nIf you have seen her, call Elias.\n\n— The number is yours. The poster is yours. You printed it six years ago, in a city three hundred kilometres from here.\n\nThe paper is damp, but the staples are new.`,
  },
  lodge: {
    id: 'lodge', title: 'Gatekeeper’s Note',
    body: `Walt —\n\nIf you are reading this I never made it back for the night shift.\n\nThe Hales have asked us not to go near the estate after dark. Not because of the family. Because of what the doctor keeps “listening to” under the house. Since the generator tests the dogs won’t cross the road.\n\nI left the gate key on the hook. Lock up behind you. Whatever you hear on the other side, DON'T ANSWER IT.\n\n— T.`,
  },
  car: {
    id: 'car', title: 'Voicemail — 1 new message',
    body: `From: unknown (number disconnected 1994)\nReceived: 02:11\n\n“Please… don’t come looking for me.\nIt’s awake.”\n\n— It is Mara’s voice. You played it eleven times on the drive. On the twelfth you noticed the sound behind her: a clock, ticking, and under it, something breathing in time.`,
  },
  hall: {
    id: 'hall', title: 'Welcome Card — Hale Estate',
    body: `THE HALE ESTATE\nEst. 1921\n\n“Silence is not the absence of sound. It is the sound of something listening.”\n\nGuests are asked to keep their voices low after dark. Staff: the Caretaker’s rounds begin at dusk. Do not be in the corridors.`,
  },
  study1: {
    id: 'study1', title: 'Dr. Hale — Journal, p. 41',
    body: `March 9th, 1993.\n\nThe resonance chamber below the house responds. It does not repeat sound; it ANSWERS it. When Ines hummed the lullaby at the grate, the chamber hummed back a half-tone flat, and the dog in the yard went quiet for two days.\n\nI have taken the first signals to the Board. They call it a “facility”. I call it a door.\n\nLily has been drawing the same picture for a week: a tall man with no mouth. She says he is lonely. She says he is the Silence.`,
  },
  study2: {
    id: 'study2', title: 'Letter — R. Vance to A. Hale',
    body: `Doctor,\n\nI have worked for your family for six years and I will not carry another child down those stairs. The boy cried in the chamber and the chamber CRIED BACK. You said the tests were harmless. Then why do the lights in the nursery turn on by themselves?\n\nI am taking my son and leaving Merrow’s End tonight. If you try to stop me, I will tell them what the Board paid for.\n\n— Ruth Vance, nurse\n\n(The envelope is addressed to the doctor. It was never sent. Your mother’s name was Ruth.)`,
  },
  kitchen: {
    id: 'kitchen', title: 'Tobias Wren — Kitchen Slate',
    body: `Rounds: hall, dining, the long corridor, back stairs.\nCheck every door twice. He hears the second latch.\n\nIf the lamp goes out, keep still. I do not see well any more but I can HEAR the house. I hear you breathing. Please do not breathe.\n\nBread, salt, lamp oil, candles.\nDon't go into the cellar. It's not a cellar. It is an ear.`,
  },
  nursery: {
    id: 'nursery', title: 'Lily’s Drawing',
    body: `Crayon on butcher paper.\n\nA house. A girl in a nightdress. A tall man made of black lines with no mouth.\n\nUnder it, in careful child’s capitals:\n\nHE LIVES UNDER THE HOUSE.\nHE ONLY TALKS WHEN YOU DO.\nTHE CLOCK IS HOW HE COUNTS.\n\nAnother figure stands beside the girl: a small boy with a yellow circle for a face. His name is written on the paper, three times.\n\nELI. ELI. ELI.`,
  },
  clock: {
    id: 'clock', title: 'Hall Clock',
    body: `The clock in the dining room has stopped. 3:47.\n\nThe pendulum hangs perfectly still. When you lean close, you are sure you can hear it ticking from somewhere inside the wall.`,
  },
  safe: {
    id: 'safe', title: 'Dr. Hale — Last Entry',
    body: `I have decided to keep the cellar key where only family would think to look.\n\nLily did not run away. She went down to the grate to sing back to him and the lights in the nursery have not turned off since. The Board will send their men in the morning to “contain” the house. They will take the boy.\n\nMy wife has made a choice I cannot forgive and cannot stop. If anyone finds this — the second chamber is behind the steel door. The breaker for the lower level is missing its fuse. I hid it upstairs, in Ines’s room, where no one would think to look. The key to the back stairs is in the kitchen cupboard. Do not restore the power.\n\nDo not restore the power.`,
  },
  bus_timetable: {
    id: 'bus_timetable', title: 'Merrow’s End — Bus Timetable',
    body: `ROUTE 9 — MERROW’S END / THE CITY\n\nLast departure: 19:40.\n\nSomeone has written on the glass in marker, over and over, in handwriting you know better than your own:\n\n“14 OCT. I MISSED IT. I WALKED UP THE ROAD INSTEAD.”\n\nThe date is the night she vanished. The writing is dry. The marker is still warm.`,
  },
  store_ledger: {
    id: 'store_ledger', title: 'Corner Store — Ledger',
    body: `Last entries, in pencil:\n\nMon. — Sold: 3 candles, 1 tin lamp oil, bread (Mr. Wren).\nTue. — Nobody came. The dogs won’t cross the road since the generator tests.\nWed. — Mr. Wren: “If you hear the hum, shut up and sit down.” I thought he was joking.\nThu. — I locked the till and went to my sister’s. I am writing this on the bus. I will not come back to Merrow’s End.\n\n(The ledger ends. The pencil is still on the page.)`,
  },
  wren_diary: {
    id: 'wren_diary', title: 'Tobias Wren — Diary',
    body: `The Board’s doctor says my eyes are “the price of working near the Ear”. I can’t see past my own lamp any more. I can hear a pin drop in the east wing.\n\nWhat I have learned:\n— He does not run unless he KNOWS. He sees badly and listens well. Walk slowly. Crouch if you must pass him.\n— Doors stop him for a heartbeat. Close them behind you.\n— If he loses you, he searches. He will check the wardrobe he saw you leave but never the one you reached after.\n— Never hide where he watched you go.\n\nI am so tired of being the monster that keeps the monster in.`,
  },
  camp_notes: {
    id: 'camp_notes', title: 'Mara — Field Notes',
    body: `DAY 41\n\nThe house keeps a safe behind the painting in the living room. Hale set the code to the minute the dining-room clock stopped. If you cannot find the clock, Lily’s headstone says the same thing, in the graveyard past the church.\n\nThe Caretaker is not the thing to be afraid of. He is afraid too. But he will hurt you if you run past him.\n\nThe girl in the nightdress will lead you to doors. Follow her and she shows you doors. Follow her too long and she shows you the other kind.\n\nIf you are reading this, Eli, I am sorry. I couldn’t wait for you to be ready.`,
  },
  camp_map: {
    id: 'camp_map', title: 'Mara’s Map of Merrow’s End',
    body: `A hand-drawn map. Red thread links the pins:\n\nBUS SHELTER → THE ROAD → THE GATE\nTHE GATE → THE HOUSE → “UNDER”\nTHE CHURCH → THE GRAVES → “LILY”\nTHE RIVER → “NOWHERE ELSE TO GO”\n\nIn the margin, underlined three times:\n\n“THERE IS NO WAY OUT BUT DOWN.”`,
  },
  church_notice: {
    id: 'church_notice', title: 'Parish Book — St. Alder’s',
    body: `March 1993.\n\nServices suspended. The organ has begun to play on its own at night. Not hymns. Something slow. Something that waits for the congregation to sing the second line.\n\nMrs. Hale brought her daughter’s coffin on the 14th. Dr. Hale did not attend. The Board’s men stood at the back in grey coats and wrote down who cried.\n\nThe coffin was lighter than it should have been.\n\nI have locked the church. I will not ring the bell again.`,
  },
  grave_lily: {
    id: 'grave_lily', title: 'Headstone — Lily Hale',
    body: `LILY AUGUSTA HALE\n1986 – 1993\n\n“She stopped when the clock did.”\n\nUnder the dates, in a different, newer chisel, as no one ever carves a gravestone:\n\n03:47\n\nThe earth in front of the stone is soft, and has been disturbed by something small.`,
  },
  grave_hale: {
    id: 'grave_hale', title: 'Headstone — The Hales',
    body: `DR. AUGUSTIN HALE        INES HALE\n1951 – 1993               1955 – 1993\n\nThere is no date of burial. The stones were set before either of them died.`,
  },
  mausoleum: {
    id: 'mausoleum', title: 'Mausoleum — Iron Door',
    body: `SEALED BY ORDER OF THE BOARD, 1993.\n\nThe lock is new. The hinges are oiled.\n\nFrom inside, very faintly, something taps the door twice. Then waits. Then taps once more, the way you answer a knock.\n\n(This door will not open yet.)`,
  },
  f_welcome: {
    id: 'f_welcome', title: 'Sign — Sub-Level 2',
    body: `LISTENING FACILITY — SUB-LEVEL 2\n\nAUTHORISED PERSONNEL ONLY.\n\nSPEAK ONLY WHEN ADDRESSED.\nTHE FACILITY DOES NOT ECHO.\nWHATEVER YOU SAY HERE IS KEPT.\n\nSomeone has scratched a line under the last sentence, very deep, again and again.`,
  },
  f_decon: {
    id: 'f_decon', title: 'Decontamination Notice',
    body: `ALL STAFF: remove shoes, jewellery and watches. Metal rings against the pipes.\n\nReset relay 1 after every shift change. The relay hums at 54 Hz. DO NOT stand beside it.\n\n(Below, in pencil: "It hums because it is calling them.")`,
  },
  f_subject: {
    id: 'f_subject', title: 'Subject File — E.V.',
    body: `SUBJECT E.V.   AGE 3\nRESPONSE INDEX: 0.98\n\nThe chamber was silent for eleven minutes after the subject cried. The silence is not an absence. Staff report nausea, tinnitus, and in four cases permanent loss of speech.\n\nRECOMMENDATION: retain subject indefinitely.\n\nADDENDUM, 14 March: subject removed from the facility by nurse R. Vance. Unsanctioned. RETRIEVAL AUTHORISED. Use the groundskeeper; he knows the house.`,
  },
  f_hollow: {
    id: 'f_hollow', title: 'Memo — Staff Condition “Hollow”',
    body: `Personnel who have "answered" the chamber more than twice develop the following: loss of speech, loss of sight, hearing extended well beyond normal range.\n\nThey do not respond to light. They respond to sound. A heartbeat, a footstep, a held breath released too quickly.\n\nGuidance: STAY STILL when one stops. Walk slowly or crouch to pass. Sudden noise draws them. Do not attempt to speak to them. They remember speech, and the memory hurts them.`,
  },
  f_mara: {
    id: 'f_mara', title: 'Mara — Control Room Note',
    body: `Day 90.\n\nI worked out the broadcast panel. A tone in one room pulls them there. Use it to get past, not to get ahead: they learn.\n\nThe relays are loud. Do them one at a time and then be still.\n\nThe lift at the end of the Gallery goes to Level 3. That is where he is. That is where I am.\n\nI left the emergency lamps on for you.\n\n— M.`,
  },
  f3_mara: {
    id: 'f3_mara', title: 'Mara — Trail Note',
    body: `Eli.\n\nIf you are reading this you got out of the chamber, and I am not with you. I am sorry. There was only room for one on the ladder.\n\nFollow the red cloth. The forest here is not empty — it watches. Face anything that stands between the trees. It cannot move while you look at it, and it hates the light.\n\nThere is an old jeep at the end of the trail. It needs fuel, a battery and a key. They are in the ranger hut, the hunter's camp and the logger's lean-to. I hid them myself.\n\nDo not run towards a voice. Not even mine.\n\n— M.`,
  },
  r_log: {
    id: 'r_log', title: 'Ranger Log — Merrow Forest',
    body: `Day 3. The deer have gone. Then the birds.\n\nDay 6. Found marks cut into the trunks at head height. Two small holes, side by side. I stopped counting at two hundred.\n\nDay 9. They do not move when I look at them. I have stopped sleeping facing away from the door.\n\nDay 11. A lamp keeps them back. A flashlight keeps them back harder. Keep the beam on them and they leave.\n\nI am taking the fuel to the road. If I do not come back, the jeep is at the end of the trail. Do not wait for dawn. There is no dawn here.`,
  },
  c_diary: {
    id: 'c_diary', title: 'Hunter’s Diary',
    body: `We came for elk.\n\nThe fire keeps burning without wood. Tom says it is the Board's gas line under the clearing. Tom has not blinked in an hour.\n\nSomething keeps standing at the edge of the light. Whenever I turn to look, it is a tree. Whenever I turn away, it is closer.\n\nI left the battery in the crate by the tent. It still works. The jeep is east along the trail. I cannot make myself go.`,
  },
  l_notes: {
    id: 'l_notes', title: 'Logger’s Notes',
    body: `The company says the Hale Estate owns every tree for ten miles. They do not say what the trees are for.\n\nWe cut a clearing. By morning it had grown back, and the new trunks had holes in them. Two to a trunk. Wet.\n\nI hung the jeep key on the nail by the door, where the next man can find it. If you are the next man: get in the jeep. Do not look back.\nNot even once.`,
  },
  j_plate: {
    id: 'j_plate', title: 'Stencil on the Jeep Door',
    body: `J-4 — ESTATE MOTOR POOL\n\nTO MERROW'S END: 11 KM.\nTO THE HALE HOUSE: 11 KM.\n\nScratched underneath, in a hand you know:\n\n“It is the same road both ways.”`,
  },
  c5_hale: {
    id: 'c5_hale', title: 'Dr. Hale — Confession',
    body: `I built the Chamber to listen for something under the hill. It listened back.\n\nIt learns by repeating. It learned my daughter's laugh first, then my wife's voice, then the boy's. It cannot be killed, because it is only an echo of what it hears. It can only be starved of sound, or sealed with the Quiet while someone stays to hold the door.\n\nI chose the boy. I told myself it was for the many. It was for the Board.\n\nIf the boy returns: do not answer it. Whatever it says, whatever voice it uses, do not answer.\n\n— E. Hale`,
  },
  c5_board: {
    id: 'c5_board', title: 'Letter from the Board',
    body: `To Dr. Hale,\n\nThe Chairman is satisfied that the boy quiets the Chamber for eleven minutes at a time. Subject V. is to be retained as an instrument. The family will be relocated. Do not allow the sister further visits.\n\nThe girl Mara is to be held as insurance.\n\nThis letter will be burned.`,
  },
  c5_mara: {
    id: 'c5_mara', title: 'Scratches on the Cell Wall',
    body: `Day 1 — Eli will come.\nDay 40 — Eli will come.\nDay 400 — I stopped counting. He will come.\n\nIf it speaks in his voice, it is not him. If it speaks in my voice, it is not me. I will only ever say one word to you: your name.`,
  },
  c5_seal: {
    id: 'c5_seal', title: 'Procedure — The Quiet',
    body: `SEALING THE CHAMBER\n\n1. Fit the core in the console socket (south edge of the pit).\n2. The seal needs a human presence to hold it for as long as it must. Someone must stay and be silent.\n3. OR: the seal can be run from the hatch above. It will hold for a time. It will not hold for ever.\n\nNOTE: do not speak to the pit during sealing.`,
  },
  c5_plate: {
    id: 'c5_plate', title: 'Brass Plaque',
    body: `THE CHAMBER — LEVEL 3\n\n“THOSE WHO LISTEN SHALL BE ANSWERED.”\n\nBeneath it, scratched by a child's hand:\n\n“don't”`,
  },
  f_lift: {
    id: 'f_lift', title: 'Lift B — Plaque',
    body: `LIFT B — LEVEL 3: THE CHAMBER\n\nBOARD PERSONNEL ONLY.\n\nScratched beneath, fresh:\n\n“ELI — IF YOU HEAR YOUR OWN VOICE DOWN THERE, THAT IS NOT YOU.”`,
  },
  hale_notes: {
    id: 'hale_notes', title: 'Dr. Hale — Research Notes',
    body: `CHAMBER LOG, vol. 3\n\nSession 14. Subject: the boy (E.V., age 3). Stimulus: a child’s cry, recorded, played into the grate.\n\nThe chamber answered in the boy’s own voice. Then it went silent for eleven minutes. The instruments recorded no sound at all, and no sound is not zero — it is a pressure. It is something holding its breath.\n\nThe Board is pleased. I am not.\n\nMargin, in a different pen: “It only quiets for him. Keep the boy. — Chairman.”`,
  },
  lab: {
    id: 'lab', title: 'Lab Sheet — Resonance Facility',
    body: `FACILITY SURVEY — SUB-LEVEL 1 / 2\n\nLevel 1 (cellar): listening gallery. The grate is the ear.\nLevel 2 (behind the steel door): the chamber. Sealed since 1993 by order of the Board.\n\nPower: breaker panel on Level 1 only. Remove the fuse to isolate the gallery. DO NOT replace it while personnel are inside.\n\nA small note is pinned underneath: “Tobias — if the lights come on down there, he will wake. Keep everyone upstairs.”`,
  },
  lily2: {
    id: 'lily2', title: 'Lily’s Diary — last page',
    body: `Dear diary,\n\nEli cried again and the Silence cried back. It was so sad I sang to it. The lullaby. It sang the second half. Nobody ever taught it the second half.\n\nMummy hid the little silver key in my dolls’ house so Daddy would not find it. I am not allowed to say what it opens. I am going down tonight to tell him it is all right now.\n\nPlease do not be cross.\n\n— L.`,
  },
  ines: {
    id: 'ines', title: 'Ines Hale — Letter, unsent',
    body: `Augustin,\n\nI took the fuse so you could not wake it. You would have; you always do.\n\nRuth is taking the boy at dawn. I told her the back stairs, the kitchen key, the garden gate. If the Board knew, they would put him back in the chamber.\n\nI will not leave Lily. I think she has already gone to him. I will stay and keep the house quiet for as long as I can. If anyone finds this fuse, put it back only if you are sure you want to hear what answers.\n\n— I.`,
  },
  tape: {
    id: 'tape', title: 'Cassette — “ELI”',
    body: `[click]\n\n“Eli. If you’re hearing this, you didn’t listen to me. Of course you didn’t.\n\nI found the house three years ago. Mum’s letters, the photographs. You were here first, Eli. Before me. You were the child they kept in the chamber, and when the chamber answered you, you cried back and it went quiet. That’s what he wants. Someone who can make it quiet.\n\nI came to take his place so you wouldn’t have to.\n\nThe door below the steel door opens to the facility. Don’t trust the Caretaker. Don’t trust the girl. Don’t trust me, if I sound like I’m smiling.\n\nI love you. Don’t come down.”\n\n[click]`,
  },
};

export const OBJECTIVES = [
  'Follow the road into Merrow’s End.',
  'Find a way through the Hale estate gate. Search the village.',
  'Enter the Hale house.',
  'Search the house. Find a way into the cellar.',
  'Unlock the cellar door at the back of the house.',
  'Restore power to the lower level. A fuse is missing — Dr. Hale hid it upstairs.',
  'Open the steel door at the end of the cellar.',
  'Listen to the tape.',
];

export const OBJECTIVES2 = [
  'Find a way out of the lift lobby. Stay quiet.',
  'The lift is dead. Reset the three relays: decontamination, records and control.',
  'Power is back. Reach the lift at the far end of the Listening Gallery.',
];

export interface Line { who: string; text: string; dur?: number }

export const LINES = {
  intro: [
    { who: 'Elias', text: 'Six years. Six years and not one word.', dur: 3.6 },
    { who: 'Elias', text: 'And now she calls from a number that stopped existing in 1994.', dur: 4 },
  ] as Line[],
  phone: [
    { who: 'Mara', text: '…please… don’t come looking for me.', dur: 3.2 },
    { who: 'Mara', text: 'It’s awake.', dur: 2.4 },
  ] as Line[],
  noFlash: [{ who: 'Elias', text: 'It’s too dark to go on. The glovebox — maybe there’s a torch.', dur: 4 }] as Line[],
  gotFlash: [{ who: 'Elias', text: 'Still works. Good. I’ll need it.', dur: 2.6 }] as Line[],
  village: [
    { who: 'Elias', text: 'Merrow’s End. No lights. No cars. No dogs.', dur: 3.6 },
    { who: 'Elias', text: 'But somebody pasted my sister’s face on that pole.', dur: 3.6 },
  ] as Line[],
  gateLocked: [{ who: 'Elias', text: 'Chained. There was a lodge by the road. A gatekeeper keeps keys.', dur: 4 }] as Line[],
  gateKey: [{ who: 'Elias', text: '“Don’t answer it.” Answer what?', dur: 3 }] as Line[],
  gateOpen: [{ who: 'Elias', text: 'Whatever was following me — it stopped at the fence.', dur: 3.6 }] as Line[],
  houseEnter: [
    { who: 'Elias', text: 'The door shut behind me. I didn’t touch it.', dur: 3.4 },
    { who: 'Elias', text: 'Someone is walking in the house. Slowly. Like they’re counting steps.', dur: 4.4 },
  ] as Line[],
  phoneRing: [{ who: 'Elias', text: 'A phone, ringing in an empty house…', dur: 3 }] as Line[],
  phoneAnswer: [
    { who: 'Mara', text: 'Eli. It’s under the house. The cellar key is where only family would look.', dur: 5 },
    { who: 'Mara', text: 'He’s listening to you right now. Stop talking. Stop—', dur: 4 },
  ] as Line[],
  lockedGeneric: [{ who: 'Elias', text: 'Locked.', dur: 1.8 }] as Line[],
  needNurseryKey: [{ who: 'Elias', text: 'Locked. There’s a moon sticker on the keyhole plate. A child’s room.', dur: 4 }] as Line[],
  safeHint: [{ who: 'Elias', text: 'A wall safe behind the painting. Four digits. Think — what stopped in this house?', dur: 5 }] as Line[],
  safeOpen: [{ who: 'Elias', text: 'Got it. Quiet in here. Too quiet.', dur: 3 }] as Line[],
  cellarOpen: [{ who: 'Elias', text: 'The air from down there is… warm. And it hums.', dur: 3.6 }] as Line[],
  noFuse: [{ who: 'Elias', text: 'The breaker panel is missing a fuse. “I hid it upstairs.” The back stairs, in the kitchen?', dur: 4.4 }] as Line[],
  power: [{ who: 'Elias', text: 'The lights are on. Something heard that.', dur: 3.4 }] as Line[],
  photo: [{ who: 'Elias', text: 'That’s me. That’s ME. I was here.', dur: 3.4 }] as Line[],
  hide: [{ who: 'Elias', text: 'Don’t breathe. Don’t move.', dur: 2.2 }] as Line[],
  stalk: [{ who: 'Elias', text: 'It moves when I look away.', dur: 2.8 }] as Line[],
  child1: [{ who: 'Lily', text: '…shhh… he can hear you…', dur: 3 }] as Line[],
  lilyEnd: [
    { who: 'Lily', text: 'Eli. You grew up.', dur: 3 },
    { who: 'Lily', text: 'She’s down there. Take my hand and I’ll show you the way.', dur: 4.2 },
  ] as Line[],
  mirror: [{ who: 'Elias', text: 'Behind me— no. Nothing.', dur: 2.4 }] as Line[],
};

export const LINES2 = {
  start: [
    { who: 'Elias', text: 'The lift went down for a long time. Then the lights went out and the door shut behind me.', dur: 4.6 },
    { who: 'Elias', text: 'It is quiet here. Not empty. Quiet like a held breath.', dur: 3.8 },
  ] as Line[],
  hub: [{ who: 'Elias', text: 'Something is moving between the rooms. Slowly. It stops whenever I stop.', dur: 4.4 }] as Line[],
  decon: [{ who: 'Elias', text: 'A relay on the wall, red like an eye. It will hum when I touch it. Loud.', dur: 4.2 }] as Line[],
  records: [{ who: 'Elias', text: 'Files. Hundreds. My name is on one of them.', dur: 3.4 }] as Line[],
  control: [{ who: 'Elias', text: 'Mara’s handwriting. She was here. She was using this room.', dur: 3.6 }] as Line[],
  relay: (n: number) => [{ who: 'Elias', text: n < 3 ? `Relay ${n} of 3. The whole floor heard that.` : 'Three of three. Somewhere, a lift wakes up.', dur: 3.2 }] as Line[],
  gallery: [{ who: 'Elias', text: 'Rows of listening booths. Every chair faces the same drain in the floor.', dur: 4 }] as Line[],
  lift: [
    { who: 'Mara', text: 'Eli. If you are on the lift, you did the hard part. Level 3 is the chamber.', dur: 5 },
    { who: 'Mara', text: 'It knows your voice. Whatever it says — do not answer.', dur: 4 },
  ] as Line[],
};

export const OBJECTIVES3 = [
  'Follow the red markers north through the forest.',
  'Find what the jeep needs: fuel, a battery and a key. They are hidden at the ranger hut, the hunter’s camp and the logger’s lean-to.',
  'You have everything. Get back to the jeep at the end of the trail.',
];

export const LINES3 = {
  start: [
    { who: 'Elias', text: 'Cold air. Wet earth. A ladder behind me, and no memory of climbing it.', dur: 4.2 },
    { who: 'Elias', text: 'Red cloth, tied to a trunk. Mara. She always marked the way.', dur: 3.6 },
  ] as Line[],
  go: [{ who: 'Elias', text: 'Whatever is out here, it knows I am here. The trees are too still.', dur: 4 }] as Line[],
  hut: [{ who: 'Elias', text: 'A ranger’s hut. Someone lived here until it got too quiet.', dur: 3.4 }] as Line[],
  camp: [{ who: 'Elias', text: 'A campfire, still burning. Nobody is here.', dur: 3.2 }] as Line[],
  lean: [{ who: 'Elias', text: 'A lean-to with a table. A nail by the door, and a key on it.', dur: 3.6 }] as Line[],
  jeep: [{ who: 'Elias', text: 'A jeep. Old, green, waiting. Like everything else out here.', dur: 3.4 }] as Line[],
  firstWatcher: [{ who: 'Elias', text: 'Something is standing between the trees. It was not there a second ago. Keep looking at it.', dur: 4.4 }] as Line[],
  part: (n: number) => [{ who: 'Elias', text: n < 3 ? `That is ${n} of 3.` : 'That is all three. Back to the jeep.', dur: 2.8 }] as Line[],
  crank: [{ who: 'Elias', text: 'Come on. Come on.', dur: 2.4 }] as Line[],
  mara: [
    { who: 'Mara', text: 'Drive, Eli. Do not stop for anything that knows your name.', dur: 4.2 },
  ] as Line[],
};

export const OBJECTIVES4 = [
  'The house is lit again. Go inside.',
  'The house is replaying its last night. Find the four glowing memories: nursery, study, dining room and Ines’s room upstairs.',
  'You remember now. Go down to the cellar. Something is knocking at the sealed hatch.',
];

export const ECHO_LINES: Record<number, Line[]> = {
  1: [
    { who: 'Ines', text: '(humming the lullaby) Hush now, little Lily. Hush now, Eli.', dur: 4 },
    { who: 'Dr. Hale', text: 'One more session, Ines. It only quiets for the boy.', dur: 3.6 },
    { who: 'Ines', text: 'He is three years old, Edmund. He is not a lamp to be switched on.', dur: 4 },
  ],
  2: [
    { who: 'Dr. Hale', text: '(on the telephone) No, Chairman. The chamber will not be fed again.', dur: 3.8 },
    { who: 'Dr. Hale', text: 'Yes. The boy. Eli Vance. His sister signed the papers. She believes it is a clinic.', dur: 4.4 },
    { who: 'Dr. Hale', text: '… Three forty-seven. I will do it at three forty-seven.', dur: 3.4 },
  ],
  3: [
    { who: 'Ines', text: 'Say goodnight to Eli, Lily. We are leaving after supper.', dur: 3.6 },
    { who: 'Mara', text: '(a girl of nine) I carried him up the back stairs. He did not cry. He never cried.', dur: 4.4 },
    { who: 'Lily', text: 'Mama? Why is the clock stopping?', dur: 3 },
  ],
  4: [
    { who: 'Ines', text: 'Take them out through the servants’ stair. Do not look back. Do not answer the house.', dur: 4.6 },
    { who: 'Ines', text: 'He will come up for me. Let him. The children are out of the door.', dur: 4 },
    { who: 'Mara', text: 'I did not look back, Eli. I have been looking back ever since.', dur: 4.2 },
  ],
};

export const LINES4 = {
  start: [
    { who: 'Elias', text: 'Every window is lit. Eleven kilometres, and the road ended here.', dur: 4 },
    { who: 'Elias', text: 'I have been here before. I was three.', dur: 3.2 },
  ] as Line[],
  enter: [{ who: 'Elias', text: 'The house is not haunted by what happened. It is replaying it. And it wants an audience.', dur: 4.6 }] as Line[],
  all: [
    { who: 'Elias', text: 'The boy in the sessions was me. Mara carried me out, and Ines stayed.', dur: 4.4 },
    { who: 'Elias', text: 'The knocking is coming from the cellar. It is the hatch.', dur: 3.6 },
  ] as Line[],
  notYet: [{ who: 'Elias', text: 'It is not ready. The house still has memories to show me.', dur: 3.4 }] as Line[],
  hatch: [
    { who: 'Elias', text: 'Three knocks. Slow. I know that rhythm. I used to make it.', dur: 4 },
  ] as Line[],
};

export const OBJECTIVES5 = [
  'The hatch has led you to the Chamber. Find Mara. Stay quiet.',
  'Find what the Chamber needs: the cell key (to free Mara) and the seal core (to seal the Listener).',
  'Go to the pit at the end of the Chamber and decide.',
];

export const LINES5 = {
  start: [
    { who: 'Elias', text: 'The stair that was not in the plans. It goes down a long way.', dur: 3.6 },
    { who: 'Elias', text: 'No sound. Not even my own footsteps. This floor keeps everything.', dur: 3.8 },
  ] as Line[],
  hub: [{ who: 'Elias', text: 'Hale’s laboratory. Cells to the west, a control room to the east.', dur: 3.6 }] as Line[],
  cells: [{ who: 'Elias', text: 'Scratches in the wall. Counting days. Mara’s handwriting.', dur: 3.6 }] as Line[],
  con: [{ who: 'Elias', text: 'A blue cylinder in a cradle. The notes call it the Quiet.', dur: 3.4 }] as Line[],
  maraLocked: [{ who: 'Elias', text: 'Mara! It is locked. I will find the key.', dur: 3 }] as Line[],
  free: [
    { who: 'Mara', text: 'Eli.', dur: 1.6 },
    { who: 'Elias', text: 'I came.', dur: 1.6 },
    { who: 'Mara', text: 'I know. Now be quiet. It is listening. Meet me at the hatch when it is done.', dur: 4.2 },
  ] as Line[],
  part: [{ who: 'Elias', text: 'The Quiet. It is warm, like something sleeping.', dur: 3 }] as Line[],
  lily: {
    take: [{ who: 'Lily', text: '(a whisper, close) You held my hand once. I remember where it is warm. I will stay near.', dur: 4.6 }] as Line[],
    refuse: [{ who: 'Elias', text: 'I stepped back from a child in the dark. Down here, nothing forgets that.', dur: 4.2 }] as Line[],
  },
  pitLily: {
    take: [{ who: 'Listener', text: '(in Lily’s voice) He took my hand, you know. He could take mine again.', dur: 4 }] as Line[],
    refuse: [{ who: 'Listener', text: '(in Lily’s voice) You stepped back, Eli. It is all right. I learned to be alone.', dur: 4 }] as Line[],
  },
  pit: [
    { who: 'Listener', text: '(in Elias’s voice) Hello, Eli. I have been practising.', dur: 3.8 },
    { who: 'Mara', text: '(faint, from somewhere) Do not answer it.', dur: 3 },
  ] as Line[],
  socket: [{ who: 'Elias', text: 'The socket takes the core. The whole room exhales.', dur: 3.2 }] as Line[],
  voice: [
    { who: 'Listener', text: '(in Elias’s voice) Eli. Come closer.', dur: 2.8 },
  ] as Line[],
};

export const ENDINGS: Record<string, { title: string; text: string }> = {
  answer: { title: 'ENDING — THE ANSWER', text: 'You say your own name. The Chamber says it back, perfectly, kindly, forever. Above, in a lit house at the end of a road, a window learns to smile. Mara waits at the hatch. A voice she knows says “I came”.' },
  seal: { title: 'ENDING — THE QUIET', text: 'The core sings. You hold the door, and do not speak. Somewhere above, Mara climbs into the light with a ring in her hand and your name on her lips. She says it quietly, in case it is listening.' },
  together: { title: 'ENDING — THE SILENCE', text: 'You carry Mara up the stair she once carried you down. The hatch shuts. The Quiet holds, for now. The forest is only a forest. For the first time in thirty years, nothing is listening. Some secrets should never be uncovered. Some, once uncovered, can be put back to sleep.' },
};

export const CHAPTERS = [
  { id: 1, title: 'THE ARRIVAL', blurb: 'A call from a number that stopped existing in 1994.', ready: true },
  { id: 2, title: 'THE LISTENING ROOMS', blurb: 'Below the steel door. Something blind that hears everything.', ready: true },
  { id: 3, title: 'THE FOREST HAS EYES', blurb: 'Deeper into the trees. Something moves with you.', ready: true },
  { id: 4, title: 'THE HOUSE THAT REMEMBERS', blurb: 'The Hale family’s last night, replayed.', ready: true },
  { id: 5, title: 'THE TRUTH', blurb: 'Choose who stays quiet.', ready: true },
];
