// Famous names for the big stables' star horses.
// People: historical figures only (long dead, none living), as real owners name their best horses.
// Each entry: name | f (filly), m (colt) or b (either) | group
const P = (s) => s.trim().split("\n").map((l) => { const [n, x, g] = l.split("|").map((t) => t.trim()); return { n, x, g }; });

module.exports.PEOPLE = P(`
Claude Monet|m|Painter
Edgar Degas|m|Painter
John Constable|m|Painter
Joseph Turner|m|Painter
George Stubbs|m|Painter
Rembrandt|m|Painter
Vermeer|m|Painter
Botticelli|m|Painter
Titian|m|Painter
Raphael|m|Painter
Canaletto|m|Painter
Paul Cezanne|m|Painter
Henri Matisse|m|Painter
Paul Gauguin|m|Painter
Pierre Renoir|m|Painter
Edouard Manet|m|Painter
Camille Pissarro|m|Painter
Alfred Sisley|m|Painter
El Greco|m|Painter
Velazquez|m|Painter
Francisco Goya|m|Painter
Hokusai|m|Painter
Toulouse Lautrec|m|Painter
Michelangelo|m|Painter
Donatello|m|Painter
Tintoretto|m|Painter
Mary Cassatt|f|Painter
Berthe Morisot|f|Painter
Angelica Kauffman|f|Painter
Rosa Bonheur|f|Painter
Beethoven|m|Composer
Handel|m|Composer
Joseph Haydn|m|Composer
Vivaldi|m|Composer
Chopin|m|Composer
Edward Elgar|m|Composer
Gustav Holst|m|Composer
Puccini|m|Composer
Giuseppe Verdi|m|Composer
Rossini|m|Composer
Tchaikovsky|m|Composer
Claude Debussy|m|Composer
Maurice Ravel|m|Composer
Johannes Brahms|m|Composer
Franz Schubert|m|Composer
Henry Purcell|m|Composer
Scott Joplin|m|Composer
Franz Liszt|m|Composer
Antonin Dvorak|m|Composer
Clara Schumann|f|Composer
Lord Byron|m|Writer
John Keats|m|Writer
Percy Shelley|m|Writer
William Blake|m|Writer
Charles Dickens|m|Writer
Thomas Hardy|m|Writer
Oscar Wilde|m|Writer
Robert Burns|m|Writer
Walt Whitman|m|Writer
Mark Twain|m|Writer
Homer|m|Writer
Virgil|m|Writer
Chaucer|m|Writer
Lord Tennyson|m|Writer
Wordsworth|m|Writer
Coleridge|m|Writer
Victor Hugo|m|Writer
Leo Tolstoy|m|Writer
Jules Verne|m|Writer
Walter Scott|m|Writer
Jane Austen|f|Writer
Charlotte Bronte|f|Writer
George Eliot|f|Writer
Mary Shelley|f|Writer
Emily Dickinson|f|Writer
Christina Rossetti|f|Writer
Sappho|f|Writer
Elizabeth Gaskell|f|Writer
Captain Cook|m|Explorer
Marco Polo|m|Explorer
Magellan|m|Explorer
Shackleton|m|Explorer
Livingstone|m|Explorer
Amundsen|m|Explorer
Vasco da Gama|m|Explorer
Francis Drake|m|Explorer
Walter Raleigh|m|Explorer
Ibn Battuta|m|Explorer
Leif Erikson|m|Explorer
Amelia Earhart|f|Explorer
Gertrude Bell|f|Explorer
Isabella Bird|f|Explorer
Amy Johnson|f|Explorer
Freya Stark|f|Explorer
Isaac Newton|m|Scientist
Copernicus|m|Scientist
Johannes Kepler|m|Scientist
Michael Faraday|m|Scientist
Charles Darwin|m|Scientist
Nikola Tesla|m|Scientist
Isambard Brunel|m|Scientist
James Watt|m|Scientist
Archimedes|m|Scientist
Pythagoras|m|Scientist
Euclid|m|Scientist
Da Vinci|m|Scientist
Avicenna|m|Scientist
Al Khwarizmi|m|Scientist
Marie Curie|f|Scientist
Ada Lovelace|f|Scientist
Caroline Herschel|f|Scientist
Mary Anning|f|Scientist
Hypatia|f|Scientist
Aristotle|m|Thinker
Plato|m|Thinker
Socrates|m|Thinker
Confucius|m|Thinker
Seneca|m|Thinker
Marcus Aurelius|m|Ruler
Alexander|m|Ruler
Hannibal|m|Ruler
Julius Caesar|m|Ruler
Charlemagne|m|Ruler
Alfred the Great|m|Ruler
Richard Lionheart|m|Ruler
Saladin|m|Ruler
Henry Tudor|m|Ruler
Robert the Bruce|m|Ruler
Brian Boru|m|Ruler
Cleopatra|f|Ruler
Boudicca|f|Ruler
Nefertiti|f|Ruler
Zenobia|f|Ruler
Catherine Parr|f|Ruler
Grace O'Malley|f|Ruler
Anna Pavlova|f|Dancer
Isadora Duncan|f|Dancer
Margot Fonteyn|f|Dancer
Grace Darling|f|Pioneer
Steve Donoghue|m|Jockey
`);

