import Unwritten from '../aTGgTXb1cVuFPB8qq81H9v.prototype'

export const placements = [
  place(Unwritten, { id: 'unwritten', x: 0, y: 0, home: true }),
  place(Unwritten, { id: 'scene', x: 1480, y: 0, start: { frame: 'e1ucdnDuUCC7VwHBUtXSNt' } }),
  place(Unwritten, { id: 'ending', x: 2960, y: 0, start: { frame: 'hBNU6QPQjzTyJW1Sagz3HL' } }),

  note({ id: 'states-title', x: 0, y: 1060, width: 2400 }, 'States', { fontSize: 56, fontWeight: 'semibold' }),
  place(Unwritten, { id: 'scene-writing', x: 0, y: 1200, name: 'Loading · story being written', start: { frame: 'e1ucdnDuUCC7VwHBUtXSNt', args: { state: 'writing', chosenAction: 'Search the wet oilskin coat hanging by the door.' } } }),
  place(Unwritten, { id: 'scene-success', x: 1480, y: 1200, name: 'Success · clue surfaces', start: { frame: 'e1ucdnDuUCC7VwHBUtXSNt', args: { state: 'success', chosenAction: 'Search the wet oilskin coat hanging by the door.' } } }),
  place(Unwritten, { id: 'scene-failure', x: 2960, y: 1200, name: 'Failure · trail cools', start: { frame: 'e1ucdnDuUCC7VwHBUtXSNt', args: { state: 'failure', chosenAction: 'Search the wet oilskin coat hanging by the door.' } } }),
  place(Unwritten, { id: 'scene-casebook', x: 4440, y: 1200, name: 'Casebook · People', start: { frame: 'e1ucdnDuUCC7VwHBUtXSNt', args: { drawer: true, tab: 'people' } } }),
  place(Unwritten, { id: 'scene-history', x: 0, y: 2300, name: 'Casebook · History', start: { frame: 'e1ucdnDuUCC7VwHBUtXSNt', args: { drawer: true, tab: 'history' } } }),
  place(Unwritten, { id: 'title-disabled', x: 1480, y: 2300, name: 'Title · Continue disabled', start: { frame: 'pgk14UXZwn4ihbEDdtkZH1', args: { state: 'no-save' } } }),
  place(Unwritten, { id: 'ending-failure', x: 2960, y: 2300, name: 'Completed · failed ending', start: { frame: 'hBNU6QPQjzTyJW1Sagz3HL', args: { outcome: 'failure', cluesFound: 1 } } }),
]
