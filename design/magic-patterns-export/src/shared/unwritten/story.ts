export const IMAGES = {
  harbour: 'https://cdn.magicpatterns.com/patterns/generated-images/8465087c-02e6-4f34-907b-8a25d7f8f09b.jpg',
  cottage: 'https://cdn.magicpatterns.com/patterns/generated-images/6a576ad2-5b49-46e2-8c25-9532563ecf27.jpg',
  dawnBell: 'https://cdn.magicpatterns.com/patterns/generated-images/2f297682-1398-4590-8e09-bec32e81fffb.jpg',
  darkLight: 'https://cdn.magicpatterns.com/patterns/generated-images/2469a451-570a-420f-b1a6-8d329a6b6f1a.jpg',
}

export const STORY = {
  title: 'The Drowned Bell',
  premise:
    'Saltmere, 1923. The lighthouse went dark three nights ago and its keeper, Elias Wren, has not been seen since. The village says the old bell rang from under the sea. You have five turns to learn why.',
  totalTurns: 5,
}

export type Choice = { id: string; text: string; hint: string }

export const SCENE = {
  location: 'Keeper’s Cottage · Gull Point',
  title: 'The Unfinished Log',
  narrative: [
    'Rain needles the window. The cottage is cold, but the lamp on the desk is still warm — someone lit it within the hour.',
    'Wren’s logbook lies open. The last entry stops mid-sentence: “The bell again at 2. Mrs Hale was right. I am going down to—”',
  ],
  choices: [
    { id: 'log', text: 'Read back through the logbook for earlier entries about the bell.', hint: 'Careful · costs no trust' },
    { id: 'coat', text: 'Search the wet oilskin coat hanging by the door.', hint: 'Someone was here tonight' },
    { id: 'hale', text: 'Go back to the village and confront Mrs Hale.', hint: 'Bold · she may close up' },
  ] as Choice[],
}

export const OUTCOMES = {
  success: {
    tag: 'A clue surfaces',
    text: 'Folded inside the coat’s lining: a tide table with tonight’s low water circled, and the words “the crypt stair” in a hand that is not Wren’s.',
    gained: 'Clue added · Tide table with handwriting',
  },
  failure: {
    tag: 'The trail cools',
    text: 'The pockets are empty — turned out already. Outside, footsteps hurry away down the cliff path. Whoever lit the lamp knows you are here now.',
    gained: 'Lost · Element of surprise',
  },
}

export type Clue = { id: string; title: string; note: string; turn: number; key?: boolean }
export const CLUES: Clue[] = [
  { id: 'c1', title: 'The lamp was relit', note: 'Wick trimmed, oil fresh. Someone returned after Wren vanished.', turn: 2, key: true },
  { id: 'c2', title: 'Bell at two o’clock', note: 'Three villagers independently heard it ring at 2 a.m.', turn: 1 },
  { id: 'c3', title: 'Salt on the chapel floor', note: 'A line of wet sand leads from the vestry to a locked door.', turn: 1 },
]

export type Item = { id: string; name: string; detail: string }
export const INVENTORY: Item[] = [
  { id: 'i1', name: 'Brass key, salt-green', detail: 'Found under the harbour steps. Too large for any house door.' },
  { id: 'i2', name: 'Wren’s logbook', detail: 'Last entry, 14 October. Ends mid-sentence.' },
  { id: 'i3', name: 'Storm lantern', detail: 'Half full. Perhaps two hours of light.' },
]

export type Person = { id: string; name: string; role: string; portrait: string; trust: number; note: string }
export const PEOPLE: Person[] = [
  {
    id: 'p1',
    name: 'Agnes Hale',
    role: 'Widow, net-mender',
    portrait: 'https://cdn.magicpatterns.com/patterns/generated-images/0acfdf75-ad90-480e-bffa-6fb6d2adea22.jpg',
    trust: 3,
    note: 'Lost her husband to the sea in ’09. Warned Wren about the bell.',
  },
  {
    id: 'p2',
    name: 'Father Corrin',
    role: 'Vicar of St Brendan’s',
    portrait: 'https://cdn.magicpatterns.com/patterns/generated-images/42bdb765-d5c4-41ec-92fa-0b495b7e7652.jpg',
    trust: 1,
    note: 'Insists the bell was melted down in 1890. Avoided your eyes.',
  },
  {
    id: 'p3',
    name: 'Tom Pell',
    role: 'Harbour boy',
    portrait: 'https://cdn.magicpatterns.com/patterns/generated-images/8d700654-e054-483e-8294-a05f34cf0827.jpg',
    trust: 4,
    note: 'Ran messages for Wren. Saw a light on the rocks at low tide.',
  },
  {
    id: 'p4',
    name: 'Elias Wren',
    role: 'Keeper · missing',
    portrait: 'https://cdn.magicpatterns.com/patterns/generated-images/41b0e316-4d02-4c38-9d70-39e587d02908.jpg',
    trust: 0,
    note: 'Not yet found.',
  },
]

export type HistoryEntry = { turn: number; action: string; consequence: string; result: 'success' | 'failure' | 'neutral' }
export const HISTORY: HistoryEntry[] = [
  {
    turn: 1,
    action: 'Asked Father Corrin about the bell.',
    consequence: 'He denied it exists. You noticed wet sand by the vestry door.',
    result: 'neutral',
  },
]

export const ENDINGS = {
  success: {
    image: IMAGES.dawnBell,
    eyebrow: 'Ending · The Bell Is Raised',
    title: 'What the Tide Gave Back',
    explanation:
      'Beneath St Brendan’s, the crypt stair floods at low water and opens to the sea. Father Corrin had been ringing the old bell there to scare off anyone near the wreck his brother salvaged. Wren found him. You found Wren — cold, alive, and furious — chained beside it at dawn.',
  },
  failure: {
    image: IMAGES.darkLight,
    eyebrow: 'Ending · The Light Stays Dark',
    title: 'Saltmere Keeps Its Silence',
    explanation:
      'You pressed Mrs Hale too hard and she shut her door to you. By the time you reached the chapel, the tide had covered the crypt stair. The bell rang once more at two. The lighthouse stayed dark, and in spring a new keeper came who did not ask questions.',
  },
}

export const KEY_CHOICES = [
  { turn: 1, text: 'Questioned Father Corrin first' },
  { turn: 2, text: 'Searched the oilskin coat' },
  { turn: 3, text: 'Showed Tom Pell the brass key' },
  { turn: 4, text: 'Waited for low tide' },
  { turn: 5, text: 'Went down the crypt stair alone' },
]
