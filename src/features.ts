// Winter dressing: snow, aurora, string lights, snow yard. Set to false in spring.
export const WINTER: boolean = true;

// The games under the projects are away for the winter, along with the treasure-hunt fragments
// that need them.
export const GAMES_ENABLED = !WINTER;

// Features that are built but not switched on for the live site yet. They show in local
// development (npm start) and in tests; for a production build, set the env var to 'on'.

// The invader shooter below the runner, and its treasure-hunt fragment.
export const INVADERS_ENABLED =
  GAMES_ENABLED && (process.env.NODE_ENV !== 'production' || process.env.REACT_APP_INVADERS === 'on');