module.exports.LANDMARKS = P(`
Big Ben|m|Britain
Tower Bridge|b|Britain
Stonehenge|b|Britain
Hadrian's Wall|m|Britain
Ben Nevis|m|Britain
Blackpool Tower|b|Britain
Covent Garden|b|Britain
Piccadilly|b|Britain
Trafalgar|m|Britain
Westminster|b|Britain
Edinburgh Castle|b|Britain
Tintagel|b|Britain
White Cliffs|b|Britain
Clifton Bridge|b|Britain
St Ives|b|Britain
Blarney Stone|b|Ireland
Cliffs of Moher|b|Ireland
Ha'penny Bridge|b|Ireland
Eiffel Tower|b|Europe
Champs Elysees|b|Europe
Montmartre|b|Europe
Versailles|b|Europe
Mont Blanc|m|Europe
Mont St Michel|m|Europe
Colosseum|m|Europe
Parthenon|m|Europe
Acropolis|b|Europe
Rialto|m|Europe
Ponte Vecchio|m|Europe
Trevi Fountain|f|Europe
Leaning Tower|b|Europe
Alhambra|f|Europe
Neuschwanstein|b|Europe
Brandenburg Gate|b|Europe
Charles Bridge|m|Europe
Matterhorn|m|Europe
Dolomites|b|Europe
Taj Mahal|f|World
Machu Picchu|b|World
Petra|f|World
Great Wall|b|World
Forbidden City|b|World
Mount Fuji|b|World
Kilimanjaro|m|World
Everest|m|World
Niagara|b|World
Victoria Falls|f|World
Grand Canyon|m|World
Golden Gate|b|World
Brooklyn Bridge|b|World
Empire State|b|World
Times Square|b|World
Broadway|b|World
Table Mountain|b|World
Sugarloaf|b|World
Copacabana|f|World
Sydney Harbour|b|World
Bondi|b|World
Pyramids|b|World
Great Sphinx|b|World
Valley of Kings|m|World
`);

module.exports.PLACES = P(`
Rome|b|City
Venice|f|City
Florence|f|City
Vienna|f|City
Prague|b|City
Budapest|b|City
Lisbon|b|City
Barcelona|f|City
Naples|b|City
Milan|b|City
Paris|b|City
Monte Carlo|m|City
Geneva|f|City
Oslo|b|City
Stockholm|b|City
Copenhagen|b|City
Amsterdam|b|City
Bruges|b|City
Dublin|b|City
Edinburgh|b|City
Cardiff|b|City
Belfast|b|City
Bath|b|City
Oxford|m|City
Cambridge|m|City
New York|b|City
Boston|m|City
Chicago|b|City
Memphis|m|City
Nashville|b|City
New Orleans|b|City
Savannah|f|City
Santa Fe|b|City
Rio|b|City
Buenos Aires|b|City
Cusco|b|City
Cairo|m|City
Casablanca|f|City
Cape Town|b|City
Nairobi|b|City
Jaipur|b|City
Kyoto|f|City
Osaka|b|City
Shanghai|b|City
Hong Kong|b|City
Singapore|b|City
Melbourne|b|City
Auckland|b|City
Doha|b|City
Muscat|b|City
Valletta|f|City
Granada|f|City
Seville|f|City
Bordeaux|b|City
Lyon|b|City
Cannes|b|City
Saint Tropez|b|City
Amalfi|f|City
Verona|f|City
Siena|f|City
Salzburg|b|City
St Petersburg|b|City
Brazil|b|Country
Peru|b|Country
Chile|b|Country
Norway|b|Country
Iceland|b|Country
Finland|b|Country
Portugal|b|Country
Malta|f|Country
Monaco|b|Country
Jamaica|f|Country
Bermuda|b|Country
Bahamas|b|Country
Fiji|b|Country
Tahiti|f|Country
Samoa|f|Country
Morocco|b|Country
Kenya|b|Country
Canada|b|Country
Mexico|b|Country
Argentina|f|Country
Panama|b|Country
Belize|b|Country
Cuba|b|Country
Scotland|b|Country
Wales|b|Country
Cornwall|b|Country
Andalucia|f|Country
Provence|f|Country
Patagonia|f|Country
Arcadia|f|Country
Tuscany|f|Country
Bohemia|f|Country
Siberia|f|Country
Persia|f|Country
Arabia|f|Country
Babylon|b|Country
`);

