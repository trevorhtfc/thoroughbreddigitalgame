// Glorious Goodwood (owner, 22 Nov 2026: "add the glorious goodwood meeting please to the game"): the fourth way to play.
// Ten races, two on each of the five days of the Qatar Goodwood Festival at the end of July, on the course built from the
// real track (tools/course/goodwood). One course, so the same shape as york.js. A horse runs once in the week, as at
// Royal Ascot.
// The races are the festival's real programme (2025), simplified (sponsors' names left off): three Group 1s (the
// Goodwood Cup, the Sussex Stakes and the Nassau), the Group 2s and 3s, and the big handicaps, the Stewards' Cup above all.
window.MEETINGS = window.MEETINGS || {};
window.MEETINGS["goodwood"] = {
  id: "goodwood",
  name: "Glorious Goodwood",
  short: "Goodwood",
  course: "goodwood",                    // assets/course/goodwood.json, -view, -stalls, -standards, -scenery
  month: "Late July",
  year: 2026,
  days: ["Goodwood Cup Day", "Sussex Stakes Day", "Nassau Day", "King George Day", "Stewards' Cup Day"],
  dayShort: ["Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"],
  dayMonth: ["July", "July", "July", "August", "August"],
  dayTag: ["Tue", "Wed", "Thu", "Fri", "Sat"],
  racesPerDay: 2,
  nRaces: 10,
  minOpen: 2,
  minPattern: 4,
  // the race mix (js/rules.js MIX): three Group 1s in the week, so at least two of them on a card; handicaps aplenty
  mix: { group1: 2, handicaps: 3 },
  cardMix: 3,
  hcapMax: 110,
  goings: ["Softer", "Good", "Good", "Quicker", "Quicker", "Quick", "Heavy"],
  // The going for each day (the chances of Heavy, Softer, Good, Quicker, Quick): high summer on the Downs, usually quick,
  // the odd summer storm
  goingOdds: [[3, 9, 26, 34, 28], [3, 9, 26, 34, 28], [3, 9, 26, 34, 28], [3, 9, 26, 34, 28], [3, 9, 26, 34, 28]],
  grades: {
    "Group 1": { cls: "g1", short: "G1", bands: [120, 115, 110, 105], prizes: [300000, 150000, 75000, 40000] },
    "Group 2": { cls: "g2", short: "G2", bands: [110, 105, 100, 95], prizes: [200000, 100000, 60000, 30000] },
    "Group 3": { cls: "g3", short: "G3", bands: [105, 100, 95, 90], prizes: [150000, 75000, 40000, 20000] },
    "Listed": { cls: "gl", short: "L", bands: [105, 100, 95, 90], prizes: [100000, 50000, 30000, 15000] },
    "Handicap": { cls: "gh", short: "Hcap", bands: [100, 95, 90, 85], prizes: [60000, 30000, 15000, 8000] },
  },
  // Runners, your horse included. Goodwood's stalls take 22 (the real Stewards' Cup can have 28).
  fieldSize: { twoYO: [8, 14], hcapStraight: [18, 22], hcapRound: [14, 18], groupStraight: [8, 14], groupRound: [6, 12], other: [8, 14] },
  straightUpTo: 6,                       // 5f and 6f down the straight; 7f and over round the loop or from the top bend
  // The race in the course's view file, by furlongs (1m2f is Goodwood's 1m1f197y: '9f192y')
  viewRaces: { 5: "5f", 6: "6f", 7: "7f", 8: "1m", 9: "9f", 10: "9f192y", 12: "1m4f", 14: "1m6f", 16: "2m", 20: "2m4f" },
  pool: [
    // Tuesday: Goodwood Cup Day
    { id: "goodwood-cup", day: 0, name: "Goodwood Cup", grade: "Group 1", f: 16, dist: "2m", ages: [3, 9], ageLabel: "3YO+" },
    { id: "vintage", day: 0, name: "Vintage Stakes", grade: "Group 2", f: 7, dist: "7f", ages: [2, 2], ageLabel: "2YO" },
    { id: "lennox", day: 0, name: "Lennox Stakes", grade: "Group 2", f: 7, dist: "7f", ages: [3, 9], ageLabel: "3YO+" },
    { id: "chesterfield-cup", day: 0, name: "Chesterfield Cup", grade: "Handicap", f: 10, dist: "1m2f", ages: [4, 9], ageLabel: "4YO+" },
    // Wednesday: Sussex Stakes Day
    { id: "sussex", day: 1, name: "Sussex Stakes", grade: "Group 1", f: 8, dist: "1m", ages: [3, 9], ageLabel: "3YO+" },
    { id: "molecomb", day: 1, name: "Molecomb Stakes", grade: "Group 3", f: 5, dist: "5f", ages: [2, 2], ageLabel: "2YO" },
    { id: "oak-tree", day: 1, name: "Oak Tree Stakes", grade: "Group 3", f: 7, dist: "7f", ages: [3, 9], ageLabel: "3YO+ fillies & mares", sex: "F" },
    { id: "goodwood-1m4f-hcap", day: 1, name: "Goodwood Handicap", grade: "Handicap", f: 12, dist: "1m4f", ages: [3, 9], ageLabel: "3YO+" },
    // Thursday: Nassau Day
    { id: "nassau", day: 2, name: "Nassau Stakes", grade: "Group 1", f: 10, dist: "1m2f", ages: [3, 9], ageLabel: "3YO+ fillies & mares", sex: "F" },
    { id: "richmond", day: 2, name: "Richmond Stakes", grade: "Group 2", f: 6, dist: "6f", ages: [2, 2], ageLabel: "2YO colts", sex: "C" },
    { id: "gordon", day: 2, name: "Gordon Stakes", grade: "Group 3", f: 12, dist: "1m4f", ages: [3, 3], ageLabel: "3YO" },
    { id: "kincsem", day: 2, name: "Kincsem Handicap", grade: "Handicap", f: 10, dist: "1m2f", ages: [3, 3], ageLabel: "3YO fillies", sex: "F" },
    // Friday: King George Day
    { id: "king-george-goodwood", day: 3, name: "King George Stakes", grade: "Group 2", f: 5, dist: "5f", ages: [3, 9], ageLabel: "3YO+" },
    { id: "glorious", day: 3, name: "Glorious Stakes", grade: "Group 3", f: 12, dist: "1m4f", ages: [4, 9], ageLabel: "4YO+" },
    { id: "golden-mile", day: 3, name: "Golden Mile", grade: "Handicap", f: 8, dist: "1m", ages: [3, 9], ageLabel: "3YO+" },
    { id: "bentinck", day: 3, name: "Bentinck Stakes", grade: "Listed", f: 6, dist: "6f", ages: [3, 9], ageLabel: "3YO+" },
    // Saturday: Stewards' Cup Day
    { id: "stewards-cup", day: 4, name: "Stewards' Cup", grade: "Handicap", heritage: true, f: 6, dist: "6f", ages: [3, 9], ageLabel: "3YO+" },
    { id: "lillie-langtry", day: 4, name: "Lillie Langtry Stakes", grade: "Group 2", f: 14, dist: "1m6f", ages: [3, 9], ageLabel: "3YO+ fillies & mares", sex: "F" },
    { id: "summer-hcap", day: 4, name: "Summer Handicap", grade: "Handicap", f: 14, dist: "1m6f", ages: [4, 9], ageLabel: "4YO+" },
    { id: "goodwood-7f-hcap", day: 4, name: "Goodwood 7f Handicap", grade: "Handicap", f: 7, dist: "7f", ages: [3, 9], ageLabel: "3YO+" },
  ],
  titles: [
    { min: 1000000, name: "Glorious Champion", note: "The Downs belong to your colours. Hardly anyone gets here.", cls: "t5" },
    { min: 750000, name: "Leading Owner", note: "A week to frame and hang in the yard.", cls: "t4" },
    { min: 500000, name: "Group Race Force", note: "Your colours were in every big finish on the Downs.", cls: "t3" },
    { min: 250000, name: "Goodwood Winner", note: "A proper week at Glorious Goodwood.", cls: "t2" },
    { min: 0, name: "Day Tripper", note: "The view from the Trundle was grand. Next year.", cls: "t1" }
  ],
  ladderTop: 1250000,
  // How the screens name things in this season
  words: {
    where: "Goodwood", whereLong: "Glorious Goodwood", venue: "the Downs", gameTitle: "Goodwood",
    when: "Late July", whenRaces: "The week",
    programme: "The Goodwood programme",
    drawLine: "The Jockey Club has drawn your five races for Glorious Goodwood. Go and see what you're aiming at.",
    drawText: "The programme for Glorious Goodwood is out: five races over five days, one a day, at the end of July on the Downs, drawn fresh for this season.",
    entriesLine: "Enter one horse for each race at the Jockey Club, then load the horseboxes for the Downs.",
    weekLine: "Five days on the Downs at the end of July. Five races.",
    lockedStatus: "The racing starts at the end of July, once your string is in training",
    lockedText: "Glorious Goodwood, five races over five days, watched on the Downs in 3D.",
    go: "Go to Goodwood", back: "Back to Goodwood", over: "Glorious Goodwood is over for this year",
    weekTitle: "Glorious Goodwood", weekRunning: "The week is under way",
    standingsAt: "The final standings at Goodwood",
    titleFrom: "Your title from Glorious Goodwood", playedNoun: "Goodwood week", playedPlural: "YOUR GOODWOOD WEEKS",
    lede: "Your five races at Glorious Goodwood, one a day for five days at the end of July: the Goodwood Cup, the Sussex Stakes, the Nassau, the Stewards' Cup and plenty in between.",
    watchHere: "Watch a race to see it run on the Downs in 3D",
    weekWord: "the week", weekDone: "the week is run", weekHead: "THE WEEK", bestWord: "week",
    goingWhen: "The going for each day is declared when you go to the races, after your entries are in.", goingCounts: "on the day", backToRacing: "Back to the races",
    coverPicture: "img/goodwood-cover.jpg",
    cardBack: "GOODWOOD", dayWord: "day",
    entryRule: "One horse per race",
    film: null, still: "img/goodwood-still.jpg",
    filmCaption: "",
    coverKicker: "Goodwood · five days on the Downs · one week",
    coverLede: "Build a stable in Newmarket, breed and buy your string, then take them to the Sussex Downs for Glorious Goodwood at the end of July. Win enough and you're crowned <b>Glorious Champion</b>.",
    coverRaces: ["Glorious Goodwood", "Five races over five days, watched in 3D on the Downs. Prize money is its own pot."],
    howRaces: "<b>Glorious Goodwood</b>: one race a day for five days. Watch each race in 3D or sim it.",
    howTitle: "Race at Goodwood",
    howLine: "Five races over five days, one a day, at Glorious Goodwood",
    howLineBeginner: "Five races, one a day, at Glorious Goodwood",
  },
};
