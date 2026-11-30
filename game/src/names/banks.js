// Word banks for Thoroughbred's name maker, one entry per theme on the sheet.
// a: words that can lead a two-word name ("Silver ..."); n: words that can end one ("... Harbour");
// one: names that stand alone as one word; ph: whole names (phrases) that suit the theme.
module.exports = {
  "Storm & Weather": {
    a: ["Stormy", "Thunder", "Misty", "Frosty", "Windswept", "Rolling", "Squally", "Raging", "Wild", "Northerly", "Westerly", "Gusty", "Rain", "Storm", "Cloud", "Winter", "Summer", "Monsoon", "Sudden"],
    n: ["Storm", "Gale", "Squall", "Tempest", "Breeze", "Mist", "Frost", "Thunder", "Downpour", "Cloudburst", "Rainbow", "Drizzle", "Hailstone", "Whirlwind", "Thaw", "Forecast", "Front", "Weather", "Monsoon", "Lightning"],
    one: ["Mistral", "Sirocco", "Tramontana", "Zephyr", "Squall", "Tempest", "Cyclone", "Typhoon", "Thunderclap", "Cloudburst", "Whirlwind", "Nimbus", "Scirocco"],
    ph: ["Eye of the Storm", "Weather Warning", "Red Sky at Night", "Calm Before", "Right as Rain", "Under the Weather", "Chase the Storm", "After the Rain", "Fair Weather", "Rain Check"],
  },
  "Sea & Water": {
    a: ["Ocean", "Salt", "Coral", "Harbour", "Tidal", "Deep", "Coastal", "Sea", "River", "Silver", "Northern", "Sailing", "Pearl", "Lagoon", "Island"],
    n: ["Tide", "Harbour", "Wave", "Reef", "Current", "Cove", "Lagoon", "Mariner", "Shoreline", "Spray", "Mooring", "Estuary", "Anchor", "Lighthouse", "Voyage", "Breaker", "Sail", "Keel", "Haven", "Shore"],
    one: ["Mariner", "Seafarer", "Tidewater", "Riptide", "Breakwater", "Spindrift", "Undertow", "Shipshape", "Mermaid", "Seafront", "Sandbank"],
    ph: ["High Water", "Tide Turner", "All at Sea", "Ship Ahoy", "Sea Legs", "Plain Sailing", "Making Waves", "Full Sail", "Open Water", "Safe Harbour"],
  },
  "Sky & Stars": {
    a: ["Starry", "Starlit", "Lunar", "Solar", "Cosmic", "Shooting", "Rising", "Morning", "Evening", "Polar", "Celestial", "Distant", "Bright", "Northern", "Silver"],
    n: ["Star", "Comet", "Moon", "Orbit", "Nova", "Galaxy", "Zenith", "Eclipse", "Meteor", "Stargazer", "Cosmos", "Sunrise", "Horizon", "Planet", "Constellation", "Equator", "Skyline", "Firmament"],
    one: ["Polaris", "Stargazer", "Supernova", "Starburst", "Moonbeam", "Sunbeam", "Starlight", "Orion", "Andromeda", "Cassiopeia", "Sirius", "Vega", "Lodestar"],
    ph: ["Over the Moon", "Reach for the Sky", "Written in Stars", "Wish Upon a Star", "Blue Moon", "Lucky Star", "Star Turn", "Starry Eyed", "Moon River", "Head in the Clouds"],
  },
  "Night & Shadow": {
    a: ["Midnight", "Moonlit", "Shadow", "Dusky", "Twilight", "Silent", "Late", "Night", "Velvet", "Starless", "Dark"],
    n: ["Shadow", "Dusk", "Twilight", "Nocturne", "Lantern", "Owl", "Nightfall", "Moonlight", "Midnight", "Watchman", "Curfew", "Vigil", "Sentry"],
    one: ["Nocturne", "Nightfall", "Moonlight", "Midnight", "Twilight", "Owlet", "Nightjar", "Sundown", "Moonrise", "Gloaming"],
    ph: ["Small Hours", "Night Watch", "After Dark", "Burning the Oil", "Till Dawn", "Witching Hour", "Night Shift", "Last Light", "Lights Out", "Dead of Night"],
  },
  "Light & Brightness": {
    a: ["Bright", "Radiant", "Glowing", "Golden", "Shining", "Dazzling", "Gleaming", "Burning", "Bonfire", "Signal", "Brilliant", "Sparkling"],
    n: ["Beacon", "Lantern", "Glow", "Spark", "Flare", "Aurora", "Torch", "Lighthouse", "Gleam", "Ember", "Halo", "Flame", "Candle", "Blaze", "Firework", "Glint", "Sparkler"],
    one: ["Lumiere", "Aurora", "Firefly", "Glowworm", "Sunburst", "Wildfire", "Starshine", "Brightside", "Kindling", "Luminous"],
    ph: ["Light the Way", "Guiding Light", "Spark of Genius", "Bright Spark", "Fire and Ice", "Light Fantastic", "In the Spotlight", "Flash of Light", "Strike a Light", "Beacon Hill"],
  },
  "Royalty & Court": {
    a: ["Royal", "Regal", "Noble", "Imperial", "Crowned", "Princely", "Courtly", "Palace", "Majestic", "Sovereign", "Coronation"],
    n: ["Crown", "Throne", "Regent", "Sovereign", "Court", "Palace", "Sceptre", "Duke", "Majesty", "Heir", "Coronet", "Empress", "Courtier", "Dynasty", "Monarch", "Tiara", "Herald", "Banquet"],
    one: ["Regency", "Coronet", "Sovereign", "Monarch", "Dynasty", "Majesty", "Courtier", "Kingdom", "Highness", "Heirloom", "Jubilee"],
    ph: ["King's Ransom", "Queen of Hearts", "Crown Affair", "Throne Room", "Heir Apparent", "Royal Command", "Court Circular", "Palace Gossip", "By Royal Appointment", "Crown Prince"],
  },
  "Honour & Justice": {
    a: ["Honest", "Loyal", "Sworn", "Noble", "Just", "Fair", "Faithful", "True", "Legal", "Upright", "Gallant", "Steadfast"],
    n: ["Oath", "Verdict", "Justice", "Gavel", "Decree", "Pledge", "Warrant", "Charter", "Valour", "Merit", "Brief", "Bench", "Witness", "Counsel", "Statute", "Honour", "Promise", "Duty"],
    one: ["Verdict", "Testimony", "Allegiance", "Integrity", "Gallantry", "Covenant", "Mandate", "Acquittal", "Jurist", "Chivalry"],
    ph: ["Fair Play", "Case Closed", "On My Honour", "Word of Honour", "Order in Court", "Due Process", "Beyond Doubt", "Right of Way", "Sworn Statement", "Just Cause"],
  },
  "Champions & Glory": {
    a: ["Glorious", "Champion", "Golden", "Victorious", "Peerless", "Supreme", "Unbeaten", "Crowning", "Grand", "Laurel"],
    n: ["Champion", "Legend", "Triumph", "Laurel", "Trophy", "Victor", "Ovation", "Glory", "Medal", "Title", "Podium", "Accolade", "Laureate"],
    one: ["Triumph", "Ovation", "Laureate", "Accolade", "Supremacy", "Victorious", "Paramount", "Unbeaten", "Invincible", "Acclaim"],
    ph: ["Hall of Fame", "Lap of Honour", "Winning Ways", "Victory Lap", "Top of the Bill", "Crowning Glory", "Standing Ovation", "Gold Standard", "Best in Show", "Number One"],
  },
  "Power & Strength": {
    a: ["Iron", "Steel", "Granite", "Mighty", "Stone", "Forged", "Thundering", "Titan", "Hammer", "Bronze", "Rock", "Copper"],
    n: ["Titan", "Anvil", "Forge", "Granite", "Rampart", "Fortress", "Colossus", "Bastion", "Hammer", "Boulder", "Citadel", "Bulwark", "Tower", "Keep", "Foundry", "Girder"],
    one: ["Colossus", "Juggernaut", "Ironside", "Stronghold", "Powerhouse", "Bulldozer", "Ironclad", "Steelworks", "Avalanche", "Landslide"],
    ph: ["Man of Steel", "Hard as Nails", "Iron Will", "Strong Arm", "Brute Force", "Heavy Metal", "Rock Solid", "Tower of Strength", "Pure Muscle", "Full Force"],
  },
  "War & Chivalry": {
    a: ["Gallant", "Valiant", "Brave", "Fearless", "Bold", "Daring", "Loyal", "Armoured", "Charging", "Noble"],
    n: ["Knight", "Lance", "Shield", "Banner", "Cavalry", "Armour", "Squire", "Herald", "Standard", "Charge", "Sabre", "Bugler", "Rearguard", "Crest", "Pennant", "Bastion"],
    one: ["Cavalier", "Crusader", "Vanguard", "Musketeer", "Dragoon", "Hussar", "Lancer", "Sentinel", "Paladin", "Gauntlet"],
    ph: ["Into Battle", "Shining Armour", "Call to Arms", "Hold the Line", "Over the Top", "Charge of Light", "Battle Cry", "Raise the Banner", "Knight Errant", "Last Stand"],
  },
  "Myth & Legend": {
    a: ["Mythical", "Ancient", "Fabled", "Golden", "Legendary", "Olympian", "Enchanted", "Trojan", "Spartan", "Magic"],
    n: ["Odyssey", "Oracle", "Siren", "Saga", "Citadel", "Fable", "Legend", "Myth", "Labyrinth", "Chariot", "Griffin", "Titan", "Muse", "Prophecy", "Grail", "Kraken", "Unicorn"],
    one: ["Odyssey", "Avalon", "Olympia", "Atlantis", "Excalibur", "Pegasus", "Minotaur", "Elysium", "Valhalla", "Argonaut", "Hercules", "Achilles", "Athena", "Mercury"],
    ph: ["Siren Song", "Labours of Love", "Heel of Achilles", "Wooden Horse", "Gift of the Gods", "Mount Olympus", "Lost Atlantis", "Lady of the Lake", "Pandora's Box"],
  },
  "Travel & Exploration": {
    a: ["Wandering", "Roaming", "Distant", "Northern", "Uncharted", "Faraway", "Restless", "Intrepid", "Long", "Open", "Lost"],
    n: ["Voyager", "Compass", "Frontier", "Quest", "Nomad", "Pilgrim", "Horizon", "Wayfarer", "Atlas", "Expedition", "Trail", "Pathfinder", "Journey", "Passport", "Explorer", "Caravan", "Road", "Map"],
    one: ["Wanderlust", "Wayfarer", "Pathfinder", "Trailblazer", "Globetrotter", "Navigator", "Pioneer", "Odyssey", "Roamer", "Vagabond"],
    ph: ["Off the Map", "Long Way Round", "Point of Departure", "Over the Hills", "Road to Somewhere", "Far and Away", "Next Stop", "All Points North", "Bon Voyage", "Home and Away"],
  },
  "British & Irish places": {
    a: ["Highland", "Moorland", "Cotswold", "Kerry", "Galway", "Northern", "Western", "Dales", "Thames", "Cornish", "Welsh", "Border"],
    n: ["Glen", "Dale", "Moor", "Fen", "Loch", "Downs", "Abbey", "Heather", "Hill", "Vale", "Tor", "Fell", "Brook", "Green", "Spinney", "Copse", "Harbour"],
    one: ["Connemara", "Galloway", "Cotswold", "Kintyre", "Snowdonia", "Exmoor", "Kerry", "Tipperary", "Dartmoor", "Lindisfarne", "Ballymore", "Glencoe", "Strathmore", "Wicklow"],
    ph: ["Pride of Kerry", "Rose of Tralee", "Over the Dales", "Lass of the Glen", "Highland Fling", "Spirit of Galway", "Across the Moor", "Thames Path", "Down the Vale", "Belle of Belfast"],
  },
  "Far places": {
    a: ["Tuscan", "Riviera", "Alpine", "Andean", "Spanish", "Venetian", "Parisian", "Nordic", "Cuban", "Siberian", "Persian", "Bavarian", "Sicilian", "Aegean"],
    n: ["Riviera", "Piazza", "Fiesta", "Boulevard", "Bazaar", "Canal", "Lagoon", "Fjord", "Steppe", "Savannah", "Pampas", "Monsoon", "Kasbah", "Plaza"],
    one: ["Havana", "Seville", "Tuscany", "Kyoto", "Monaco", "Zanzibar", "Istanbul", "Samarkand", "Valparaiso", "Marrakech", "Capri", "Santorini", "Sorrento", "Bordeaux", "Lisbon", "Andalusia"],
    ph: ["Bella Vista", "Mon Ami", "Dolce Vita", "Grand Tour", "Joie de Vivre", "Bon Vivant", "Que Sera", "Arrivederci", "Vive la Vie", "Hasta Manana"],
  },
  "Desert & Arabia": {
    a: ["Desert", "Golden", "Saffron", "Sandy", "Amber", "Arabian", "Shifting", "Sun", "Hidden", "Silken", "Silver", "Sultry"],
    n: ["Oasis", "Dune", "Mirage", "Falcon", "Caravan", "Sultana", "Pearl", "Souk", "Sandstorm", "Minaret", "Palm", "Lantern", "Horizon", "Spice", "Silk", "Jewel", "Rose"],
    one: ["Mirage", "Sandstorm", "Sultana", "Caravan", "Saffron", "Falconer", "Oasis", "Kasbah", "Sahara", "Zephyr", "Sirocco", "Dunes"],
    ph: ["Desert Song", "Pearl of the Gulf", "Sands of Time", "Thousand Nights", "Magic Carpet", "Spice Route", "Star of Arabia", "Falcon's Flight", "Rose of the Desert", "Silk Road"],
  },
  "Music & Performance": {
    a: ["Encore", "Lyric", "Melodic", "Jazz", "Opera", "Chorus", "Harmony", "Rhythm", "Soul", "Ballad", "Grand", "Musical"],
    n: ["Encore", "Sonata", "Ballad", "Overture", "Rhapsody", "Chorus", "Aria", "Waltz", "Fanfare", "Footlights", "Refrain", "Maestro", "Serenade", "Symphony", "Lullaby", "Tango", "Anthem", "Harmony", "Concerto", "Duet"],
    one: ["Rhapsody", "Serenade", "Crescendo", "Allegro", "Vivace", "Cadenza", "Overture", "Nocturne", "Fortissimo", "Bravura", "Showstopper", "Encore", "Virtuoso", "Minstrel"],
    ph: ["Curtain Call", "Top of the Bill", "Face the Music", "Second Fiddle", "Strike Up the Band", "Centre Stage", "Music Hall", "Dance All Night", "Name in Lights", "Opening Night"],
  },
  "Art & Literature": {
    a: ["Poetic", "Painted", "Gilded", "Classic", "Bronze", "Marble", "Ink", "Golden", "Romantic", "Sketch"],
    n: ["Sonnet", "Canvas", "Muse", "Quill", "Chapter", "Verse", "Bard", "Gallery", "Masterpiece", "Fresco", "Novel", "Fable", "Portrait", "Palette", "Prose", "Epilogue", "Ode", "Folio"],
    one: ["Masterpiece", "Renaissance", "Rhapsody", "Epilogue", "Prologue", "Manuscript", "Limerick", "Watercolour", "Sonnet", "Haiku", "Odyssey", "Mosaic"],
    ph: ["Work of Art", "Brush Stroke", "Poetic Licence", "Final Chapter", "Twist in the Tale", "Once Upon a Time", "Ink and Quill", "Still Life", "Open Book", "Last Word"],
  },
  "Fashion & Style": {
    a: ["Velvet", "Silk", "Satin", "Chic", "Tailored", "Dapper", "Glamour", "Sequin", "Lace", "Couture", "Bespoke", "Debonair"],
    n: ["Couture", "Runway", "Tailor", "Catwalk", "Glamour", "Sequin", "Lace", "Stitch", "Velvet", "Silk", "Ribbon", "Bow Tie", "Cufflink", "Tuxedo", "Corsage", "Hatpin", "Brocade"],
    one: ["Debonair", "Haute Couture", "Dapper", "Glamorous", "Chiffon", "Taffeta", "Cashmere", "Mohair", "Organza", "Tweed", "Brocade", "Fascinator"],
    ph: ["Dressed to Kill", "Best Bib", "Top Hat and Tails", "Dressed Up", "Strike a Pose", "Savile Row", "Black Tie", "Height of Fashion", "On Trend", "Suited and Booted"],
  },
  "Gems & Treasure": {
    a: ["Diamond", "Golden", "Gilded", "Ruby", "Emerald", "Sapphire", "Silver", "Jewelled", "Precious", "Amber", "Pearl", "Crystal"],
    n: ["Diamond", "Topaz", "Jewel", "Sapphire", "Ruby", "Emerald", "Bangle", "Carat", "Lustre", "Facet", "Treasure", "Pearl", "Locket", "Brooch", "Nugget", "Bullion", "Hoard", "Garnet", "Opal"],
    one: ["Treasure", "Jackpot", "Bullion", "Sovereign", "Doubloon", "Heirloom", "Solitaire", "Tiara", "Moonstone", "Amethyst", "Aquamarine", "Goldrush"],
    ph: ["Crown Jewels", "Pot of Gold", "Hidden Treasure", "Rough Diamond", "Heart of Gold", "Pearl of Wisdom", "Treasure Trove", "Pieces of Eight", "Good as Gold", "Gem of a Day"],
  },
  "Love & Romance": {
    a: ["Sweet", "Tender", "Darling", "True", "Secret", "Forever", "Lovestruck", "Gentle", "Dearest", "Precious", "Devoted"],
    n: ["Sweetheart", "Promise", "Devotion", "Locket", "Valentine", "Darling", "Romance", "Kiss", "Embrace", "Heart", "Sonnet", "Rose", "Admirer", "Charm", "Crush", "Serenade"],
    one: ["Sweetheart", "Devotion", "Amore", "Romance", "Valentine", "Cherie", "Adore", "Beloved", "Rapture", "Swoon", "Paramour", "Truelove"],
    ph: ["Love Letter", "Head Over Heels", "First Kiss", "Heart's Desire", "Always and Ever", "Love Story", "Secret Admirer", "Heart of Hearts", "Lovers' Lane", "Kiss and Tell"],
  },
  "Flowers & Garden": {
    a: ["Wild", "Rose", "Summer", "Garden", "Meadow", "Blossom", "Spring", "Lavender", "Clover", "Primrose", "Bluebell", "Orchard"],
    n: ["Rose", "Clover", "Lily", "Bloom", "Petal", "Blossom", "Orchard", "Meadow", "Ivy", "Bluebell", "Lavender", "Posy", "Primrose", "Garland", "Bouquet", "Daisy", "Hedgerow", "Trellis", "Arbour"],
    one: ["Bluebell", "Primrose", "Honeysuckle", "Snowdrop", "Foxglove", "Hollyhock", "Marigold", "Hyacinth", "Wisteria", "Magnolia", "Cornflower", "Larkspur", "Buttercup", "Camellia"],
    ph: ["English Rose", "Garden Party", "Bed of Roses", "Secret Garden", "Wild Meadow", "Lily of the Valley", "In Full Bloom", "Rambling Rose", "Spring Bouquet", "Flower Show"],
  },
  "Wildlife": {
    a: ["Wild", "Silver", "Red", "Arctic", "Golden", "Grey", "Lone", "Swift", "Snowy", "Highland"],
    n: ["Bear", "Falcon", "Kestrel", "Fox", "Hare", "Eagle", "Otter", "Stag", "Wolf", "Heron", "Swan", "Lynx", "Badger", "Osprey", "Kingfisher", "Robin", "Raven", "Lark", "Wren"],
    one: ["Kingfisher", "Kestrel", "Osprey", "Peregrine", "Skylark", "Nightingale", "Wolfhound", "Snowhare", "Firecrest", "Woodpecker", "Merlin", "Goshawk"],
    ph: ["Fox in the Box", "Mad as a Hare", "Lone Wolf", "Early Bird", "Eagle Eye", "Bear Necessity", "Fly Like an Eagle", "Running Fox", "Swan Lake", "Wise Old Owl"],
  },
  "Speed & Motion": {
    a: ["Swift", "Quick", "Rapid", "Flying", "Racing", "Nimble", "Express", "Turbo", "Breakneck", "Rushing", "Fast", "Speedy"],
    n: ["Dash", "Sprint", "Bolt", "Rocket", "Blur", "Express", "Flash", "Whizz", "Zoom", "Getaway", "Sprinter", "Bullet", "Jet", "Streak", "Rush", "Gallop"],
    one: ["Velocity", "Quicksilver", "Lickety Split", "Whippet", "Supersonic", "Slipstream", "Hotfoot", "Breakaway", "Sprinter", "Afterburner", "Zoomer"],
    ph: ["Hot Pursuit", "In a Flash", "Full Throttle", "Pedal to Metal", "Like the Wind", "Off Like a Shot", "Need for Speed", "Quick March", "Fast Lane", "On the Run"],
  },
  "Games & Chance": {
    a: ["Lucky", "Wild", "Royal", "Winning", "Double", "Gambler's", "High", "Golden", "Ace", "Joker's"],
    n: ["Ace", "Gambit", "Checkmate", "Jackpot", "Wildcard", "Rook", "Trump Card", "Royal Flush", "Dice", "Bishop", "Hand", "Bet", "Wager", "Draw", "Deal", "Gamble", "Shuffle"],
    one: ["Checkmate", "Jackpot", "Wildcard", "Gambit", "Stalemate", "Bullseye", "Longshot", "Trumps", "Bingo", "Domino", "Snakes Eyes", "Lucky Dip"],
    ph: ["Roll the Dice", "Ace in the Hole", "Full House", "Luck of the Draw", "Beginner's Luck", "Fortune Favours", "Play Your Cards", "Wheel of Fortune", "Odds On", "Double or Quits"],
  },
  "Mind & Ideas": {
    a: ["Clever", "Bright", "Grand", "Big", "Bold", "Modern", "Brilliant", "Wise", "Lucid", "Deep"],
    n: ["Scholar", "Thesis", "Theory", "Vision", "Utopia", "Clarity", "Insight", "Logic", "Notion", "Genius", "Design", "Idea", "Plan", "Thinker", "Puzzle", "Riddle", "Theorem"],
    one: ["Eureka", "Utopia", "Visionary", "Insight", "Hypothesis", "Paradigm", "Philosopher", "Mastermind", "Brainwave", "Epiphany", "Prodigy", "Wisdom"],
    ph: ["Grand Design", "Food for Thought", "Bright Idea", "Train of Thought", "Master Plan", "Big Picture", "Mind Over Matter", "Think Big", "Second Thoughts", "Great Minds"],
  },
  "Mystery & Secrets": {
    a: ["Secret", "Hidden", "Mystic", "Phantom", "Silent", "Masked", "Magic", "Shadow", "Veiled", "Midnight", "Whispered"],
    n: ["Illusion", "Riddle", "Enigma", "Whisper", "Hush", "Cipher", "Phantom", "Masquerade", "Spell", "Mystery", "Secret", "Clue", "Puzzle", "Trick", "Potion", "Charm"],
    one: ["Enigma", "Masquerade", "Incognito", "Conundrum", "Phantom", "Hocus Pocus", "Abracadabra", "Mystique", "Sorcerer", "Alchemy", "Hushaby", "Clandestine"],
    ph: ["Sleight of Hand", "Smoke and Mirrors", "Mum's the Word", "Vanishing Act", "Keep It Quiet", "Hidden Depths", "Top Secret", "Under Wraps", "Dark Horse", "Without a Trace"],
  },
  "Wit & Mischief": {
    a: ["Cheeky", "Artful", "Crafty"],
    n: ["Rascal", "Scamp", "Rogue", "Prankster", "Joker", "Mischief", "Monkey", "Imp", "Tease", "Fibber", "Chancer", "Dodger", "Cheek"],
    one: ["Rascal", "Scallywag", "Rapscallion", "Chancer", "Tomfoolery", "Hijinks", "Shenanigans", "Tittle Tattle", "Balderdash", "Poppycock", "Codswallop", "Gobsmacked"],
    ph: ["Fat Chance", "Not A Word", "No Way Jose", "Mind Your Manners", "Tall Tale", "Back Chat", "Cheeky Monkey", "Pull the Other", "Nice Try", "Dream On", "As If", "Says Who", "Fancy That", "You Wish", "Who Me", "Not Likely"],
  },
  "Characters & Titles": {
    a: ["Young", "Old", "Little", "Lucky", "Dear", "Gentleman", "Grand", "Master", "Brave"],
    n: ["Squire", "Gent", "Captain", "Major", "Professor", "Mister", "Colonel", "Admiral", "Baron", "Doctor", "Commodore", "Ambassador"],
    one: ["Gentleman", "Ambassador", "Commodore", "Brigadier", "Chancellor", "Magistrate", "Dignitary", "Raconteur", "Maverick", "Ringleader"],
    ph: ["Mister Darcy", "Lady Luck", "Old Faithful", "Young Pretender", "Lord of the Manor", "Lady in Waiting", "Captain Fantastic", "Dear Old Pal", "Man About Town", "Girl Next Door"],
  },
  "Colour & Hue": {
    a: ["Azure", "Cobalt", "Crimson", "Amber", "Scarlet", "Indigo", "Ivory", "Jade", "Silver", "Golden", "Grey", "Turquoise", "Copper", "Emerald", "Violet", "Sable", "Russet", "Ochre"],
    n: ["Hue", "Shade", "Tint", "Palette", "Rainbow", "Spectrum", "Prism", "Pigment", "Glaze", "Ribbon"],
    one: ["Vermilion", "Cerulean", "Ultramarine", "Magenta", "Saffron", "Indigo", "Carmine", "Burgundy", "Chartreuse", "Spectrum", "Technicolour", "Tangerine"],
    ph: ["True Colours", "Colour Me Gold", "Shades of Grey", "Red Letter Day", "Blue Riband", "Green Light", "Pink Gin Fizz", "Out of the Blue", "Black and Gold", "Purple Patch"],
  },
};

// Words that read as feminine or masculine; a filly or colt is steered towards its own.
module.exports.GENDER = {
  f: ["Queen", "Lady", "Belle", "Duchess", "Princess", "Empress", "Madam", "Maid", "Lass", "Miss", "Sultana", "Mermaid", "Heiress", "Countess", "Sister", "Girl", "Siren", "Muse"],
  m: ["King", "Lord", "Duke", "Prince", "Emperor", "Mister", "Lad", "Master", "Baron", "Squire", "Gent", "Gentleman", "Captain", "Major", "Colonel", "Admiral", "Sultan", "Knight", "Man", "Boy"],
};

// Lead words for a "X of Y" name, by sex (both: either).
module.exports.OF = {
  both: ["Pride", "Spirit", "Song", "Star", "Light", "Heart", "Jewel", "Pearl", "Rose", "Echo", "Legend", "Toast", "Talk", "Flower"],
  f: ["Queen", "Lady", "Belle", "Maid", "Lass", "Duchess", "Princess"],
  m: ["King", "Lord", "Duke", "Prince", "Master", "Lad", "Baron"],
};