// Words that make a name from a place: "Spirit of Vienna", "Pride of Lisbon"; and adjectives made from places.
module.exports.PLACE_ADJ = ["Venetian", "Parisian", "Viennese", "Roman", "Florentine", "Andalusian", "Tuscan", "Siberian", "Persian", "Arabian", "Bohemian", "Athenian", "Spartan", "Byzantine", "Celtic", "Nordic", "Aegean", "Moorish", "Cuban", "Brazilian", "Peruvian", "Alpine", "Caribbean", "Highland", "Hibernian", "Caledonian", "Cornish", "Oxford", "Cambridge", "Manhattan"];

// Which big stable has which style (silks ids from the silks crib sheet). Any other stable gets one by its id.
module.exports.STABLE_STYLE = { "ballydoyle-navy": "Old Masters", "ballydoyle-orange": "Old Masters", "ballydoyle-pink": "Old Masters", "ballydoyle-purple": "Old Masters", "godolphin": "Desert", "shadwell": "Desert", "wantan-2": "Desert", "watnan": "Desert", "aga-khan": "Desert", "qatar": "Grand Tour", "doha": "Grand Tour", "royal": "Royal", "judmonte": "Legends", "cheveley-park": "Pioneers", "king-power": "Grand Tour" };

// The big stables' naming styles. Each says where its star horses' names come from.
module.exports.STYLES = {
  "Old Masters": { adj: ["Venetian", "Parisian", "Viennese", "Roman", "Florentine", "Bohemian", "Athenian"], people: ["Painter", "Composer", "Writer", "Dancer"], landmarks: ["Europe", "World"], places: ["City"], themes: ["Art & Literature", "Music & Performance"], w: { person: 45, landmark: 15, place: 10, of: 10, theme: 20 } },
  "Desert": { adj: ["Arabian", "Persian", "Moorish", "Byzantine", "Aegean"], people: ["Explorer", "Scientist", "Thinker"], landmarks: ["World"], places: ["City", "Country"], themes: ["Desert & Arabia", "Sky & Stars", "Champions & Glory", "Mind & Ideas"], w: { person: 8, landmark: 10, place: 12, of: 10, theme: 60 } },
  "Grand Tour": { adj: ["Venetian", "Parisian", "Viennese", "Andalusian", "Tuscan", "Alpine", "Caribbean", "Nordic", "Cuban", "Brazilian", "Manhattan", "Aegean"], people: ["Explorer"], landmarks: ["Britain", "Ireland", "Europe", "World"], places: ["City", "Country"], themes: ["Far places", "Travel & Exploration"], w: { person: 8, landmark: 30, place: 30, of: 17, theme: 15 } },
  "Pioneers": { adj: ["Nordic", "Siberian", "Alpine", "Caribbean", "Peruvian", "Brazilian", "Arctic"], people: ["Explorer", "Scientist", "Thinker", "Pioneer", "Ruler"], landmarks: ["World"], places: ["Country"], themes: ["Travel & Exploration", "Mind & Ideas", "Sky & Stars"], w: { person: 40, landmark: 15, place: 10, of: 5, theme: 30 } },
  "Royal": { adj: ["Highland", "Hibernian", "Caledonian", "Cornish", "Celtic", "Oxford", "Cambridge"], people: ["Ruler", "Writer"], landmarks: ["Britain", "Ireland"], places: ["City", "Country"], themes: ["Royalty & Court", "British & Irish places", "War & Chivalry", "Honour & Justice"], w: { person: 20, landmark: 20, place: 10, of: 15, theme: 35 } },
  "Legends": { adj: ["Spartan", "Roman", "Athenian", "Byzantine", "Celtic", "Nordic", "Persian"], people: ["Ruler", "Thinker", "Jockey"], landmarks: ["Europe", "World"], places: ["Country"], themes: ["Myth & Legend", "Champions & Glory", "Power & Strength"], w: { person: 30, landmark: 15, place: 10, of: 10, theme: 35 } },
};
