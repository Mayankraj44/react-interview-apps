export const APP_CATEGORIES = [
  "All",
  "UI Components",
  "Games & Boards",
  "Data & APIs",
  "Hooks & Logic",
];

export const APP_NAMES = [
  {
    url: "/digital-clock",
    name: "Digital Clock",
    category: "UI Components",
    description: "7-segment LED clock built with custom timer hooks and CSS clip-paths.",
    icon: "clock",
  },
  {
    url: "/grid-sequence",
    name: "Grid Sequence",
    category: "Games & Boards",
    description: "Interactive grid that records click order and reverses activation sequentially.",
    icon: "grid",
  },
  {
    url: "/star-rating",
    name: "Star Rating",
    category: "UI Components",
    description: "Accessible hover-and-click rating control with dynamic visual feedback.",
    icon: "star",
  },
  {
    url: "/traffic-lights",
    name: "Traffic Lights",
    category: "UI Components",
    description: "State-driven traffic signal cycling smoothly across timed phases.",
    icon: "traffic",
  },
  {
    url: "/debounce",
    name: "Debounce",
    category: "Hooks & Logic",
    description: "Side-by-side comparison of raw vs. debounced input updates using a custom hook.",
    icon: "debounce",
  },
  {
    url: "/infinite-scroll",
    name: "Infinite Scroll",
    category: "Data & APIs",
    description: "Seamless feed loading more items on scroll with shimmer placeholder cards.",
    icon: "scroll",
  },
  {
    url: "/accordion",
    name: "Accordion",
    category: "UI Components",
    description: "Collapsible panels with configurable max simultaneous open items.",
    icon: "accordion",
  },
  {
    url: "/solider",
    name: "Boundary Runner",
    category: "Hooks & Logic",
    description: "Linear animation tracing viewport edges with dynamic resize handling.",
    icon: "motion",
  },
  {
    url: "/chess-board",
    name: "Chess Board",
    category: "Games & Boards",
    description: "Interactive 8×8 board highlighting valid knight moves from any square.",
    icon: "chess",
  },
  {
    url: "/minesweeper",
    name: "Minesweeper",
    category: "Games & Boards",
    description: "Classic mine-clearing puzzle with difficulty tiers and recursive flood-fill.",
    icon: "mine",
  },
  {
    url: "/use-copy",
    name: "UseCopy Hook",
    category: "Hooks & Logic",
    description: "Reusable clipboard hook providing one-click copy and status feedback.",
    icon: "copy",
  },
  {
    url: "/nested-comments",
    name: "Nested Comments",
    category: "Data & APIs",
    description: "Recursive threaded comment tree supporting arbitrary reply depth.",
    icon: "comments",
  },
  {
    url: "/revolving-word",
    name: "Revolving Word",
    category: "UI Components",
    description: "Staggered 3D letter-flip animation powered by CSS keyframes and delays.",
    icon: "type",
  },
  {
    url: "/pagination-fe",
    name: "Pagination (FE)",
    category: "Data & APIs",
    description: "Client-side slicing with selectable page sizes and smart page controls.",
    icon: "pages",
  },
  {
    url: "/pagination-be",
    name: "Pagination (BE)",
    category: "Data & APIs",
    description: "Server-driven product pagination fetching slices on demand via API.",
    icon: "server",
  },
  {
    url: "/progress-bar",
    name: "Progress Bar",
    category: "UI Components",
    description: "Smooth animated progress indicator driven by timed percentage transitions.",
    icon: "progress",
  },
  {
    url: "/slider",
    name: "Slider",
    category: "UI Components",
    description: "Custom interactive range bar tracking pointer progress across bounds.",
    icon: "slider",
  },
  {
    url: "/tic-tac-toe",
    name: "Tic Tac Toe",
    category: "Games & Boards",
    description: "Turn-based strategy grid with instant win and draw detection.",
    icon: "tictactoe",
  },
  {
    url: "/typeahead",
    name: "Typeahead",
    category: "Data & APIs",
    description: "Live autocomplete search box fetching suggestions with keyboard support.",
    icon: "search",
  },
  {
    url: "/file-explorer",
    name: "File Explorer",
    category: "UI Components",
    description: "Recursive folder and file tree with expandable directory nodes.",
    icon: "folder",
  },
];

export const MEME_API_URL = "https://meme-api.com/gimme/20";

export const CHESS_BOARD_LAYOUT = [
  [0, 0, 0, 0, 0, 0, 0, 0],
  [0, 0, 0, 0, 0, 0, 0, 0],
  [0, 0, 0, 0, 0, 0, 0, 0],
  [0, 0, 0, 0, 0, 0, 0, 0],
  [0, 0, 0, 0, 0, 0, 0, 0],
  [0, 0, 0, 0, 0, 0, 0, 0],
  [0, 0, 0, 0, 0, 0, 0, 0],
  [0, 0, 0, 0, 0, 0, 0, 0],
];

export const KNIGHT_POSSIBLE_MOVES = [
  [-1, -2],
  [1, -2],
  [-2, -1],
  [2, -1],
  [-1, 2],
  [1, 2],
  [-2, 1],
  [2, 1],
];

export const PAGINTION_API_BASE_URL = "https://dummyjson.com/products";

export const MINESWEEPER_DIFFICULTY_LEVELS = [
  { "level": "Easy", "size": 9, "mines": 10 },
  { "level": "Medium", "size": 16, "mines": 40 },
  { "level": "Hard", "size": 24, "mines": 99 }
]

export const MINESWEEPER_GAME_STATE = {
  NOT_STARTED: "NOT_STARTED",
  IN_PROGRESS: "IN_PROGRESS",
  OVER: "OVER",
  WON: "WON"
}
export const PAGINATION_FE_BASE_URL = PAGINTION_API_BASE_URL + "?limit=2000&select=id,title,description,price,thumbnail,category,rating";
//Limit 2000 to mimic that all product data is get in 1 singel api call
export const PAGE_LIMIT_OPTIONS = [5, 10, 15, 20]

export const TYPEAHEAD_API_BASE_URL = "https://api.onelook.com/sug?s=" 