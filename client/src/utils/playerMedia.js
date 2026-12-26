export const PLAYER_MEDIA = Object.freeze({
  'R. Sharma': {
    id: 'rohit-sharma',
    fullName: 'Rohit Sharma',
    team: 'India',
    src: '/images/players/rohit-sharma.jpg',
    objectPosition: 'object-top',
    credit: 'User provided'
  },
  'Y. Jaiswal': {
    id: 'yashasvi-jaiswal',
    fullName: 'Yashasvi Jaiswal',
    team: 'India',
    src: '/images/players/yashasvi-jaiswal.jpg',
    objectPosition: 'object-top',
    credit: 'User provided'
  },
  'V. Kohli': {
    id: 'virat-kohli',
    fullName: 'Virat Kohli',
    team: 'India',
    src: '/images/players/virat-kohli.jpg',
    objectPosition: 'object-top',
    credit: 'User provided'
  },
  'S. Yadav': {
    id: 'suryakumar-yadav',
    fullName: 'Suryakumar Yadav',
    team: 'India',
    src: '/images/players/suryakumar-yadav.jpg',
    objectPosition: 'object-top',
    credit: 'User provided'
  },
  'S. Gill': {
    id: 'shubman-gill',
    fullName: 'Shubman Gill',
    team: 'India',
    src: '/images/players/shubman-gill.webp',
    objectPosition: 'object-top',
    credit: 'Wikimedia Commons (CC BY 3.0)'
  },
  'R. Pant': {
    id: 'rishabh-pant',
    fullName: 'Rishabh Pant',
    team: 'India',
    src: '/images/players/rishabh-pant.jpg',
    objectPosition: 'object-top',
    credit: 'User provided'
  },
  'H. Pandya': {
    id: 'hardik-pandya',
    fullName: 'Hardik Pandya',
    team: 'India',
    src: '/images/players/hardik-pandya.webp',
    objectPosition: 'object-top',
    credit: 'Wikimedia Commons (CC BY 3.0)'
  },
  'R. Jadeja': {
    id: 'ravindra-jadeja',
    fullName: 'Ravindra Jadeja',
    team: 'India',
    src: '/images/players/ravindra-jadeja.webp',
    objectPosition: 'object-top',
    credit: 'Wikimedia Commons (CC BY 3.0)'
  },
  'J. Bumrah': {
    id: 'jasprit-bumrah',
    fullName: 'Jasprit Bumrah',
    team: 'India',
    src: '/images/players/jasprit-bumrah.webp',
    objectPosition: 'object-top',
    credit: 'Wikimedia Commons (CC BY 3.0)'
  },
  'A. Patel': {
    id: 'axar-patel',
    fullName: 'Axar Patel',
    team: 'India',
    src: '/images/players/axar-patel.jpg',
    objectPosition: 'object-top',
    credit: 'Wikimedia Commons — Dee03 (CC BY-SA 4.0)'
  },
  'A. Singh': {
    id: 'arshdeep-singh',
    fullName: 'Arshdeep Singh',
    team: 'India',
    src: '/images/players/arshdeep-singh.jpg',
    objectPosition: 'object-top',
    credit: 'Wikimedia Commons — Storm machine (CC BY-SA 4.0)'
  },
  'K. Yadav': {
    id: 'kuldeep-yadav',
    fullName: 'Kuldeep Yadav',
    team: 'India',
    src: '/images/players/kuldeep-yadav.jpg',
    objectPosition: 'object-top',
    credit: 'Wikimedia Commons — Kolkata Knight Riders (CC BY 3.0)'
  },
  'T. Head': {
    id: 'travis-head',
    fullName: 'Travis Head',
    team: 'Australia',
    src: '/images/players/travis-head.webp',
    objectPosition: 'object-top',
    credit: 'Wikimedia Commons (CC BY 4.0)'
  },
  'M. Marsh': {
    id: 'mitchell-marsh',
    fullName: 'Mitchell Marsh',
    team: 'Australia',
    src: '/images/players/mitchell-marsh.webp',
    objectPosition: 'object-top',
    credit: 'Wikimedia Commons (CC BY 2.0)'
  },
  'S. Smith': {
    id: 'steve-smith',
    fullName: 'Steve Smith',
    team: 'Australia',
    src: '/images/players/steve-smith.webp',
    objectPosition: 'object-top',
    credit: 'Wikimedia Commons (CC BY-SA 2.0)'
  },
  'G. Maxwell': {
    id: 'glenn-maxwell',
    fullName: 'Glenn Maxwell',
    team: 'Australia',
    src: '/images/players/glenn-maxwell.webp',
    objectPosition: 'object-top',
    credit: 'Wikimedia Commons (CC0)'
  },
  'M. Stoinis': {
    id: 'marcus-stoinis',
    fullName: 'Marcus Stoinis',
    team: 'Australia',
    src: '/images/players/marcus-stoinis.webp',
    objectPosition: 'object-top',
    credit: 'Wikimedia Commons (CC BY 2.0)'
  },
  'J. Inglis': {
    id: 'josh-inglis',
    fullName: 'Josh Inglis',
    team: 'Australia',
    src: '/images/players/josh-inglis.webp',
    objectPosition: 'object-top',
    credit: 'Wikimedia Commons (CC BY-SA 4.0)'
  },
  'P. Cummins': {
    id: 'pat-cummins',
    fullName: 'Pat Cummins',
    team: 'Australia',
    src: '/images/players/pat-cummins.webp',
    objectPosition: 'object-top',
    credit: 'Wikimedia Commons (CC BY-SA 4.0)'
  },
  'M. Starc': {
    id: 'mitchell-starc',
    fullName: 'Mitchell Starc',
    team: 'Australia',
    src: '/images/players/mitchell-starc.webp',
    objectPosition: 'object-top',
    credit: 'Wikimedia Commons (CC BY-SA 4.0)'
  },
  'A. Zampa': {
    id: 'adam-zampa',
    fullName: 'Adam Zampa',
    team: 'Australia',
    src: '/images/players/adam-zampa.webp',
    objectPosition: 'object-top',
    credit: 'Wikimedia Commons (CC BY-SA 4.0)'
  },
  'J. Hazlewood': {
    id: 'josh-hazlewood',
    fullName: 'Josh Hazlewood',
    team: 'Australia',
    src: '/images/players/josh-hazlewood.webp',
    objectPosition: 'object-top',
    credit: 'Wikimedia Commons (CC BY-SA 4.0)'
  }
});

export function getPlayerMedia(playerName = '') {
  return PLAYER_MEDIA[String(playerName).trim()] || null;
}
