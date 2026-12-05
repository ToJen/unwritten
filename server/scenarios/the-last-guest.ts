import type { Scenario } from './types';

/**
 * THE LAST GUEST — hidden truth (server-side only; never sent to the client).
 *
 * The Vesper Hotel launders money for its owner, Julian Graves, by booking "ghost guests":
 * fictional stays paid in cash. Nora Hale, a forensic accountant and the player's friend,
 * checked into Room 204 at 9:10 PM to quietly audit the hotel. She found the real
 * ledger (volume 1987-B) in the basement archive and copied its reference into her notebook.
 * Marcus Reed is not a stranded guest: he is Graves's courier, sent to collect the ledger
 * and carry it out at dawn when the road reopens. He cornered Nora in the corridor at 11:40.
 * At 11:47 Nora pulled the main breaker to escape in the dark; the lobby clock stopped.
 * Arthur Finch, the caretaker, found her and hid her in the old service passage behind the
 * laundry. Evelyn Vale, on Graves's phoned orders, tore Nora's check-in from the register and
 * hung Nora's coat out of sight — she is frightened, not malicious.
 */
export const theLastGuest: Scenario = {
  id: 'the_last_guest',
  title: 'The Last Guest',
  setting: 'The Vesper Hotel, an isolated Art Deco hotel on a sea cliff, during a severe storm. Power is unstable; the only road is blocked until dawn.',
  premise:
    'Your friend Nora Hale stopped answering her phone tonight. Her last message said she was at the Vesper Hotel. You arrive shortly before midnight. The receptionist insists nobody checked in this evening. But behind the desk hangs Nora\'s coat.',
  objective: 'Find out what happened to Nora before dawn — and before the evidence leaves the hotel.',
  maxTurns: 5,
  startLocation: 'lobby',
  openingTitle: 'Nobody Checked In',
  openingNarrative:
    'Rain hammers the tall windows of the Vesper. Behind the walnut desk, Evelyn Vale smiles without warmth: no one has checked in tonight, she says. But on a brass hook behind her hangs a camel wool coat — Nora\'s coat. Above it, the great lobby clock has stopped at 11:47. Across the room, a man in an olive coat watches the door as if waiting for the road to open.',
  openingActions: [
    { id: 'examine_coat', label: 'Step behind the desk and examine Nora\'s coat' },
    { id: 'question_evelyn', label: 'Press Evelyn on why Nora\'s coat is here' },
    { id: 'approach_marcus', label: 'Approach the uneasy man by the window' },
  ],
  worldRules: [
    'The player has five turns. Each player action consumes exactly one turn, even if it fails.',
    'One action per turn. An action may move the player to an accessible location and act there.',
    'Locked locations cannot be entered without the stated requirement. There is no other way in.',
    'Characters only know what their knowledge list says. They do not volunteer secrets unless trust is high or they are confronted with matching evidence.',
    'Intimidation, threats or false accusations reduce trust. Showing relevant evidence, honesty about being Nora\'s friend, and protecting characters increase trust.',
    'No violence beyond pushing or grabbing; no weapons exist in the hotel that the player can use. Supernatural events do not exist.',
    'Nobody can leave the hotel before dawn: the road is blocked by fallen trees and the phones are dead.',
    'If Marcus is alerted that the player suspects him, he will go to the archive to take the ledger on the following turn unless the player already holds it.',
    'The ledger cannot be in two places. Once the player holds it, Marcus cannot take it unless the player gives it away.',
  ],
  hiddenTruth:
    'The hotel launders money for its owner Julian Graves via fictional "ghost guest" bookings. Nora Hale (forensic accountant) checked into Room 204 at 9:10 PM to audit it and found the real ledger, volume 1987-B, in the basement archive. Marcus Reed is Graves\'s courier sent to take the ledger out at dawn; he threatened Nora in the corridor at 11:40. At 11:47 Nora pulled the main breaker to escape in the dark, stopping the lobby clock. Arthur Finch hid her in the service passage behind the laundry. Evelyn erased Nora\'s check-in on Graves\'s orders, out of fear.',
  locations: [
    { id: 'lobby', name: 'The Lobby', description: 'Marble, walnut and rain. The stopped clock presides over everything.', asset: '/assets/locations/lobby.jpg', neighbors: ['reception', 'corridor', 'entrance', 'archive'] },
    { id: 'reception', name: 'Reception Desk', description: 'Evelyn\'s domain: the guest register, the key cabinet, Nora\'s coat on its hook.', asset: '/assets/characters/evelyn.jpg', neighbors: ['lobby'] },
    { id: 'corridor', name: 'Second-Floor Corridor', description: 'Flickering sconces and burgundy carpet. One door at the end stands ajar.', asset: '/assets/locations/corridor.jpg', neighbors: ['lobby', 'room_204'] },
    {
      id: 'room_204', name: 'Room 204', description: 'Nora\'s room — officially, nobody\'s room.', asset: '/assets/locations/room-204.jpg', neighbors: ['corridor'],
      access: { any: [{ item: 'brass_key_204' }, { flag: 'arthur_escort' }] },
      lockedReason: 'Room 204 is locked. You would need its key, or someone with a master key.',
    },
    {
      id: 'archive', name: 'Basement Archive', description: 'Iron door, metal shelves, decades of leather ledgers.', asset: '/assets/locations/archive.jpg', neighbors: ['lobby', 'service_passage'],
      access: { any: [{ flag: 'arthur_escort' }, { item: 'master_key' }] },
      lockedReason: 'The archive\'s iron door is locked. Only the caretaker carries that key.',
    },
    { id: 'entrance', name: 'Hotel Entrance', description: 'The revolving door, the storm beyond it, the blocked road.', asset: '/assets/locations/entrance.jpg', neighbors: ['lobby'] },
    {
      id: 'service_passage', name: 'Service Passage', description: 'An old dumbwaiter passage behind the laundry, forgotten by everyone but the staff.', asset: '/assets/locations/service-passage.jpg', neighbors: ['archive', 'lobby'],
      known: { any: [{ clue: 'dumbwaiter_sketch' }, { fact: 'arthur_hid_nora' }] },
      access: { any: [{ clue: 'dumbwaiter_sketch' }, { fact: 'arthur_hid_nora' }] },
      lockedReason: 'You have no idea where such a place would be.',
    },
  ],
  characters: [
    {
      id: 'evelyn', name: 'Evelyn Vale', role: 'Night receptionist', portrait: '/assets/characters/evelyn.jpg', initialTrust: 40, locations: ['reception', 'lobby'],
      publicBio: 'Calm, observant, precise. She insists no one checked in tonight.',
      motivation: 'Keep her job and stay safe from the owner, Julian Graves. She dislikes what she was told to do and could be persuaded to help.',
      knowledge: ['Nora checked into Room 204 at 9:10 PM.', 'Julian Graves phoned at 11:55 PM and ordered her to remove Nora\'s registration.', 'Marcus Reed arrived two days ago and has not been charged for his room.', 'The archive key belongs to Arthur.'],
      secrets: ['She tore Nora\'s page from the register and keeps it in the desk drawer.'],
    },
    {
      id: 'marcus', name: 'Marcus Reed', role: 'Stranded guest', portrait: '/assets/characters/marcus.jpg', initialTrust: 30, locations: ['lobby', 'entrance', 'corridor'],
      publicBio: 'Nervous and defensive. Claims his car broke down. Keeps a hand on his briefcase.',
      motivation: 'Collect ledger 1987-B for Julian Graves and leave at dawn. Avoid suspicion. Find Nora before she talks.',
      knowledge: ['He works for Julian Graves.', 'Nora found something in the archive.', 'He confronted Nora in the corridor at 11:40 and she escaped when the lights went out.', 'He does not know where Nora is hiding.'],
      secrets: ['His briefcase holds blank hotel invoices and a letter from Graves authorising him to collect "1987-B".'],
    },
    {
      id: 'arthur', name: 'Arthur Finch', role: 'Caretaker', portrait: '/assets/characters/arthur.jpg', initialTrust: 45, locations: ['lobby', 'archive', 'corridor'],
      publicBio: 'Thirty years at the Vesper. Knows every pipe and passage. Says little.',
      motivation: 'Protect Nora, whom he hid, without losing his position. He will trust someone who proves they are truly Nora\'s friend.',
      knowledge: ['Nora is hiding in the service passage behind the laundry.', 'Someone pulled the main breaker at 11:47.', 'The archive holds the hotel\'s old ledgers.', 'He distrusts Marcus.'],
      secrets: ['He hid Nora and brings her water.'],
    },
  ],
  clues: [
    { id: 'noras_coat', name: 'Nora\'s Coat', description: 'Nora\'s camel wool coat, hung out of sight behind the reception desk.', asset: '/assets/clues/coat-key.jpg', locations: ['lobby', 'reception'], trigger: 'Known from the start.' },
    {
      id: 'room_key_204', name: 'Key to Room 204', description: 'A brass key on an engraved fob, hidden in the lining of Nora\'s coat. She was a guest here.', asset: '/assets/clues/coat-key.jpg',
      locations: ['lobby', 'reception'], trigger: 'Examining, searching or checking the pockets of Nora\'s coat.', grantsItem: 'brass_key_204', revealsFact: 'nora_checked_in',
    },
    {
      id: 'stopped_clock', name: 'The Stopped Clock', description: 'The electric clock stopped at 11:47 — the moment the power was cut. The breaker was pulled by hand, not tripped by the storm.', asset: '/assets/clues/clock.jpg',
      locations: ['lobby', 'reception'], trigger: 'Examining the clock, asking about it, or investigating the power cut.', revealsFact: 'breaker_pulled',
    },
    {
      id: 'torn_register', name: 'Torn Register', description: 'Tonight\'s page in the guest register has been torn out. Faint pen impressions on the next page read "N. Hale — 204".',
      locations: ['reception'], requires: { any: [{ trust: { char: 'evelyn', gte: 50 } }, { clue: 'room_key_204' }, { flag: 'evelyn_distracted' }] },
      trigger: 'Inspecting the guest register, especially after earning Evelyn\'s cooperation, distracting her, or holding Nora\'s key.', revealsFact: 'evelyn_erased_checkin',
    },
    {
      id: 'muddy_bootprints', name: 'Wet Bootprints', description: 'Heavy work-boot prints lead from the corridor to the service stairs. Someone has walked this route several times tonight, carrying water.',
      locations: ['corridor', 'lobby'], trigger: 'Searching the corridor floor, following tracks, or looking for signs of movement.',
    },
    {
      id: 'noras_notebook', name: 'Nora\'s Notebook', description: 'Nora\'s handwriting: "Ghost guests — paid in cash, never existed. The real ledger is 1987-B, basement archive. M.R. is watching me."',
      asset: '/assets/clues/ledger.jpg', locations: ['room_204'], trigger: 'Searching Room 204, the desk, the bed or her belongings.', revealsFact: 'ghost_guest_fraud',
    },
    {
      id: 'dumbwaiter_sketch', name: 'Service Passage Sketch', description: 'A pencil sketch tucked in the wardrobe: the laundry, the old dumbwaiter shaft, and a passage marked "safe — A.F."',
      locations: ['room_204'], trigger: 'Searching the wardrobe, the room thoroughly, or looking for where Nora might have gone.',
    },
    {
      id: 'marcus_briefcase', name: 'Marcus\'s Briefcase', description: 'Blank invoices on Vesper letterhead and a letter signed "J. Graves" authorising the bearer to collect "1987-B" at dawn.',
      asset: '/assets/clues/briefcase.jpg', locations: ['lobby', 'entrance', 'corridor'],
      requires: { any: [{ flag: 'marcus_distracted' }, { trust: { char: 'marcus', gte: 55 } }, { flag: 'briefcase_grabbed' }] },
      trigger: 'Looking inside the briefcase while Marcus is distracted, persuading him to open it, or seizing it (risky).', revealsFact: 'marcus_works_for_owner',
    },
    {
      id: 'ledger_1987b', name: 'Ledger 1987-B', description: 'The hotel\'s real ledger: hundreds of cash-paid stays for guests who never existed, initialled J.G.',
      asset: '/assets/clues/ledger.jpg', locations: ['archive'], requires: { all: [{ notFlag: 'ledger_removed' }] },
      trigger: 'Searching the archive shelves for the ledger, especially knowing its reference 1987-B.', grantsItem: 'ledger', revealsFact: 'ghost_guest_fraud',
    },
  ],
  items: [
    { id: 'brass_key_204', name: 'Brass Key, Room 204', description: 'Nora\'s room key. Opens Room 204.', asset: '/assets/clues/coat-key.jpg' },
    { id: 'ledger', name: 'Ledger 1987-B', description: 'Proof of the ghost-guest fraud.', asset: '/assets/clues/ledger.jpg' },
    { id: 'master_key', name: 'Arthur\'s Master Key', description: 'Opens every door in the Vesper, including the archive.' },
    { id: 'register_page', name: 'Torn Register Page', description: 'The missing page: "N. Hale, Room 204, 9:10 PM."' },
  ],
  facts: [
    { id: 'nora_checked_in', text: 'Nora checked into Room 204 tonight. Someone is lying about it.', requires: { any: [{ clue: 'room_key_204' }, { trust: { char: 'evelyn', gte: 60 } }] }, revealedBy: 'Finding her key, or Evelyn admitting it.' },
    { id: 'breaker_pulled', text: 'The power cut at 11:47 was deliberate: someone pulled the main breaker by hand.', requires: { any: [{ clue: 'stopped_clock' }, { trust: { char: 'arthur', gte: 55 } }] }, revealedBy: 'Examining the clock or Arthur.' },
    { id: 'evelyn_erased_checkin', text: 'Evelyn removed Nora\'s check-in on the owner\'s orders.', requires: { any: [{ clue: 'torn_register' }, { trust: { char: 'evelyn', gte: 60 } }, { all: [{ clue: 'room_key_204' }, { trust: { char: 'evelyn', gte: 45 } }] }] }, revealedBy: 'Evelyn under gentle pressure with evidence, or the torn register.' },
    { id: 'ghost_guest_fraud', text: 'The Vesper launders money through "ghost guests" — paid stays that never happened.', requires: { any: [{ clue: 'noras_notebook' }, { clue: 'ledger_1987b' }] }, revealedBy: 'Nora\'s notebook or the ledger.' },
    { id: 'marcus_works_for_owner', text: 'Marcus Reed is not stranded. He works for the owner and is here to collect the ledger.', requires: { any: [{ clue: 'marcus_briefcase' }, { all: [{ clue: 'noras_notebook' }, { trust: { char: 'evelyn', gte: 55 } }] }] }, revealedBy: 'His briefcase, or Evelyn once Nora\'s notes give context.' },
    { id: 'arthur_hid_nora', text: 'Arthur found Nora in the dark and hid her in the old service passage.', requires: { any: [{ trust: { char: 'arthur', gte: 65 } }, { all: [{ clue: 'dumbwaiter_sketch' }, { trust: { char: 'arthur', gte: 45 } }] }, { all: [{ clue: 'muddy_bootprints' }, { trust: { char: 'arthur', gte: 55 } }] }] }, revealedBy: 'Arthur, once he trusts the player is Nora\'s friend.' },
    { id: 'nora_found', text: 'Nora is alive. She hid after Marcus cornered her and she cut the power to escape.', requires: { all: [{ location: 'service_passage' }] }, revealedBy: 'Reaching the service passage.' },
  ],
  flags: [
    { id: 'arthur_escort', description: 'Arthur agrees to accompany the player and open doors.', requires: { any: [{ trust: { char: 'arthur', gte: 55 } }] } },
    { id: 'evelyn_distracted', description: 'Evelyn is drawn away from the desk.' },
    { id: 'marcus_distracted', description: 'Marcus is distracted and leaves his briefcase unattended.' },
    { id: 'briefcase_grabbed', description: 'The player seized Marcus\'s briefcase by force. Risky.' },
    { id: 'marcus_alerted', description: 'Marcus knows the player suspects him. He will go for the ledger.' },
    { id: 'evelyn_ally', description: 'Evelyn chooses to help the player.', requires: { any: [{ trust: { char: 'evelyn', gte: 60 } }] } },
    { id: 'found_nora', description: 'The player has found Nora.', requires: { all: [{ location: 'service_passage' }] } },
  ],
  endings: [
    {
      id: 'truth_revealed', title: 'Truth Revealed', asset: '/assets/endings/truth-revealed.jpg',
      summary: 'You found Nora and the ledger. At dawn the road opens, and the truth walks out with you.',
      condition: { all: [{ flag: 'found_nora' }, { item: 'ledger' }] },
    },
    {
      id: 'partial_truth', title: 'Partial Truth', asset: '/assets/endings/partial-truth.jpg',
      summary: 'You uncovered part of what happened at the Vesper — but not all of it leaves the hotel with you.',
      condition: { any: [{ flag: 'found_nora' }, { item: 'ledger' }, { all: [{ fact: 'ghost_guest_fraud' }, { fact: 'marcus_works_for_owner' }] }] },
    },
    {
      id: 'last_guest', title: 'The Last Guest', asset: '/assets/endings/last-guest.jpg',
      summary: 'Dawn comes. The coat is gone from its hook. The register says no one checked in. The Vesper keeps its secret.',
    },
  ],
  initialClues: ['noras_coat'],
  initialInventory: [],
};
